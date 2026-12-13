import * as T from 'three'
import { seeded, type World } from '@nyaughh/lantern'
import { trees } from './layout.js'
import { foliage, surface } from './surfaces.js'

const tau = Math.PI * 2
const { sin, cos } = Math
const V = T.Vector3

/** Narrow folded strips for leaf sprays, blades and stems. Vertices are world space. */
export class Strips {
  readonly points: number[] = []
  readonly color: number[] = []
  readonly uv: number[] = []
  readonly faces: number[] = []
  vertex(x: number, y: number, z: number, tint: T.Color, u: number, v: number, shade = 1) {
    this.points.push(x, y, z)
    this.color.push(tint.r * shade, tint.g * shade, tint.b * shade)
    this.uv.push(u, v)
  }
  row(
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    tint: T.Color,
    v: number,
    shade = 1,
  ) {
    const i = this.points.length / 3
    this.vertex(x - dx, y - dy, z - dz, tint, 0, v, shade)
    this.vertex(x + dx, y + dy, z + dz, tint, 1, v, shade * 0.96)
    if (v > 0) this.faces.push(i - 2, i - 1, i, i, i - 1, i + 1)
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.points, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.color, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.faces)
    return g
  }
  mesh(material: T.Material, name: string) {
    const mesh = new T.Mesh(this.geometry(), material)
    mesh.name = name
    return mesh
  }
}

export const palette = [
  [0xb1210c, 0xd33b0f, 0x811609, 0xe25411],
  [0x811709, 0xaf220c, 0xd43c0a, 0xed5b18],
  [0xeb8b1d, 0xd24b0e, 0xe5ae36, 0xcd6212],
]

export function maples(
  w: World,
  noise: T.Texture,
  cutout: T.Texture,
  soil: (x: number, z: number) => number,
) {
  const bark = new Strips(),
    leaves = new Strips(),
    seams: number[] = []
  const rand = seeded(801)
  const charcoal = new T.Color(0x59463a),
    moss = new T.Color(0x606033)
  const tint = new T.Color()

  // Parallel transport keeps the grain running along curved limbs and avoids twisting at elbows.
  function limb(guide: T.Vector3[], widths: number[], sides: number, steps: number, root = false) {
    const path = new T.CatmullRomCurve3(guide)
    const curve = path.getPoints(steps)
    const axis = new V(),
      u = new V(),
      v = new V()
    const ragged = Array.from({ length: sides }, () => rand() * 0.158 - 0.079)
    const start = rand() * tau,
      base = rand() * 3
    let length = 0
    for (let j = 0; j <= steps; j++) {
      const pos = curve[j],
        k = (j / steps) * (widths.length - 1),
        i = Math.min(widths.length - 2, Math.floor(k))
      const radius = T.MathUtils.lerp(widths[i], widths[i + 1], k - i)
      axis.subVectors(curve[Math.min(steps, j + 1)], curve[Math.max(0, j - 1)]).normalize()
      if (j === 0) u.set(Math.abs(axis.x) < 0.85 ? 1 : 0, Math.abs(axis.x) < 0.85 ? 0 : 1, 0)
      else length += pos.distanceTo(curve[j - 1])
      u.addScaledVector(axis, -u.dot(axis)).normalize()
      v.crossVectors(axis, u)
      const first = bark.points.length / 3
      seams.push(first, first + sides)
      for (let s = 0; s <= sides; s++) {
        const a = (tau * s) / sides,
          t = a + start + 0.12 * length
        const furrow = ragged[s % sides] + 0.057 * sin(3 * t + length) + 0.03 * cos(5 * t)
        const r = radius * (1 + furrow * (root ? 1.5 : 1))
        const dx = r * cos(t),
          dy = r * sin(t) * 0.93
        const up = u.y * dx + v.y * dy
        tint.copy(charcoal)
        if (root) tint.lerp(moss, Math.max(0, up / r) * 0.7)
        bark.vertex(
          pos.x + u.x * dx + v.x * dy,
          pos.y + up,
          pos.z + u.z * dx + v.z * dy,
          tint,
          a * widths[0] + start,
          length + base,
          (0.87 + furrow * 1.75) * (root ? 0.72 : 1),
        )
        if (j > 0 && s > 0) {
          const b = first + s,
            a = b - sides - 1
          bark.faces.push(a - 1, a, b - 1, b - 1, a, b)
        }
      }
    }
    return curve
  }

  for (const [x, z, k, paletteId] of trees) {
    const y = soil(x, z)
    const colors = palette[paletteId]
    const angle0 = rand() * tau
    const cardinal = (a: number, d: number, rise: number, side = 0) =>
      new V((cos(a) * d - sin(a) * side) * k, rise * k, (sin(a) * d + cos(a) * side) * k)
    const start = new V(x, y, z)
    const nearRidge = x < 0 && x > -6 && z < -8
    const lean = nearRidge
      ? Math.PI
      : Math.abs(x) < 8
        ? (x < 0 ? 0 : Math.PI) + (rand() - 0.5) * 1.7
        : rand() * tau
    const off = (d: number, rise: number, side = 0) => start.clone().add(cardinal(lean, d, rise, side))
    const fork = 2.62 + 0.6 * rand() + (nearRidge ? 1.11 : 0)
    const trunk = limb(
      [
        off(0, -0.48),
        off(0, 0.08),
        off(0.025, 0.52, 0.04),
        off(0.16, 1.32, 0.09),
        off(0.29, 2.01, 0.016),
        off(0.54, fork, 0.13),
        off(0.81, fork + 0.74, 0.17),
        off(0.67, fork + 1.42, 0.2),
        off(0.89, fork + 2.18, -0.03),
        off(0.76, fork + 2.82, 0.31),
      ],
      [0.65, 0.55, 0.389, 0.327, 0.294, 0.265, 0.21, 0.159, 0.094, 0.019].map((n) => n * k),
      16,
      18,
    )
    // Use successive trunk sections so collision follows the lean at eye level.
    for (let j = 0; j < 11; j += 3) {
      const a = trunk[j],
        b = trunk[j + 3],
        d = [0.37, 0.29, 0.245, 0.21][j / 3] * k
      w.player.box(
        [Math.min(a.x, b.x) - d, a.y, Math.min(a.z, b.z) - d],
        [Math.max(a.x, b.x) + d, b.y, Math.max(a.z, b.z) + d],
      )
    }
    for (let i = 0; i < 8; i++) {
      const a = angle0 + ((i + rand() * 0.6) * tau) / 8,
        extent = 0.96 + rand() * 1.1,
        skew = rand() - 0.5
      const root = (dist: number, h: number, bend: number) => {
        const p = off(0, 0).add(cardinal(a, dist, 0, bend))
        p.y = soil(p.x, p.z) + h * k
        return p
      }
      const toe = root(0.73 * extent, 0.007, skew * 0.48)
      limb(
        [
          off(0.04, 0.52 + rand() * 0.25),
          root(0.36, 0.28, 0.01),
          root(0.51 * extent, 0.104, skew * 0.29),
          toe,
          root(extent, -0.205, skew),
        ],
        [0.22, 0.235, 0.15, 0.076, 0.022].map((n) => n * k),
        8,
        7,
        true,
      )
      if (i % 2)
        limb(
          [toe, root(0.9 * extent, 0.009, -skew * 0.23), root(extent * 1.14, -0.17, -skew * 0.76)],
          [0.064 * k, 0.048 * k, 0.016 * k],
          5,
          4,
          true,
        )
    }

    // Branches finish in fans of bending petioles. The first row always touches the twig.
    function spray(anchor: T.Vector3, a: number, hue: number) {
      const count = 3 + Math.floor(rand() * 3)
      const slope = rand() * 0.94 - 0.24
      for (let j = 0; j < count; j++) {
        const yaw = a + ((j + rand() * 0.6) * tau) / count,
          roll = (rand() - 0.5) * 1.42
        const axis = cardinal(yaw, 0.63 + rand() * 0.35, slope + rand() * 0.83 - 0.45)
        const side = cardinal(yaw, 0, sin(roll) * 0.47, cos(roll) * 0.47).multiplyScalar(
          0.74 + rand() * 0.6,
        )
        const bend = (0.19 + rand() * 0.35) * k
        tint.set(colors[rand() < 0.45 ? hue : Math.floor(rand() * 4)]).multiplyScalar(0.73 + rand() * 0.46)
        for (const v of [0, 0.49, 1]) {
          const s = v === 0 ? 0.18 : v === 1 ? 0.92 : 1.05
          leaves.row(
            anchor.x + axis.x * v,
            anchor.y + axis.y * v - bend * v * v,
            anchor.z + axis.z * v,
            side.x * s,
            side.y * s + v * 0.09 * k,
            side.z * s,
            tint,
            v,
            0.6 + v * 0.51,
          )
        }
      }
    }
    const count = 8 + Math.floor(rand() * 2)
    for (let i = 0; i < count; i++) {
      const h = i / (count - 1),
        a = angle0 + i * 2.39996 + rand() * 0.33
      const base = trunk[9 + Math.round(h * 9)],
        d = (2.26 + 0.64 * rand()) * (1 - h * 0.65)
      // The two trees overlooking the pagoda have their low branches trained upward.
      const rise = nearRidge ? 3.06 : x < 0 && x > -7 && z > 8 && z < 12 ? 1.28 : 0
      const lift = (0.7 + rand() * 0.95) * (1 - 0.21 * h) + rise * (1 - 0.45 * h)
      const bend = (rand() - 0.5) * 0.72
      const branch = [
        base,
        base.clone().add(cardinal(a, d * 0.24, lift * 0.46, bend * 0.09)),
        base.clone().add(cardinal(a, d * 0.6, lift * 0.67, bend)),
        base.clone().add(cardinal(a, d, lift, bend * 1.36)),
      ]
      const width = (0.167 - 0.075 * h) * k
      const arc = limb(branch, [width, width * 0.73, width * 0.48, 0.025 * k], 8, 7)
      for (let j = 0; j < 4; j++) {
        const origin = arc[3 + Math.round((j * 4) / 3)]
        const heading = a + (j % 2 ? 1 : -1) * (0.38 + rand() * 0.97)
        const length = (0.67 + rand() * 0.81) * (1 - h * 0.2)
        const end = origin.clone().add(cardinal(heading, length, 0.13 + rand() * 0.96))
        const tips = limb(
          [
            origin,
            origin
              .clone()
              .lerp(end, 0.48)
              .add(cardinal(heading, 0.02, 0.14, rand() * 0.36 - 0.18)),
            end,
          ],
          [(0.064 - j * 0.01) * k, (0.037 - j * 0.006) * k, 0.012 * k],
          5,
          4,
        )
        const hue = Math.floor(rand() * 4)
        for (let m = 0; m < 3; m++) {
          const p = tips[m + 2],
            yaw = heading + (m - 1) * 1.36
          const q = p.clone().add(cardinal(yaw, 0.32 + rand() * 0.49, rand() * 0.61 - 0.26))
          limb(
            [
              p,
              p
                .clone()
                .lerp(q, 0.45)
                .add(cardinal(yaw, 0, 0.092, 0.08)),
              q,
            ],
            [0.022 * k, 0.014 * k, 0.004 * k],
            3,
            2,
          )
          spray(q, yaw, hue)
        }
      }
    }
  }
  const wood = bark.mesh(surface(w, noise, 'bark'), 'Maple wood')
  // Only the bark shader consumes normals. The grass, ferns, flowers and
  // leaf cards all use their own lighting, independent of card orientation.
  wood.geometry.computeVertexNormals()
  const normals = wood.geometry.attributes.normal
  const a = new V(),
    b = new V()
  for (let i = 0; i < seams.length; i += 2) {
    a.fromBufferAttribute(normals, seams[i])
      .add(b.fromBufferAttribute(normals, seams[i + 1]))
      .normalize()
    normals.setXYZ(seams[i], a.x, a.y, a.z)
    normals.setXYZ(seams[i + 1], a.x, a.y, a.z)
  }
  const crown = leaves.mesh(foliage(w, cutout, 'canopy'), 'Maple foliage')
  crown.userData.shadowCutout = cutout
  crown.castShadow = wood.castShadow = true
  w.scene.add(wood, crown)
}
