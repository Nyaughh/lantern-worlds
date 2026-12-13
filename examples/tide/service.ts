import * as T from 'three'
import { Batch, seeded, type World } from '@nyaughh/lantern'

type Finish = 'metal' | 'paint' | 'brass' | 'wood' | 'rubber' | 'concrete'
type Point = [number, number, number]
const tau = Math.PI * 2

// A rag over the push handle. The two hanging ends have different lengths
// and the creases broaden toward the hem. The stripes are part of the cloth.
function rag(batch: Batch, at: (x: number, y: number, z: number) => Point) {
  const rows = [-0.368, -0.35, -0.34, -0.328, -0.298, -0.282, -0.23, -0.16, -0.095, 0]
  for (let i = 1; i <= 7; i++) rows.push(i * 0.014)
  rows.push(0.17, 0.27, 0.35, 0.43, 0.494, 0.506, 0.538, 0.548, 0.565, 0.586)
  const grid: Point[][] = []
  for (const v of rows) {
    const row: Point[] = []
    for (let i = 0; i <= 20; i++) {
      const t = i / 20,
        u = t - 0.5
      const a = Math.PI * T.MathUtils.clamp(v / 0.098, 0, 1)
      const drop = Math.max(-v, 0, v - 0.098)
      const wave = Math.sin(19 * t + drop * 2) + 0.4 * Math.sin(37 * t - 4 * drop)
      const roll = 0.033 + drop * (0.09 + 0.042 * wave)
      const x = -0.584 + Math.cos(a) * roll + 0.005 * wave
      const y = 1.12 + 0.037 * Math.sin(a) - drop * (0.91 + 0.087 * t) + 0.01 * drop * wave
      const z = u * (0.246 + drop * 0.19) + drop * (v < 0 ? 0.12 : 0.065)
      row.push(at(x, y, z))
    }
    grid.push(row)
  }
  for (let j = 0; j < rows.length - 1; j++) {
    const p: number[] = []
    for (let i = 0; i < 20; i++) {
      const a = grid[j][i],
        b = grid[j + 1][i],
        c = grid[j + 1][i + 1],
        d = grid[j][i + 1]
      p.push(...a, ...b, ...c, ...a, ...c, ...d, ...c, ...b, ...a, ...d, ...c, ...a)
    }
    const strip = new T.BufferGeometry()
    strip.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    strip.computeVertexNormals()
    const border = j === 0 || j === rows.length - 2
    const stripe = [1, 3, 21, 23].includes(j)
    batch.add(strip, stripe ? 0x346277 : border ? 0xc1b297 : 0xded7bb, [0, 0, 0])
  }
}

/** Salt stains and wheel marks multiply the existing lit floor, including its shadows. */
function stains(w: World) {
  const rng = seeded(9127),
    canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 900; i++) {
    const a = tau * rng(),
      r = Math.sqrt(rng()) * 109
    const x = 128 + Math.cos(a) * r,
      y = 128 + Math.sin(a) * r
    const k = 1 - r / 112
    ctx.fillStyle = 'rgba(54,38,18,' + (0.12 + 0.22 * rng()) * k + ')'
    ctx.beginPath()
    ctx.ellipse(x, y, 0.8 + 19 * rng() ** 3, 0.5 + 13 * rng() ** 3, a, 0, tau)
    ctx.fill()
  }
  for (let i = 0; i < 42; i++) {
    const a = rng() * tau
    ctx.beginPath()
    ctx.arc(124, 131, 72 + 4 * rng(), a, a + 0.64 * rng())
    ctx.lineWidth = 0.42 + 1.5 * rng()
    ctx.strokeStyle = 'rgba(44,36,25,.25)'
    ctx.stroke()
  }
  const marks = new Batch()
  const plane = new T.PlaneGeometry()
  for (const [x, z, width, depth] of [
    [-6.84, 4.9, 1.68, 1.33],
    [-7.22, 5.94, 0.67, 0.74],
    [-7.09, 6.38, 0.53, 0.56],
    [6.97, -8.6, 0.87, 0.94],
    [7.27, -8.89, 0.45, 0.62],
    [-7.35, -3.76, 0.42, 1.16],
    [7.47, 7.46, 0.43, 0.92],
    [-4.94, 2.27, 0.51, 0.36],
    [-7.51, 7.57, 0.41, 1.13],
  ])
    marks.add(plane, 0xffffff, [x, 0.002, z], [width, depth, 1], new T.Euler(-Math.PI / 2, 0, 0))
  const material = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(canvas),
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    blending: T.MultiplyBlending,
  })
  const mesh = marks.mesh(material, false)
  mesh.name = 'Water rings and salt deposits'
  w.scene.add(mesh)
}

/** Mobile rinse cart, loose water line, mixing cans and a window-side mop bucket. */
export function addService(w: World, material: (kind: Finish) => T.Material) {
  const metal = new Batch(),
    paint = new Batch(),
    brass = new Batch(),
    rubber = new Batch(),
    stone = new Batch()
  const iron = 0x696f68,
    steel = 0xb3b3a3,
    rust = 0x834e37,
    black = 0x24292a,
    seal = 0x161c1d
  const red = 0xb33421,
    scarlet = 0xcd4124,
    gold = 0xb68646,
    cream = 0xddd5b7,
    green = 0x356360
  const cube = new T.BoxGeometry(),
    tube = new T.CylinderGeometry(1, 1, 1, 10)
  const spindle = new T.CylinderGeometry(1, 1, 1, 20),
    hex = new T.CylinderGeometry(1, 1, 1, 6)
  function lathe(profile: number[][], count = 24) {
    return new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      count,
    )
  }
  function line(batch: Batch, color: number, points: Point[], r: number, n: number, sides = 8) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    batch.add(new T.TubeGeometry(path, n, r, sides), color, [0, 0, 0])
  }

  // Cart-local X runs along the frame. Z is the shaft through the reel.
  const turn = 0.482,
    c = Math.cos(turn),
    s = Math.sin(turn)
  const pos = (x: number, y: number, z: number): Point => [-6.83 + x * c + z * s, y, 4.9 + z * c - x * s]
  const shaft = new T.Euler(Math.PI / 2, turn, 0, 'YXZ')
  const face = new T.Euler(0, turn, 0)
  function axle(
    b: Batch,
    col: number,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    geo = spindle,
  ) {
    b.add(geo, col, pos(x, y, z), [r, h, r], shaft)
  }
  const beam = (a: Point, b: Point, r = 0.021, col = iron) =>
    metal.segment(tube, col, pos(...a), pos(...b), r)
  const yc = 0.581,
    wheelX = -0.295,
    wheelY = 0.145
  const tyre = lathe(
    [
      [0.076, -0.039],
      [0.119, -0.041],
      [0.14, -0.03],
      [0.145, -0.018],
      [0.145, 0.018],
      [0.14, 0.03],
      [0.119, 0.041],
      [0.076, 0.039],
      [0.076, -0.039],
    ],
    24,
  )
  const flange = lathe(
    [
      [0.292, -0.013],
      [0.354, -0.014],
      [0.375, -0.008],
      [0.377, 0.009],
      [0.368, 0.014],
      [0.295, 0.014],
      [0.292, -0.013],
    ],
    40,
  )
  const edge = new T.TorusGeometry(0.365, 0.013, 6, 38)
  axle(metal, iron, wheelX, wheelY, 0, 0.024, 0.817)
  axle(rubber, seal, 0, yc, 0, 0.263, 0.443, new T.CylinderGeometry(1, 1, 1, 40))
  axle(metal, rust, 0, yc, 0, 0.073, 0.659)
  for (const side of [-1, 1]) {
    const z = 0.288 * side,
      wheelZ = 0.353 * side
    rubber.add(tyre, black, pos(wheelX, wheelY, wheelZ), [1, 1, 1], shaft)
    axle(paint, green, wheelX, wheelY, wheelZ, 0.093, 0.078)
    axle(metal, steel, wheelX, wheelY, wheelZ + 0.041 * side, 0.056, 0.009)
    axle(metal, rust, wheelX, wheelY, wheelZ + 0.052 * side, 0.033, 0.028, hex)
    for (let i = 0; i < 23; i++) {
      const a = (tau * i) / 23
      rubber.add(
        cube,
        seal,
        pos(wheelX + 0.144 * Math.sin(a), wheelY + 0.144 * Math.cos(a), wheelZ),
        [0.018, 0.006, 0.059],
        new T.Euler(0.079, turn, -a, 'YXZ'),
      )
    }
    beam([wheelX, wheelY, z], [0.364, 0.078, z])
    beam([0.335, 0.08, z], [0.335, 0.025, z], 0.023, steel)
    rubber.add(cube, seal, pos(0.335, 0.019, z), [0.089, 0.038, 0.073], face)
    beam([wheelX, 0.15, z], [0, yc, z])
    beam([0.357, 0.084, z], [0, yc, z])
    beam([wheelX, 0.133, z], [-0.57, 1.062, z], 0.022, steel)
    beam([-0.404, 0.497, z], [0, yc, z], 0.016)
    for (const [x, y] of [
      [-0.403, 0.497],
      [0.34, 0.079],
      [wheelX, 0.15],
    ])
      axle(metal, rust, x, y, z, 0.024, 0.054, hex)

    // Rolled lip, stamped spokes and oxidized fasteners on both cheeks.
    const cheek = 0.231 * side
    paint.add(flange, red, pos(0, yc, cheek), [1, 1, 1], shaft)
    paint.add(edge, scarlet, pos(0, yc, cheek + 0.013 * side), [1, 1, 1], face)
    axle(paint, red, 0, yc, cheek, 0.126, 0.041)
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6 + 0.19
      const radial = (radius: number, dz = 0) =>
        pos(radius * Math.cos(a), yc + radius * Math.sin(a), cheek + side * dz)
      const tilt = new T.Euler(0, turn, a, 'YXZ')
      paint.add(cube, red, radial(0.204), [0.231, 0.073, 0.027], tilt)
      paint.add(cube, scarlet, radial(0.212, 0.017), [0.204, 0.023, 0.012], tilt)
      metal.add(hex, i % 2 ? iron : rust, radial(0.329, 0.016), [0.012, 0.02, 0.012], shaft)
      metal.add(hex, steel, radial(0.102, 0.022), [0.009, 0.018, 0.009], shaft)
    }
    axle(metal, steel, 0, yc, 0.311 * side, 0.068, 0.029)
    axle(brass, gold, 0, yc, 0.339 * side, 0.043, 0.032, hex)
  }
  beam([0.335, 0.081, -0.294], [0.335, 0.081, 0.294])
  line(
    metal,
    steel,
    [
      pos(-0.559, 1.02, -0.288),
      pos(-0.584, 1.107, -0.265),
      pos(-0.584, 1.12, -0.19),
      pos(-0.584, 1.12, 0.19),
      pos(-0.584, 1.107, 0.265),
      pos(-0.559, 1.02, 0.288),
    ],
    0.023,
    21,
  )
  axle(rubber, black, -0.584, 1.12, 0, 0.03, 0.409)
  rag(rubber, pos)
  // Offset winding crank and a turned grip on the aisle side.
  const crank = yc + 0.122
  paint.segment(tube, scarlet, pos(0, yc, 0.361), pos(0.155, crank, 0.361), 0.022)
  axle(metal, iron, 0.155, crank, 0.429, 0.016, 0.172)
  axle(rubber, black, 0.155, crank, 0.439, 0.036, 0.118)
  axle(brass, gold, 0.155, crank, 0.508, 0.026, 0.018)
  for (let i = 0; i < 6; i++) axle(rubber, seal, 0.155, crank, 0.391 + 0.018 * i, 0.037, 0.007)
  w.player.box([-7.43, 0, 4.39], [-6.32, 0.95, 5.52])

  // A continuous helix turns into a slack line. The last section falls over
  // the raised gutter and terminates just under the surface.
  const coil: Point[] = []
  for (let i = 0; i <= 152; i++) {
    const t = i / 152,
      a = 0.74 + tau * 7.5 * (1 - t),
      r = 0.291 + 0.002 * Math.sin(a * 1.5)
    coil.push(pos(Math.cos(a) * r, yc + Math.sin(a) * r, -0.198 + 0.395 * t))
  }
  coil.push(
    pos(0.391, 0.548, 0.179),
    pos(0.634, 0.178, 0.123),
    pos(0.867, 0.043, 0.091),
    [-5.71, 0.027, 4.46],
    [-5.361, 0.026, 4.306],
    [-5.306, 0.026, 3.961],
    [-5.607, 0.026, 3.717],
    [-6.373, 0.026, 3.45],
    [-6.613, 0.026, 3.02],
    [-6.25, 0.026, 2.68],
    [-5.503, 0.026, 2.857],
    [-5.13, 0.026, 2.682],
    [-4.946, 0.026, 2.22],
    [-4.706, 0.045, 2.03],
    [-4.47, 0.049, 2.002],
    [-4.221, 0.04, 2],
    [-4.108, 0.02, 2],
    [-4.05, -0.043, 2],
    [-4.012, -0.184, 2],
  )
  line(rubber, black, coil, 0.026, 374, 9)
  for (const [x, r, d] of [
    [-4.609, 0.037, 0.036],
    [-4.56, 0.032, 0.082],
    [-4.507, 0.038, 0.034],
    [-4.475, 0.032, 0.034],
  ]) {
    brass.segment(spindle, gold, [x - d / 2, 0.054, 2.01], [x + d / 2, 0.054, 2.01], r)
  }
  for (const x of [-4.577, -4.558, -4.539])
    metal.segment(tube, iron, [x, 0.054, 2.01], [x + 0.006, 0.054, 2.01], 0.034)

  // Removable lids, pressed seams, folding wire handles and faded inventory bands.
  const can = lathe(
    [
      [0.11, 0],
      [0.146, 0.009],
      [0.153, 0.022],
      [0.145, 0.032],
      [0.145, 0.356],
      [0.15, 0.368],
      [0.146, 0.377],
      [0.119, 0.396],
      [0.058, 0.408],
      [0.058, 0.419],
      [0, 0.419],
    ],
    18,
  )
  for (const [x, z, k, col] of [
    [-7.265, 5.826, 1.08, cream],
    [-7.276, 6.253, 0.96, green],
    [-6.964, 6.107, 0.737, cream],
  ]) {
    paint.add(can, col, [x, 0, z], [k, k, k])
    const local = (a: number, h: number, d: number): Point => [x + a * k, h * k, z + d * k]
    for (const h of [0.075, 0.31]) metal.add(spindle, iron, local(0, h, 0), [0.15 * k, 0.012 * k, 0.15 * k])
    paint.add(spindle, col === cream ? green : cream, local(0, 0.225, 0), [0.148 * k, 0.058 * k, 0.148 * k])
    paint.add(spindle, red, local(0, 0.43, 0), [0.061 * k, 0.032 * k, 0.061 * k])
    line(
      metal,
      steel,
      [
        local(0, 0.306, -0.159),
        local(-0.061, 0.459, -0.127),
        local(-0.081, 0.478, 0),
        local(-0.061, 0.459, 0.127),
        local(0, 0.306, 0.159),
      ],
      0.006,
      12,
      5,
    )
    for (const s of [-1, 1])
      metal.segment(hex, rust, local(0, 0.306, 0.129 * s), local(0, 0.306, 0.166 * s), 0.018)
  }
  w.player.box([-7.46, 0, 5.63], [-6.88, 0.441, 6.409])

  // An enamel mop bucket, the handle propped against the window ledge.
  const bin = lathe(
    [
      [0.176, 0],
      [0.183, 0.01],
      [0.183, 0.026],
      [0.177, 0.031],
      [0.224, 0.329],
      [0.235, 0.333],
      [0.235, 0.35],
      [0.22, 0.358],
      [0.211, 0.346],
      [0.163, 0.045],
      [0.001, 0.045],
    ],
    28,
  )
  const bx = 6.97,
    bz = -8.6
  paint.add(bin, 0xc98a27, [bx, 0, bz])
  rubber.add(spindle, 0x324341, [bx, 0.169, bz], [0.19, 0.005, 0.19])
  for (const s of [-1, 1])
    metal.segment(hex, iron, [bx, 0.301, bz + 0.192 * s], [bx, 0.301, bz + 0.231 * s], 0.028)
  line(
    metal,
    steel,
    [
      [bx, 0.304, bz - 0.231],
      [bx - 0.18, 0.392, bz - 0.167],
      [bx - 0.231, 0.434, bz - 0.067],
      [bx - 0.231, 0.434, bz + 0.067],
      [bx - 0.18, 0.392, bz + 0.167],
      [bx, 0.304, bz + 0.231],
    ],
    0.008,
    23,
    6,
  )
  rubber.segment(tube, black, [bx - 0.232, 0.433, bz - 0.063], [bx - 0.232, 0.433, bz + 0.063], 0.018)
  const mop = (t: number): Point => [bx + 0.469 * t, 0.235 + 1.316 * t, bz - 0.37 * t]
  paint.segment(tube, 0xa97a42, mop(0), mop(1), 0.018)
  rubber.segment(tube, black, mop(0.886), mop(1.01), 0.024)
  metal.segment(spindle, steel, mop(0), mop(0.064), 0.039)
  const random = seeded(7281)
  for (let j = 0; j < 28; j++) {
    const a = (tau * j) / 28,
      dx = Math.sin(a),
      dz = Math.cos(a),
      reach = 0.104 + random() * 0.078
    line(
      rubber,
      j % 3 ? 0xbdb195 : 0x807864,
      [
        [bx + 0.026 * dx, 0.25, bz + 0.026 * dz],
        [bx + 0.096 * dx, 0.285 + random() * 0.04, bz + 0.096 * dz],
        [bx + reach * dx, 0.234 + random() * 0.033, bz + reach * dz],
        [bx + dx * 0.131, 0.145, bz + dz * 0.131],
      ],
      0.012,
      7,
      5,
    )
  }
  w.player.box([6.749, 0, -8.858], [7.33, 1.1, -8.38])

  // Chipped tile, grit and short rust flakes gather near the protected feet of piers.
  const chip = new T.IcosahedronGeometry(1, 0)
  for (const [x, z] of [
    [-7.47, -4.11],
    [-7.38, 4.39],
    [-7.454, 7.82],
    [7.26, -7.93],
    [7.417, 4.1],
    [7.39, 8.25],
  ]) {
    for (let i = 0; i < 21; i++) {
      const r = 0.006 + random() ** 3 * 0.037
      const p: Point = [x - Math.sign(x) * random() ** 2 * 0.47, 0.002, z + (random() - 0.5) * 1.3]
      const color = [0x8a7969, 0xd3cab1, 0x726759, 0x84644b][i % 4]
      stone.add(
        chip,
        color,
        p,
        [r, 0.003 + 0.17 * r, r * (0.45 + random() * 0.83)],
        new T.Euler(0, tau * random(), 0),
      )
    }
    for (let i = 0; i < 3; i++) {
      const p: Point = [x - 0.123 * Math.sign(x) * random(), 0.006, z + random() * 0.479]
      const rotation = new T.Euler(0, random() * tau, 0)
      const d = 0.032 + random() * 0.06
      stone.add(cube, 0xb8a888, p, [d, 0.013, 0.68 * d], rotation)
      paint.add(cube, i === 1 ? cream : green, [p[0], 0.014, p[2]], [d, 0.003, 0.68 * d], rotation)
    }
  }
  stains(w)
  for (const [batch, kind] of [
    [metal, 'metal'],
    [paint, 'paint'],
    [brass, 'brass'],
    [rubber, 'rubber'],
    [stone, 'concrete'],
  ] as const) {
    const mesh = batch.mesh(material(kind))
    mesh.name = 'Service equipment / ' + kind
    w.scene.add(mesh)
  }
}
