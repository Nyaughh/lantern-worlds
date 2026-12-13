import * as T from 'three'
import { Batch, seeded, type World } from '@nyaughh/lantern'
import { surface } from './surfaces.js'
import { shrineBell } from './journey/votive.js'
type Pt = [number, number, number]

/** Upper terrace. Dimensions in metres, local +z toward the approach. */
export function sanctuary(w: World, map: T.Texture) {
  const random = seeded(1801)
  const timber = new Batch(),
    iron = new Batch(),
    stone = new Batch(),
    paper = new Batch()
  const box = new T.BoxGeometry(),
    pole = new T.CylinderGeometry(1, 1, 1, 8, 1, true)
  const cap = new T.SphereGeometry(1, 10, 6),
    post = new T.CylinderGeometry(0.95, 1, 1, 16)
  const umber = 0x44231a,
    lacquer = 0x922916,
    ember = 0xae3013,
    dark = 0x221918,
    metal = 0xb78539
  const pos = (x: number, y: number, z: number): Pt => [x, 1.055 + y, z - 25.8]
  const slab = (
    batch: Batch,
    tint: number,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    rot?: T.Euler,
  ) => batch.add(box, tint, pos(x, y, z), [sx, sy, sz], rot)
  const rod = (batch: Batch, tint: number, a: Pt, b: Pt, r: number) =>
    batch.segment(pole, tint, pos(...a), pos(...b), r)
  // Cut stone footings and wooden dais with a ledge for the veranda.
  slab(stone, 0x797667, 0, -0.08, 0, 10.4, 1.1, 7.22)
  slab(stone, 0x55514b, 0, 0.485, 0, 10.58, 0.12, 7.42)
  slab(timber, umber, 0, 0.592, 0, 10.29, 0.133, 7.31)
  for (let i = 0; i < 40; i++)
    slab(timber, i % 4 === 0 ? 0x704334 : 0x5d3828, (i - 19.5) * 0.257, 0.67, 0, 0.254, 0.08, 7.23)
  for (let i = 0; i < 5; i++) {
    slab(stone, 0x797368, 0, 0.045 + 0.135 * i, 5.003 - i * 0.326, 3.72, 0.235, 0.35)
    for (const s of [-1, 1])
      slab(stone, 0x59594b, 1.98 * s, 0.09 + i * 0.132, 5.004 - 0.326 * i, 0.215, 0.32, 0.358)
  }
  w.player.box([-2.1, 1, -22.62], [2.1, 2, -20.67])
  // Front walls, return walls and recessed pairs of wooden doors.
  slab(timber, 0x3a241b, 0, 2.24, -0.11, 8.9, 3.06, 5.57)
  slab(timber, 0x261512, 0, 2.327, 2.71, 8.83, 2.86, 0.095)
  for (const s of [-1, 1]) {
    const x = s * 2.96
    paper.add(new T.PlaneGeometry(), new T.Color(1.34, 0.53, 0.17), pos(x, 2.26, 2.77), [2.48, 2.12, 1])
    for (let i = 0; i <= 18; i++)
      slab(timber, dark, x + (i - 9) * 0.137, 2.26, 2.8, i % 6 ? 0.021 : 0.064, 2.2, 0.041)
    for (let j = -5; j <= 5; j++)
      slab(timber, umber, x, 2.26 + j * 0.207, 2.823, 2.48, j % 5 ? 0.022 : 0.082, 0.02)
    for (let i = 0; i < 10; i++)
      slab(timber, i % 3 ? 0x552316 : 0x592515, s * (i * 0.143 + 0.082), 2.029, 2.794, 0.14, 2.605, 0.073)
    for (const t of [-1, 1]) slab(timber, 0x642519, s * 0.724 + 0.682 * t, 2.02, 2.849, 0.072, 2.67, 0.081)
    for (const h of [0.82, 1.32, 2.21, 3.26]) {
      slab(timber, 0x582313, s * 0.725, h, 2.86, 1.384, 0.138, 0.089)
      for (const t of [-1, 1])
        iron.add(cap, metal, pos(s * 0.725 + t * 0.53, h, 2.912), [0.037, 0.037, 0.015])
    }
    iron.add(new T.TorusGeometry(0.091, 0.014, 6, 28), metal, pos(s * 0.18, 1.97, 2.928), [1, 1, 1])
    iron.add(cap, metal, pos(s * 0.18, 2.05, 2.92), [0.051, 0.048, 0.034])
    iron.add(
      post,
      0x91622b,
      pos(s * 0.18, 2.05, 2.865),
      [0.119, 0.038, 0.119],
      new T.Euler(Math.PI * 0.5, 0, 0),
    )
    for (const h of [1.02, 2.63, 3.05]) {
      slab(iron, 0x503421, s * 1.247, h, 2.887, 0.372, 0.092, 0.034)
      for (const q of [0.03, 0.17, 0.31])
        iron.add(cap, metal, pos(s * (1.065 + q), h, 2.914), [0.023, 0.023, 0.016])
    }
    for (let j = 0; j < 10; j++)
      slab(timber, j % 2 ? umber : 0x542e1d, s * 4.47, 2.125, (j - 4.5) * 0.54, 0.086, 2.87, 0.527)
  }
  // Loaded columns, stepped brackets and overhanging beams.
  for (const x of [-4.45, -1.56, 1.56, 4.45]) {
    for (const z of [-2.85, 3.16]) {
      timber.add(post, lacquer, pos(x, 2.06, z), [0.172, 2.78, 0.172])
      for (const [h, r, len, c] of [
        [0.78, 0.223, 0.21, dark],
        [0.909, 0.19, 0.06, metal],
        [3.16, 0.209, 0.08, metal],
        [3.25, 0.25, 0.14, dark],
      ]) {
        iron.add(post, c, pos(x, h, z), [r, len, r])
      }
      for (let j = 0; j < 4; j++) {
        slab(timber, j % 2 ? ember : umber, x, 3.33 + j * 0.126, z, 0.54 + j * 0.286, 0.12, 0.46 + j * 0.21)
        for (const s of [-1, 1]) {
          slab(timber, ember, x + s * (0.21 + j * 0.112), 3.44 + j * 0.126, z, 0.152, 0.17, 0.6 + j * 0.34)
          slab(
            iron,
            metal,
            x + s * (0.21 + j * 0.112),
            3.44 + j * 0.126,
            z + 0.31 + j * 0.17,
            0.093,
            0.092,
            0.026,
          )
        }
      }
    }
  }
  for (const [h, c, width, d] of [
    [3.2, umber, 9.54, 0.14],
    [3.37, ember, 9.95, 0.16],
    [3.56, 0x43201a, 10.4, 0.21],
    [3.74, lacquer, 10.85, 0.16],
    [3.845, metal, 10.99, 0.037],
  ]) {
    slab(timber, c, 0, h, 3.05, width, d, 0.36)
  }
  // Closing boards behind the beams keep the underside in shade.
  slab(timber, 0x2e201a, 0, 3.88, 0, 10.83, 0.13, 7.68)
  for (const z of [3.69, 3.94, 4.19]) {
    slab(timber, 0x493122, 0, 4.12 - (z - 3.69) * 0.28, z, 10.33, 0.049, 0.271)
  }
  // Dense, individually spaced rafters under the curled eaves.
  const curve = (u: number) => 0.68 * u ** 6
  for (let j = -36; j <= 36; j++) {
    const x = j * 0.154
    for (const side of [-1, 1]) {
      const z = side * 3.618
      slab(timber, umber, x, 3.969 + curve(x / 5.7), z, 0.098, 0.14, 1.78, new T.Euler(0.14 * side, 0, 0))
      slab(timber, 0xe1c597, x, 3.846 + curve(x / 5.7), side * 4.51, 0.072, 0.094, 0.042)
    }
  }
  // Fold each roof panel from ridge to eave. Tile seams follow the hip.
  const batten = new T.CylinderGeometry(1, 1, 1, 6, 1, true)
  const roofVerts: number[] = [],
    roofIndex: number[] = [],
    colors: number[] = []
  const at = (side: number, u: number, t: number): Pt => {
    const k = side % 2 === 0 ? 1 : -1,
      long = side < 2
    const y = 3.977 + 2.05 * (1 - t) ** 1.72 + curve(u) * t * t
    return long ? pos(u * (2.31 + t * 3.56), y, k * 4.69 * t) : pos(k * (2.31 + t * 3.56), y, 4.69 * u * t)
  }
  for (let side = 0; side < 4; side++) {
    const cols = side < 2 ? 66 : 46,
      rows = 12
    for (let i = 0; i <= cols; i++) {
      const u = (i * 2) / cols - 1
      const shade = 0.8 + random() * 0.35
      for (let j = 0; j <= rows; j++) {
        const t = j / rows,
          v = at(side, u, t),
          idx = roofVerts.length / 3
        roofVerts.push(...v)
        colors.push(0.049 * shade, 0.059 * shade, 0.058 * shade)
        if (i && j) {
          const stride = rows + 1
          const a = [idx - stride - 1, idx - 1, idx, idx - stride - 1, idx, idx - stride]
          if (side === 0 || side === 3) a.reverse()
          roofIndex.push(...a)
        }
        if (j > 0 && i > 0 && (side < 2 || j > 3)) {
          const b = at(side, u, (j - 1) / rows)
          timber.segment(batten, i === cols ? 0x5c5952 : 0x363e3b, b, v, i === cols ? 0.093 : 0.031)
        }
      }
      if (i > 0) {
        const a = at(side, u - 2 / cols, 1),
          b = at(side, u, 1)
        for (const [h, c, r] of [
          [-0.095, 0x342922, 0.104],
          [-0.186, 0x622617, 0.068],
          [-0.267, 0xa9712c, 0.026],
          [0, 0x3d4542, 0.052],
        ]) {
          timber.segment(pole, c, [a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], r)
        }
      }
    }
  }
  const roof = new T.BufferGeometry()
  roof.setAttribute('position', new T.Float32BufferAttribute(roofVerts, 3))
  roof.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  roof.setIndex(roofIndex)
  roof.computeVertexNormals()
  const roofMaterial = surface(w, map, 'timber')
  roofMaterial.side = T.DoubleSide
  const tiled = new T.Mesh(roof, roofMaterial)
  tiled.castShadow = true
  tiled.renderOrder = 0.12
  w.scene.add(tiled)
  for (let j = 0; j < 4; j++)
    slab(
      timber,
      j === 2 ? 0x9a6e38 : 0x303932,
      0,
      6.021 + j * 0.088,
      0,
      5.12 + j * 0.155,
      0.099,
      0.43 - j * 0.065,
    )
  for (const side of [-1, 1]) {
    for (const x of [2.23, 2.62, 2.84]) iron.add(cap, 0x8c7142, pos(side * x, 6.32, 0), [0.134, 0.2, 0.15])
    // Wooden balustrades beside the approach.
    for (const h of [0.88, 1.17, 1.43])
      slab(timber, ember, side * 3.56, h, 3.58, 3.16, h > 1.2 ? 0.107 : 0.068, 0.112)
    for (let j = 0; j <= 5; j++) {
      const x = side * (2.05 + j * 0.6)
      slab(timber, lacquer, x, 1.09, 3.58, 0.125, 0.86, 0.125)
      iron.add(cap, metal, pos(x, 1.55, 3.58), [0.098, 0.127, 0.098])
    }
  }
  // Saisen-bako. Inclined cedar louvres open over a dark well. The coin
  // strikes the second slat and tips over its bevel into the slot behind it.
  const brass = 0xc99146
  slab(timber, 0x140908, 0, 1.14, 3.155, 1.88, 0.45, 0.635)
  for (const s of [-1, 1]) {
    slab(timber, umber, s * 0.86, 0.787, 3.155, 0.16, 0.151, 0.688)
    slab(timber, 0x894629, s * 0.96, 1.22, 3.155, 0.085, 0.712, 0.702)
    slab(timber, 0x74361d, 0, 1.141, 3.155 + 0.311 * s, 1.884, 0.603, 0.074)
    for (const h of [0.856, 1.418]) {
      slab(timber, 0x874326, 0, h, 3.155 + 0.34 * s, 2.06, 0.091, 0.091)
      slab(iron, metal, 0, h, 3.155 + 0.386 * s, 2.07, 0.018, 0.006)
      slab(timber, 0xa45830, s * 0.965, h, 3.155, 0.124, 0.092, 0.726)
      for (const j of [-1, 1]) {
        slab(iron, 0x38261a, s * 0.939, h, 3.545, 0.19, 0.095, 0.015)
        slab(iron, 0x38261a, s * 1.03, h, 3.155 + 0.297 * j, 0.012, 0.096, 0.18)
        iron.add(cap, brass, pos(s * (0.944 + j * 0.066), h, 3.555), [0.011, 0.011, 0.007])
      }
    }
    slab(timber, 0x67321c, s * 0.896, 1.142, 3.51, 0.104, 0.48, 0.06)
    slab(timber, 0xb56b39, 0, 1.499, 3.155 + 0.348 * s, 2.045, 0.084, 0.079)
    slab(timber, 0xcc854b, s * 0.967, 1.499, 3.155, 0.112, 0.086, 0.615)
    for (const j of [-1, 1]) {
      const z = 3.155 + 0.343 * j
      slab(iron, 0x443328, s * 0.944, 1.544, z, 0.164, 0.01, 0.094)
      slab(iron, 0x443328, s * 0.967, 1.544, z - 0.077 * j, 0.113, 0.01, 0.062)
      for (const dx of [0.887, 0.985]) iron.add(cap, brass, pos(s * dx, 1.55, z), [0.011, 0.006, 0.011])
    }
  }
  for (let i = 0; i < 6; i++) {
    const z = 3.407 - 0.101 * i
    slab(
      timber,
      i % 3 === 0 ? 0xb87543 : 0xae6837,
      0,
      1.474,
      z,
      1.84,
      0.065,
      0.061,
      new T.Euler(-0.46, 0, 0),
    )
    slab(timber, 0xc88648, 0, 1.504, z - 0.015, 1.84, 0.009, 0.061, new T.Euler(-0.46, 0, 0))
  }
  // Three comma-shaped lobes, cut from sheet brass and pinned to the front.
  const face = new T.Euler(Math.PI * 0.5, 0, 0)
  iron.add(post, 0x392115, pos(0, 1.139, 3.507), [0.206, 0.015, 0.206], face)
  iron.add(new T.TorusGeometry(0.188, 0.009, 6, 48), brass, pos(0, 1.139, 3.521))
  const tomoe = new T.Shape()
  tomoe.moveTo(0.014, 0.156)
  tomoe.bezierCurveTo(-0.185, 0.127, -0.095, -0.063, -0.016, 0.027)
  tomoe.bezierCurveTo(0.02, 0.078, -0.091, 0.118, 0.014, 0.156)
  const lobe = new T.ExtrudeGeometry(tomoe, {
    depth: 0.007,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 1,
  })
  for (let i = 0; i < 3; i++)
    iron.add(lobe, 0xebae53, pos(0, 1.139, 3.516), [1, 1, 1], new T.Euler(0, 0, (i * Math.PI * 2) / 3))
  // Bridle for the swinging suzu.
  rod(iron, dark, [0, 3.52, 3.714], [0, 3.93, 3.714], 0.027)
  iron.add(new T.TorusGeometry(0.063, 0.016, 6, 24), brass, pos(0, 3.524, 3.714))
  shrineBell(w)
  // Trailhead terrace faces the distant mountain ranges.
  slab(stone, 0x6e6a64, 0, -1.49, 47.35, 9.5, 0.935, 2.24)
  for (let i = -9; i <= 9; i++) slab(timber, 0x805432, 0, -1.01, 47.35 + i * 0.117, 9.27, 0.087, 0.114)
  for (let j = -4; j <= 4; j++) {
    const x = j * 1.11
    slab(timber, 0x5a3521, x, -0.49, 46.77, 0.157, 1.142, 0.157)
    slab(iron, dark, x, 0.064, 46.77, 0.207, 0.153, 0.207)
    iron.add(cap, 0x856a32, pos(x, 0.172, 46.77), [0.093, 0.143, 0.093])
  }
  for (const h of [-0.734, -0.533, -0.088]) slab(timber, 0x6c3b27, 0, h, 46.77, 9.09, 0.131, 0.131)
  for (const [batch, kind] of [
    [stone, 'rock'],
    [timber, 'timber'],
    [iron, 'bronze'],
    [paper, 'lit'],
  ] as const) {
    const mesh = batch.mesh(surface(w, map, kind), kind !== 'lit')
    mesh.name = 'Prayer hall / ' + kind
    // The deck covers most of the stone foundation. Write its depth first.
    if (kind === 'rock') mesh.renderOrder = 0.1
    w.scene.add(mesh)
  }
}
