import * as T from 'three'
import { Batch, type World } from '@nyaughh/lantern'
import { lamps, ground } from './layout.js'
import type { Vec3 } from '@nyaughh/lantern/bake'

const tau = Math.PI * 2
type Course = [radius: number, height: number, lift?: number]

/** A continuous stone profile. For hexagonal roofs lift each corner
 * independently of the middle of the eave, including the soffit. */
export function courses(profile: Course[], sides: number, roof = false) {
  const p: number[] = [],
    indices: number[] = []
  for (const [j, [radius, height, lift = 0]] of profile.entries()) {
    for (let i = 0; i < sides; i++) {
      const a = tau * (i / sides + 1 / 12)
      const t = ((i * 6) / sides) % 1
      const corner = a - (t * tau) / 6
      const x = roof ? T.MathUtils.lerp(Math.sin(corner), Math.sin(corner + tau / 6), t) : Math.sin(a)
      const z = roof ? T.MathUtils.lerp(Math.cos(corner), Math.cos(corner + tau / 6), t) : Math.cos(a)
      p.push(x * radius, height + lift * (2 * t - 1) ** 2, z * radius)
      if (!j) continue
      const u = (j - 1) * sides + i,
        v = (j - 1) * sides + ((i + 1) % sides)
      if (profile[j - 1][0]) indices.push(u, v, u + sides)
      if (radius) indices.push(v, v + sides, u + sides)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setIndex(indices)
  const out = g.toNonIndexed()
  out.computeVertexNormals()
  return out
}

/** Kasuga lanterns. All twelve share the same forms and the same three
 * batches as the gates. The firebox lines up with the baked light sources. */
export function addLanterns(w: World, stone: Batch, metal: Batch, light: Batch) {
  const foot = courses(
    [
      [0.465, -0.32],
      [0.465, 0.12],
      [0.446, 0.145],
      [0.412, 0.145],
      [0.412, 0.193],
      [0.384, 0.208],
      [0.37, 0.208],
      [0.37, 0.226],
      [0.336, 0.258],
      [0.286, 0.282],
      [0, 0.282],
    ],
    6,
  )
  const shaft = courses(
    [
      [0.277, 0.272],
      [0.286, 0.288],
      [0.286, 0.309],
      [0.265, 0.315],
      [0.244, 0.352],
      [0.191, 0.384],
      [0.191, 0.403],
      [0.168, 0.414],
      [0.162, 0.44],
      [0.147, 0.447],
      [0.144, 0.623],
      [0.157, 0.632],
      [0.157, 0.652],
      [0.144, 0.658],
      [0.143, 0.687],
      [0.158, 0.695],
      [0.158, 0.713],
      [0.145, 0.72],
      [0.147, 0.86],
      [0.169, 0.866],
      [0.169, 0.895],
      [0.2, 0.903],
      [0.215, 0.936],
      [0.26, 0.956],
      [0.26, 0.987],
    ],
    18,
  )
  const table = courses(
    [
      [0.212, 0.934],
      [0.302, 0.968],
      [0.39, 1.035],
      [0.417, 1.042],
      [0.417, 1.068],
      [0.396, 1.075],
      [0.396, 1.103],
      [0.411, 1.105],
      [0.411, 1.136],
      [0.397, 1.15],
      [0, 1.15],
    ],
    6,
  )
  const frame = courses(
    [
      [0.304, 1.145],
      [0.304, 1.177],
      [0.29, 1.19],
      [0, 1.19],
    ],
    6,
  )
  const pillar = courses(
    [
      [0.053, 1.148],
      [0.053, 1.207],
      [0.041, 1.219],
      [0.037, 1.522],
      [0.05, 1.54],
      [0.05, 1.59],
    ],
    6,
  )
  const ceiling = courses(
    [
      [0, 1.546],
      [0.308, 1.546],
      [0.319, 1.56],
      [0.319, 1.581],
      [0.35, 1.59],
      [0.35, 1.629],
    ],
    6,
  )
  const cap = courses(
    [
      [0.272, 1.583],
      [0.494, 1.619, 0.059],
      [0.54, 1.61, 0.077],
      [0.552, 1.624, 0.082],
      [0.554, 1.666, 0.082],
      [0.533, 1.678, 0.074],
      [0.466, 1.69, 0.049],
      [0.357, 1.719, 0.027],
      [0.275, 1.754, 0.009],
      [0.204, 1.806],
      [0.154, 1.872],
      [0, 1.872],
    ],
    36,
    true,
  )
  const ridge = new T.TubeGeometry(
    new T.CatmullRomCurve3(
      [
        [0, 1.86, 0.137],
        [0, 1.778, 0.24],
        [0, 1.742, 0.37],
        [0, 1.746, 0.51],
        [0, 1.78, 0.552],
        [0, 1.796, 0.524],
        [0, 1.777, 0.503],
      ].map(([x, y, z]) => new T.Vector3(x, y, z)),
    ),
    10,
    0.022,
    6,
  )
  const lotus = courses(
    [
      [0.122, 1.85],
      [0.148, 1.874],
      [0.148, 1.905],
      [0.132, 1.916],
      [0.118, 1.943],
      [0.074, 1.967],
      [0.074, 1.984],
      [0.113, 2.009],
      [0.123, 2.043],
      [0.117, 2.077],
      [0.083, 2.118],
      [0.046, 2.148],
      [0.026, 2.186],
      [0, 2.208],
    ],
    18,
  )
  const petal = new T.IcosahedronGeometry(1)
  const bar = new T.BoxGeometry()
  const paper = new T.PlaneGeometry()
  const circle = new T.TorusGeometry(0.074, 0.008, 5, 20)
  const boss = new T.IcosahedronGeometry(1)
  const granite = 0x918d80,
    shade = 0x686958,
    iron = 0x372e22,
    bronze = 0x987147
  const fire = new T.Color(5.2, 1.56, 0.28)
  for (const z of lamps)
    for (const side of [-1, 1]) {
      const x = side * 2.32,
        y = ground(x, z)
      const origin: Vec3 = [x, y, z]
      w.player.box([x - 0.37, y - 0.29, z - 0.37], [x + 0.37, y + 2.2, z + 0.37])
      stone
        .add(foot, shade, origin)
        .add(shaft, granite, origin)
        .add(table, 0x878577, origin)
        .add(frame, shade, origin)
        .add(ceiling, shade, origin)
        .add(cap, 0x80816d, origin)
        .add(lotus, granite, origin)
      for (let i = 0; i < 12; i++) {
        const angle = (tau * i) / 12
        for (const [r, h, s] of [
          [0.23, 0.34, -1],
          [0.248, 0.958, 1],
          [0.112, 1.927, -1],
        ]) {
          const width = r * 0.243
          stone.add(
            petal,
            0x938e7e,
            [x + r * Math.sin(angle), y + h, z + r * Math.cos(angle)],
            [width, width * 0.64, width * 1.1],
            new T.Euler(-s * 0.56, angle, 0, 'YXZ'),
          )
        }
      }
      for (let i = 0; i < 6; i++) {
        const a = (tau * i) / 6,
          ca = Math.cos(a),
          sa = Math.sin(a)
        const at = (u: number, v: number, d: number): Vec3 => [
          x + ca * u + sa * d,
          y + v,
          z + ca * d - sa * u,
        ]
        const face = new T.Euler(0, a, 0)
        const corner = new T.Euler(0, a + tau / 12, 0)
        stone.add(pillar, granite, at(0.138, 0, 0.239), [1, 1, 1], corner)
        stone.add(ridge, 0x868573, origin, [1, 1, 1], corner)
        light.add(paper, fire, at(0, 1.37, 0.215), [0.249, 0.38, 1], face)
        const slat = (
          u: number,
          h: number,
          d: number,
          width: number,
          height: number,
          col = iron,
          angle = 0,
        ) =>
          metal.add(bar, col, at(u, 1.37 + h, d), [width, height, 0.013], new T.Euler(0, a, angle, 'YXZ'))
        for (const s of [-1, 1]) {
          slat(s * 0.102, 0, 0.225, 0.019, 0.373)
          slat(0, s * 0.164, 0.236, 0.211, 0.019)
          slat(0, s * 0.122, 0.23, 0.209, 0.009, bronze)
          slat(0, s * 0.118, 0.24, 0.011, 0.088)
          for (const t of [-1, 1]) {
            slat(t * 0.047, s * 0.108, 0.235, 0.01, 0.11)
            slat(t * 0.076, s * 0.072, 0.237, 0.01, 0.074, bronze, (-s * t * Math.PI) / 4)
          }
        }
        // Pierced moon window with a recessed bronze lip.
        metal.add(circle, bronze, at(0, 1.37, 0.242), [1, 1, 1], face)
        metal.add(boss, bronze, at(0, 1.09, 0.35), [0.023, 0.023, 0.012], face)
      }
    }
}
