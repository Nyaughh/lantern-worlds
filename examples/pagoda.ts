import { BufferGeometry, Color, Float32BufferAttribute, Mesh, Vector3, type Scene } from 'three'
import { landmarkMaterial } from './layout.js'

const turn = Math.PI * 2
const up = new Vector3(0, 1, 0)

/** A distant five-storey landmark. Bake all the trim and foliage into one draw. */
export function pagoda(scene: Scene): void {
  const positions: number[] = [],
    colors: number[] = []
  let seed = 1689
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  function tri(a: Vector3, b: Vector3, c: Vector3, color: Color) {
    for (const p of [a, b, c]) {
      positions.push(p.x, p.y, p.z)
      colors.push(color.r, color.g, color.b)
    }
  }
  function quad(a: Vector3, b: Vector3, c: Vector3, d: Vector3, color: Color) {
    tri(a, b, c, color)
    tri(c, d, a, color)
  }
  function rod(a: Vector3, b: Vector3, r0: number, r1: number, color: Color, sides = 5) {
    const direction = b.clone().sub(a).normalize()
    const x = new Vector3()
      .crossVectors(direction, Math.abs(direction.y) > 0.9 ? new Vector3(1, 0, 0) : up)
      .normalize()
    const z = new Vector3().crossVectors(direction, x)
    let p = a.clone().addScaledVector(x, r0),
      q = b.clone().addScaledVector(x, r1)
    for (let i = 1; i <= sides; i++) {
      const angle = (i * turn) / sides
      const v = x.clone().multiplyScalar(Math.cos(angle)).addScaledVector(z, Math.sin(angle))
      const nextP = a.clone().addScaledVector(v, r0),
        nextQ = b.clone().addScaledVector(v, r1)
      quad(p, nextP, nextQ, q, color)
      p = nextP
      q = nextQ
    }
  }
  // Work in the local coordinates of each face. +z is outwards.
  function face(side: number, x: number, y: number, z: number) {
    if (side === 1) return new Vector3(z, y, -x)
    if (side === 2) return new Vector3(-x, y, -z)
    if (side === 3) return new Vector3(-z, y, x)
    return new Vector3(x, y, z)
  }
  function board(
    side: number,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    color: Color,
  ) {
    const point = (i: number, j: number, k: number) =>
      face(side, x + (i * width) / 2, y + (j * height) / 2, z + (k * depth) / 2)
    const a = point(-1, -1, 1),
      b = point(1, -1, 1),
      c = point(1, 1, 1),
      d = point(-1, 1, 1)
    quad(a, b, c, d, color)
    if (!depth) return
    const e = point(-1, -1, -1),
      f = point(1, -1, -1),
      g = point(1, 1, -1),
      h = point(-1, 1, -1)
    quad(f, e, h, g, color)
    quad(e, a, d, h, color)
    quad(b, f, g, c, color)
    quad(d, c, g, h, color)
    quad(e, f, b, a, color)
  }

  const red = new Color(0xcf4226),
    wood = new Color(0x622319),
    dark = new Color(0x291b19)
  const gold = new Color(0xf7ad49),
    brass = new Color(0xa4703f),
    tile = new Color(0x323941)
  const slate = new Color(0x4f5355),
    clay = new Color(0x93402d),
    plaster = new Color(0xe8c99b)
  const granite = new Color(0x747067)

  function storey(side: number, base: number, k: number, level: number) {
    function trim(x: number, y: number, z: number, w: number, h: number, d: number, color: Color) {
      board(side, x * k, base + y * k, z * k, w * k, h * k, d * k, color)
    }
    // A recessed timber core joins the next balcony through the roof.
    trim(0, 1.98, 3, 6.04, 4, 0, dark)
    for (const x of [-2, 0, 2]) {
      const lantern = new Color(3.4, 1, 0.14).multiplyScalar((x ? 0.42 : 1) * (0.48 + random() * 0.64))
      trim(x, 1.36, 3.01, 1.89, 1.47, 0, lantern)
      for (let j = -2; j <= 2; j++) trim(x + j * 0.32, 1.36, 3.026, j ? 0.051 : 0.1, 1.5, 0, wood)
    }
    trim(0, 1.37, 3.036, 6, 0.07, 0, wood)
    trim(0, 2.37, 3.016, 6, 0.4, 0, plaster)
    trim(0, 0.34, 3.014, 6, 0.58, 0, clay)
    for (const x of [-3, -1, 1, 3]) {
      trim(x, 1.26, 3.09, 0.22, 2.6, 0.23, red.clone().multiplyScalar(0.73 + random() * 0.37))
      trim(x, 0.18, 3.09, 0.3, 0.28, 0.32, dark)
      trim(x, 2.17, 3.16, 0.5, 0.19, 0.5, wood)
      trim(x, 2.36, 3.44, 0.72, 0.2, 1.07, red)
      trim(x, 2.35, 3.99, 0.48, 0.1, 0, gold)
    }
    trim(0, 2.04, 3.17, 6.34, 0.15, 0.2, red)
    trim(0, 2.48, 3.67, 7.5, 0.19, 0.3, wood)
    trim(0, 2.57, 3.92, 8.04, 0.13, 0.3, red)
    // Wrapped balcony, balusters and rail caps.
    trim(0, -0.2, 3.42, 7.73, 0.38, 0.9, wood)
    trim(0, -0.05, 3.84, 7.9, 0.11, 0.2, red)
    for (let i = -6; i < 6; i++) {
      if (!level && Math.abs(i) <= 1 && !side) continue
      const tall = i % 3 === 0
      trim(i * 0.62, 0.37, 3.72, tall ? 0.13 : 0.08, tall ? 0.87 : 0.68, 0.1, red)
      if (tall) trim(i * 0.62, 0.83, 3.72, 0.15, 0.1, 0.15, brass)
    }
    const entrance = !level && !side
    for (const x of entrance ? [-2.39, 2.39] : [0]) {
      trim(x, 0.65, 3.72, entrance ? 2.8 : 7.55, 0.1, 0.15, red)
      trim(x, 0.735, 3.72, entrance ? 2.85 : 7.6, 0.07, 0.15, dark)
    }

    // A hipped roof with flared corners. Each pair of strips forms one run of tiles.
    const roof = (u: number, t: number, lift = 0) => {
      const span = 6.45 * (1 - t)
      const flare = 0.84 * Math.abs(u) ** 3.3 * (1 - t) ** 2.2
      const rise = 3.02 * (0.24 * t + 0.76 * t * t)
      return face(side, k * span * u, base + k * (2.59 + flare + rise + lift), k * span)
    }
    const rows = [0, 0.1, 0.23, 0.38, 0.54, 0.69]
    if (level === 4) rows.push(0.82, 0.945)
    const strips = 48
    for (let i = 0; i < strips; i++) {
      const u = (2 * i) / strips - 1,
        v = u + 2 / strips
      const a = i % 2 ? 0.045 : 0,
        b = 0.045 - a
      const color = tile.clone().multiplyScalar(0.8 + random() * 0.55)
      for (let j = 1; j < rows.length; j++) {
        const t = rows[j - 1],
          s = rows[j]
        quad(roof(u, t, a), roof(v, t, b), roof(v, s, b), roof(u, s, a), color)
      }
      quad(roof(u, 0, -0.14), roof(v, 0, -0.14), roof(v, 0, b), roof(u, 0, a), slate)
    }
    for (let i = 0; i < 16; i++) {
      const u = i / 8 - 1,
        v = u + 1 / 8
      quad(roof(u, 0, -0.21), roof(v, 0, -0.21), roof(v, 0, -0.14), roof(u, 0, -0.14), brass)
      quad(roof(u, 0, -0.33), roof(v, 0, -0.33), roof(v, 0, -0.21), roof(u, 0, -0.21), wood)
      quad(roof(u, 0, -0.33), roof(u, 0.55, -0.36), roof(v, 0.55, -0.36), roof(v, 0, -0.33), dark)
      rod(roof(u, 0, -0.31), roof(u, 0.46, -0.4), 0.061 * k, 0.08 * k, clay, 4)
    }
    for (let j = 1; j < rows.length; j++) {
      rod(roof(1, rows[j - 1], 0.09), roof(1, rows[j], 0.09), 0.16 * k, 0.16 * k, slate, 6)
    }
    rod(roof(1, 0, 0.09), roof(1, -0.027, 0.42), 0.18 * k, 0.078 * k, brass)
    rod(roof(1, 0, -0.26), roof(1, 0, -0.65), 0.024 * k, 0.024 * k, dark)
    rod(roof(1, 0, -0.65), roof(1, 0, -0.87), 0.063 * k, 0.13 * k, gold)
  }

  for (let i = 0; i < 4; i++) {
    const span = 10.5 - i * 0.48
    board(0, 0, i * 0.21, 0, span, 0.22, span, granite.clone().multiplyScalar(0.72 + i * 0.14))
  }
  let base = 0.81
  for (let i = 0; i < 5; i++) {
    const scale = 1 - i * 0.069
    for (let side = 0; side < 4; side++) storey(side, base, scale, i)
    base += (i === 4 ? 5.28 : 3.85) * scale
  }

  // The bronze sorin is tall enough to read against the mountain skyline.
  function finial(y: number, h: number, r: number, top: number, c: Color) {
    rod(new Vector3(0, base + y, 0), new Vector3(0, base + y + h, 0), r, top, c, 12)
  }
  finial(-0.56, 0.58, 0.72, 0.29, tile)
  finial(-0.14, 4.28, 0.17, 0.048, brass)
  finial(-0.04, 0.29, 0.3, 0.5, brass)
  finial(0.25, 0.3, 0.5, 0.16, gold)
  for (let i = 0; i < 9; i++) {
    const r = 0.53 - i * 0.035,
      y = 0.62 + i * 0.288
    finial(y, 0.072, r * 0.88, r, brass)
    finial(y + 0.072, 0.075, r, 0.14, gold)
  }
  finial(3.18, 0.34, 0.16, 0.35, brass)
  finial(3.52, 0.62, 0.35, 0.048, gold)
  finial(4.14, 0.54, 0.12, 0.01, brass)

  function pine(x: number, y: number, z: number, height: number) {
    const lean = (random() - 0.54) * 0.35
    const trunk = (t: number) =>
      new Vector3(x + height * lean * t * t, y + height * t, z - height * 0.065 * t)
    rod(trunk(0), trunk(0.54), 0.19, 0.128, wood)
    rod(trunk(0.54), trunk(1), 0.128, 0.045, dark)
    const needles = new Color(0x34493d).multiplyScalar(0.6 + random() * 0.7)
    for (let i = 0; i < 10; i++) {
      const t = 0.35 + i * 0.065,
        angle = 2.4 * i + x
      const span = height * (1.12 - t) * (0.19 + random() * 0.32)
      const crown = trunk(t).add(new Vector3(Math.sin(angle) * span, 0.06 * height, Math.cos(angle) * span))
      rod(trunk(t), crown, 0.059, 0.025, dark, 4)
      const w = height * (0.145 + random() * 0.079) * (1.23 - t * 0.63)
      const top = crown.clone().addScaledVector(up, w * 0.58)
      const bottom = crown.clone().addScaledVector(up, -w * 0.2)
      const rim: Vector3[] = []
      for (let j = 0; j < 16; j++) {
        const a = (j * turn) / 16,
          r = w * (0.48 + random() * 0.38 + (j % 2) * 0.44)
        rim.push(
          crown.clone().add(new Vector3(r * Math.sin(a), (random() - 0.38) * w * 0.44, r * Math.cos(a))),
        )
      }
      const shade = needles.clone().multiplyScalar(0.45)
      for (let j = 0; j < rim.length; j++) {
        const p = rim[j],
          q = rim[(j + 1) % rim.length]
        tri(top, p, q, needles)
        tri(bottom, q, p, shade)
      }
    }
  }

  // Fractured basalt columns merge below the mist. Pine roots start in the caps.
  function crag(x: number, y: number, z: number, radius: number, sides: number) {
    const center = new Vector3(x, y, z)
    const radii = Array.from({ length: sides }, () => radius * (0.82 + random() * 0.36))
    const moss = new Color(0x565733).multiplyScalar(0.65 + random() * 0.69)
    const stone = granite.clone().multiplyScalar(0.31 + random() * 0.45)
    let above: Vector3[] = []
    for (const depth of [0, 0.6, 1.9, 4, 4.8, 8, 14, 24]) {
      const ring = radii.map((r, i) => {
        const a = (turn * i) / sides
        const span = r * (depth ? 1.05 : 0.83) + random() * 0.31 + depth * (0.05 + random() * 0.14)
        return new Vector3(
          x + span * Math.sin(a),
          y - depth - random() * (depth ? 0.56 : 0.23),
          z + span * Math.cos(a),
        )
      })
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides
        if (!depth) tri(center, ring[i], ring[j], moss)
        else {
          const color =
            depth < 1 && random() > 0.38 ? moss : stone.clone().multiplyScalar(0.7 + random() * 0.5)
          quad(ring[i], ring[j], above[j], above[i], color)
        }
      }
      above = ring
    }
  }
  crag(0, 0, 0, 8.6, 23)
  for (let i = 0; i < 23; i++) {
    const a = (turn * (i + random() * 0.35)) / 23,
      radius = 7.6 + random() * 2.34
    const x = radius * Math.sin(a),
      z = radius * Math.cos(a),
      y = -0.2 - random() * 2.9
    crag(x, y, z, 1.45 + random() * 1.9, 8)
    const front = Math.cos(a - 0.47) > 0.6
    pine(x, y - 0.18, z, (front ? 2.25 : 4) + random() * (front ? 2.5 : 5.6))
  }
  for (let i = 0; i < 17; i++) {
    const a = (turn * (i + random() * 0.58)) / 17,
      radius = 10.6 + random() * 2.25
    const x = radius * Math.sin(a),
      z = radius * Math.cos(a),
      y = -2.26 - random() * 6.3
    crag(x, y, z, 1.4 + random() * 2.1, 7)
    if (i % 3 === 0) pine(x, y - 0.12, z, 2.7 + random() * 3.4)
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.rotateY(-0.105).translate(-22, 1, -39)
  geometry.computeVertexNormals()
  const tower = new Mesh(geometry, landmarkMaterial())
  tower.name = 'Five-storey pagoda'
  scene.add(tower)
}
