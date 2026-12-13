import * as T from 'three'
import type { World } from '@nyaughh/lantern'
import { handMaterial } from './hand-material.js'

// Rest pose in mm. +X faces out of the palm, +Y along the fingers,
// +Z toward the thumb. Both hands share the mesh and have distinct poses.
type Ring = [y: number, x: number, z: number, depth: number, width: number, ao: number]
type P = [number, number, number]
type Kind = 'skin' | 'nail' | 'leather' | 'binding' | 'sleeve' | 'silk' | 'cord' | 'bronze' | 'trim'
const kinds: Kind[] = ['skin', 'nail', 'leather', 'binding', 'sleeve', 'silk', 'cord', 'bronze', 'trim']
const palette: Record<Kind, number> = {
  skin: 0xc7896a,
  nail: 0xe7b7a5,
  leather: 0x513428,
  binding: 0xada082,
  sleeve: 0x293e4b,
  silk: 0xc69a61,
  cord: 0xae2718,
  bronze: 0xbc8546,
  trim: 0x231917,
}
// Knuckles run along a slight arch. Each row stores three joint centres,
// the fingertip, radius, and the spread of that digit at rest.
const digits: { curve: P[]; r: number; splay: number }[] = [
  {
    curve: [
      [1, 88, 31],
      [2, 126, 32],
      [3, 151, 33],
      [5, 172, 33],
    ],
    r: 10.3,
    splay: 0.052,
  },
  {
    curve: [
      [-1, 91, 10],
      [0, 133, 10],
      [1, 158, 10],
      [3, 180, 10],
    ],
    r: 10.55,
    splay: 0.008,
  },
  {
    curve: [
      [0, 87, -11],
      [1, 125, -11],
      [2, 148, -12],
      [4, 169, -13],
    ],
    r: 9.95,
    splay: -0.022,
  },
  {
    curve: [
      [4, 79, -30],
      [5, 109, -31],
      [6, 128, -32],
      [8, 146, -33],
    ],
    r: 8.55,
    splay: -0.09,
  },
  {
    curve: [
      [7, 22, 25],
      [14, 50, 45],
      [16, 74, 58],
      [16, 98, 67],
    ],
    r: 12.1,
    splay: 0.08,
  },
]
const identity = new T.Matrix4()
const radians = Math.PI / 180
const smooth = T.MathUtils.smoothstep
function sculpt() {
  const positions: number[] = [],
    indices: number[] = [],
    joint: number[] = [],
    colors: number[] = [],
    info: number[] = []
  const color = new T.Color()
  // Smoothly weight across each knuckle. Solid nail plates follow the terminal bone.
  function vertex(
    x: number,
    y: number,
    z: number,
    material: Kind,
    ao: number,
    digit = -1,
    tint = palette[material],
    hem = 0,
  ) {
    positions.push(x * 0.001, y * 0.001, z * 0.001)
    color.setHex(tint).multiplyScalar(ao)
    colors.push(color.r, color.g, color.b)
    let from = 0,
      to = 0,
      weight = 0,
      fold = 100
    if (digit >= 0) {
      const { curve } = digits[digit]
      for (let i = 0; i < 3; i++) {
        const d = y - curve[i][1],
          radius = i === 0 ? 12 : 7
        if (i > 0) fold = Math.min(fold, Math.abs(d))
        if (d < -radius) continue
        to = 1 + digit * 3 + i
        from = i ? to - 1 : 0
        weight = smooth(d, -radius, radius)
      }
      if (material === 'nail') {
        from = to = 3 + digit * 3
        weight = 1
      }
    }
    joint.push(from, to, weight)
    info.push(kinds.indexOf(material), material === 'sleeve' ? hem : fold, ao)
  }
  const tau = Math.PI * 2
  function strip(prev: number, k: number, m: number) {
    indices.push(
      prev + k,
      prev + k + m,
      prev + ((k + 1) % m),
      prev + ((k + 1) % m),
      prev + k + m,
      prev + ((k + 1) % m) + m,
    )
  }
  function loft(
    rows: Ring[],
    kind: Kind,
    digit = -1,
    tint = palette[kind],
    segments = 20,
    slope = 0,
    phase = 0,
  ) {
    const root = positions.length / 3
    for (const [i, [y, cx, cz, depth, width, ao]] of rows.entries()) {
      for (let j = 0; j < segments; j++) {
        const t = (tau * j) / segments
        const C = Math.cos(t),
          S = Math.sin(t)
        let f = 1,
          v = y,
          shade = ao
        if (kind === 'sleeve' || kind === 'silk') {
          const wave = 5 * t + y * 0.009 + 0.32 * Math.cos(0.025 * y) + 0.12 * Math.sin(11 * t)
          f +=
            0.055 * Math.cos(wave) +
            0.048 * Math.sin(t * 8 + y * 0.004) +
            0.028 * Math.cos(t * 13 - y * 0.019)
          shade *= 0.91 + 0.16 * Math.cos(wave) + 0.067 * Math.sin(t * 8 + y * 0.004)
          v += 6.1 * S + 1.6 * Math.cos(3 * t)
        } else if (kind === 'binding') {
          v += slope * S + 1.25 * Math.sin(4 * t + phase) + 2 * Math.cos(t + phase)
          f += 0.015 * Math.sin(5 * t + phase)
        } else if (kind === 'leather' && digit === -1) {
          v += slope * S + 1.5 * Math.cos(3 * t)
          f += 0.015 * Math.sin(5 * t + 0.2 * y) + 0.009 * Math.sin(8 * t - 0.34 * y)
        }
        let x = cx + C * depth * f,
          z = cz + S * width * f
        if (kind === 'leather' && digit === -1 && C > 0) {
          x += C * (3.7 * Math.sin(t * 2.3) ** 2 - 1.2) * smooth(y, -7, 28)
        }
        if (digit === 4) {
          // The thumb has its own oblique axis, with a broad fleshy base.
          v -= S * width * 0.35 * smooth(y, 15, 48)
        }
        vertex(x, v, z, kind, shade, digit, tint, -y - 77)
        if (i) strip(root + (i - 1) * segments, j, segments)
      }
    }
  }
  // Flexible hide across the palm and heel with a scalloped top below the
  // knuckles. The digit bands overlap this shell rather than ending in holes.
  loft(
    [
      [-44, -3, 0, 24, 32, 0.45],
      [-16, -2, 1, 23, 32, 0.65],
      [-4, 1, 1, 22.5, 33, 0.92],
      [4, 1, 2, 23.7, 35, 0.76],
      [9, 2, 3, 24, 37, 0.96],
      [23, 2, 4, 24, 41, 1],
      [38, 1, 3, 23, 44, 1],
      [56, 0, 1, 20.5, 45, 0.99],
      [72, 0.5, 0, 18.7, 44.8, 0.91],
      [81, 1, 1, 16, 42, 0.77],
      [88, 2, 3, 10.6, 38, 0.57],
      [91, 2, 4, 0.1, 27, 0.33],
    ],
    'leather',
    -1,
    0x4c3126,
    36,
    4.7,
  )
  for (let d = 0; d < 5; d++) {
    const { r, curve } = digits[d],
      thumb = d === 4
    const root = curve[0][1],
      end = curve[3][1]
    function at(y: number, depth: number, width: number, ao: number, x = 0): Ring {
      const i = y < curve[1][1] ? 0 : y < curve[2][1] ? 1 : 2
      const a = curve[i],
        b = curve[i + 1],
        u = (y - a[1]) / (b[1] - a[1])
      return [
        y,
        T.MathUtils.lerp(a[0], b[0], u) + x,
        T.MathUtils.lerp(a[2], b[2], u),
        depth * r,
        width * r,
        ao,
      ]
    }
    const first = curve[1][1],
      second = curve[2][1]
    const edge = thumb ? first + 5 : root + (first - root) * (0.56 - 0.035 * d)
    // Finger pads, joint valleys and the flattened nail beds.
    loft(
      [
        at(root + 1, 0.79, 0.78, 0.42),
        at(edge - 4, 0.91, 0.92, 0.48),
        at(edge + 1, 0.925, 0.91, 0.68),
        at(edge + 3, 0.967, 0.92, 0.88),
        at(first - 4, 0.923, 0.88, 1),
        at(first - 0.9, 0.955, 0.92, 0.94),
        at(first + 0.4, 0.923, 0.905, 0.84),
        at(first + 2, 0.983, 0.93, 0.95),
        at(first + 6, 0.914, 0.885, 1),
        at(second - 4, 0.842, 0.816, 0.97),
        at(second - 0.8, 0.864, 0.83, 0.92),
        at(second + 0.15, 0.833, 0.821, 0.81),
        at(second + 2, 0.866, 0.842, 0.96),
        at(end - 11, 0.843, 0.838, 1, 0.6),
        at(end - 7, 0.82, 0.816, 1, 0.82),
        at(end - 4, 0.71, 0.735, 1, 0.93),
        at(end - 2, 0.558, 0.58, 0.99, 1),
        at(end - 0.6, 0.319, 0.36, 0.97, 1.2),
        at(end, 0.02, 0.02, 0.96, 1.28),
      ]
        .filter((row) => !thumb || row[0] < edge - 2 || row[0] >= edge + 1)
        .sort((a, b) => a[0] - b[0]),
      'skin',
      d,
    )
    const a = thumb ? 1.38 : 1.11
    loft(
      [
        at(root - (thumb ? 15 : 11), 0.6, 0.62, 0.38),
        at(root - 5, a * 1.09, a, 0.82),
        at(root + 3, a, a, 0.99),
        at(edge - 7, 1.005, 0.98, 0.82),
        at(edge - 5, 1.045, 1.02, 1),
        at(edge - 2, 1, 0.985, 0.85),
        at(edge - 0.4, 1.078, 1.06, 1.16),
        at(edge + 0.6, 1.03, 1, 1),
        at(edge + 0.8, 0.9, 0.912, 0.54),
      ],
      'leather',
      d,
      0x51362a,
    )
    // Dark, rolled binding at each cut edge.
    loft(
      [
        at(edge - 3, 1.05, 1, 0.77),
        at(edge - 2.4, 1.08, 1.04, 1),
        at(edge - 0.8, 1.087, 1.051, 1.08),
        at(edge - 0.4, 1.03, 0.94, 0.65),
      ],
      'trim',
      d,
    )
    // Nail follows the fingertip's curved surface with a thin pale free edge.
    const start = positions.length / 3
    for (let j = 0; j <= 10; j++) {
      const v = j / 10
      for (let i = 0; i <= 10; i++) {
        const u = (i - 5) / 5
        const y = end - 15.6 + 13 * v + u * u * (1.86 - 3.45 * v)
        const [, cx, cz] = at(y, 0, 0, 1)
        const angle = u * (0.62 + 0.18 * Math.sin(Math.PI * v)),
          rad = r * (0.898 - 0.069 * v - 0.139 * v ** 4)
        const x = thumb ? cx + rad * Math.sin(angle) : cx + 0.38 + 0.67 * v - rad * Math.cos(angle)
        const z = thumb ? cz + rad * Math.cos(angle) : cz + rad * Math.sin(angle)
        vertex(
          x,
          thumb ? y - 0.35 * rad * Math.cos(angle) : y,
          z,
          'nail',
          0.78 - 0.26 * u ** 4,
          d,
          j === 10 ? 0xe6baa1 : 0xd29a81,
        )
        if (j && i) {
          const b = start + j * 11 + i
          indices.push(b - 12, b - 11, b, b - 12, b, b - 1)
        }
      }
    }
  }
  // Layered linen wraps overlap and turn inward, exposing a shadow along each hem.
  for (let i = -1; i < 5; i++) {
    const y = -63 + i * 14,
      r = 33 - i * 0.86
    loft(
      [
        [y - 12, 0, 0, r - 4, r + 3, 0.39],
        [y - 6, 0, 0, r, r + 7, 0.86],
        [y + 4, 0, 0, r + 0.9, r + 7.4, 1],
        [y + 6, 0, 0, r + 0.8, r + 7.3, 0.9],
        [y + 7, 0, 0, r + 1.1, r + 7.5, 1.05],
        [y + 7.7, 0, 0, r + 0.4, r + 7, 0.89],
        [y + 8.5, 0, 0, r - 7, r, 0.45],
      ],
      'binding',
      -1,
      i % 2 ? 0x948264 : 0xb7a682,
      36,
      3 - i * 0.95,
      i * 2.6,
    )
  }
  // A gathered, lined sleeve with a bronze woven border.
  loft(
    [
      [-548, -120, 117, 101, 111, 0.6],
      [-412, -87, 81, 90, 100, 0.83],
      [-267, -71, 55, 82, 87, 0.92],
      [-224, -49, 44, 80, 85, 1],
      [-201, -41, 37, 83, 86, 0.91],
      [-193, -40, 34, 72, 78, 0.64],
      [-177, -37, 29, 76, 82, 1],
      [-159, -34, 25, 65, 70, 0.61],
      [-152, -32, 24, 73, 80, 0.91],
      [-123, -24, 18, 68, 73, 0.96],
      [-105, -19, 12, 62, 68, 0.72],
      [-94, -12, 9, 55, 59, 0.84],
      [-80, -9, 7, 55, 61, 1],
      [-77, -8, 6, 54, 60, 0.9],
      [-78, -8, 6, 49, 54, 0.58],
      [-96, -3, 2, 29, 34, 0.22],
    ],
    'sleeve',
    -1,
    0x2a3d4a,
    48,
  )
  // Wound cord, with two coloured strands revolving around the same core.
  function strand(path: (u: number) => T.Vector3, r: number, steps: number, tint: number) {
    const pts = Array.from({ length: steps + 1 }, (_, i) => path(i / steps))
    const cord = new T.TubeGeometry(new T.CatmullRomCurve3(pts), steps, r, 6)
    const offset = positions.length / 3,
      p = cord.attributes.position
    for (let j = 0; j < p.count; j++) vertex(p.getX(j), p.getY(j), p.getZ(j), 'cord', 1, -1, tint)
    for (const i of cord.index!.array) indices.push(offset + i)
    cord.dispose()
  }
  for (let thread = 0; thread < 2; thread++) {
    strand(
      (u) => {
        const q = tau * 2.75 * u + 1.54,
          p = tau * 40 * u + thread * Math.PI
        const r = 1.02 + 1.4 * Math.cos(p)
        return new T.Vector3(
          (32 + r) * Math.cos(q),
          -43 + 17 * u + 1.3 * Math.sin(p) - 2 * Math.cos(q),
          (39 + r) * Math.sin(q),
        )
      },
      1.98,
      255,
      thread ? 0x9c1e13 : 0xd24a25,
    )
  }
  function bead(x: number, y: number, z: number, r: number, tint: number) {
    const g = new T.SphereGeometry(r, 14, 10),
      base = positions.length / 3
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++)
      vertex(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z, 'bronze', 1, -1, tint)
    for (const i of g.index!.array) indices.push(base + i)
    g.dispose()
  }
  for (const s of [-1, 1]) {
    strand(
      (u) => new T.Vector3(4 + s * (4 + 6 * u), -30 - u * 24, 41 + u * 3 + 4 * Math.sin(u * Math.PI)),
      2.15,
      18,
      0xd33619,
    )
    bead(4 + s * 10, -54, 44, 3.8, 0xbb8441)
    bead(4 + s * 4, -33, 42, 5.1, 0xd59d4a)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('weight', new T.Float32BufferAttribute(joint, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('surface', new T.Float32BufferAttribute(info, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

interface Pose {
  cup: number
  spread: number
  grip?: number
  reach?: number
  extend?: number
  press?: number
  holding?: number
  pinch?: number
  swing?: number
  recoil?: number
  freeTip?: number
  plane?: T.Vector4
  coin?: T.Vector3
}

export function createHands(w: World) {
  const geometry = sculpt()
  function make(right: boolean) {
    const bones = Array.from({ length: 16 }, () => new T.Matrix4())
    const material = handMaterial(w, bones)
    material.uniforms.side.value = right ? 1 : -1
    const mesh = new T.Mesh(geometry, material)
    if (right) mesh.scale.x = -1
    mesh.name = 'Offering / ' + (right ? 'right' : 'left') + ' hand'
    mesh.visible = false
    mesh.frustumCulled = false
    // The foreground hides a sizeable part of the hall during prayer.
    mesh.renderOrder = -1
    const local = new T.Matrix4(),
      origin = new T.Matrix4(),
      turn = new T.Euler()
    function joint(id: number, parent: T.Matrix4, at: P, curl: number, side: number, twist = 0) {
      const [x, y, z] = at
      local.makeRotationFromEuler(turn.set(side * radians, twist * radians, -curl * radians, 'ZXY'))
      local.setPosition(x * 0.001, y * 0.001, z * 0.001)
      local.multiply(origin.makeTranslation(-x * 0.001, -y * 0.001, -z * 0.001))
      bones[id].multiplyMatrices(parent, local)
    }
    // Curl the proximal, middle and distal phalanges separately. As the
    // grip closes the little finger leads, followed by the other digits.
    function pose({
      cup,
      spread,
      grip = 0,
      reach = 0,
      extend = 0,
      press = 0,
      holding = 0,
      pinch = 0,
      swing = 0,
      recoil = 0,
      freeTip = 0,
      plane,
      coin,
    }: Pose) {
      for (let i = 0; i < 4; i++) {
        const { curve, splay } = digits[i],
          k = 1 + i * 3
        const close = smooth(grip, 0.04 * (3 - i), 1 - i * 0.04)
        // Middle and index straighten first. The little finger stays cupped
        // longer when the edge of the coin leaves the hand.
        const bend = cup * (0.75 + i * 0.22) + (i === 3 ? 0.23 * holding : 0)
        const spring = recoil * (1 + i * 0.17)
        joint(
          k,
          identity,
          curve[0],
          bend * 13 + close * (28 + i * 2) + press * (0.12 + 0.49 * i) - spring * 1.4,
          splay * 57 * spread,
        )
        joint(k + 1, bones[k], curve[1], bend * 19 + close * (52 + 3 * i) + spring * 4.5, 0)
        // The right hand sits lower during the two strikes. The protruding
        // fingertips of the left hand can extend beyond its knuckles.
        joint(
          k + 2,
          bones[k + 1],
          curve[2],
          bend * 8 + close * (30 + i * 2) + spring * 2.8 - 7 * freeTip,
          0,
        )
      }
      const thumb = digits[4].curve
      joint(
        13,
        identity,
        thumb[0],
        12 * cup + grip * 31 + pinch * 29 - 4.5 * press,
        spread * 10 - press * 13 - grip * 38 - pinch * 25,
        grip * 36 - 12 * spread + pinch * 8,
      )
      joint(14, bones[13], thumb[1], cup * 9 + grip * 11 - pinch * 21, -4 - grip * 17 - pinch * 23)
      joint(15, bones[14], thumb[2], -8 + cup * 15 + grip * 16 - pinch * 42, -6 + grip * 9 - pinch * 24)
      const u = material.uniforms
      if (coin) u.coin.value.set(coin.y * 1000, coin.z * 1000)
      if (plane) u.plane.value.copy(plane)
      u.swing.value = swing
      u.extend.value = extend
      u.reach.value = reach
      u.holding.value = holding
      u.press.value = press
      u.grip.value = grip
    }
    return Object.assign(mesh, { pose })
  }
  return { left: make(false), right: make(true) }
}
