import * as T from 'three'
import { Batch, type World } from '@nyaughh/lantern'

type Finish = 'metal' | 'paint' | 'concrete' | 'brass' | 'wood' | 'rubber'
type Point = [number, number, number]

/** Four horizontal pump sets and their common headers, viewed from the east aisle. */
export function addPumps(w: World, material: (kind: Finish) => T.Material): void {
  const metal = new Batch(),
    paint = new Batch(),
    brass = new Batch()
  const concrete = new Batch(),
    rubber = new Batch()
  const dark = 0x323c39,
    iron = 0x56605a,
    rust = 0x865539,
    steel = 0x9d9d89
  const cream = 0xc6c2ac,
    ivory = 0xdfd6b6,
    ink = 0x192425,
    seal = 0x222725
  const red = 0xa33321,
    gold = 0xb68c50,
    ochre = 0xc38a3a,
    teal = 0x316663
  const cube = new T.BoxGeometry(),
    pipe = new T.CylinderGeometry(1, 1, 1, 20)
  const tube = new T.CylinderGeometry(1, 1, 1, 8),
    nut = new T.CylinderGeometry(1, 1, 1, 6)
  const elbow = new T.TorusGeometry(0.48, 0.172, 16, 10, Math.PI / 2)
  const wheel = new T.TorusGeometry(0.227, 0.019, 8, 28)
  const wire = new T.TorusGeometry(1, 0.034, 5, 24)
  const uBolt = new T.TorusGeometry(1, 0.076, 6, 14, Math.PI)
  const axisX = new T.Euler(0, 0, -Math.PI / 2),
    face = new T.Euler(0, Math.PI / 2, 0)
  const around = (i: number, count: number) => (i * Math.PI * 2) / count
  function box(b: Batch, color: number, at: Point, size: Point, tilt?: number) {
    b.add(cube, color, at, size, tilt === undefined ? undefined : new T.Euler(tilt, 0, 0))
  }
  function rod(b: Batch, color: number, a: Point, end: Point, radius: number) {
    b.segment(radius > 0.065 ? pipe : tube, color, a, end, radius)
  }
  function axle(b: Batch, c: number, x: number, y: number, z: number, r: number, length: number) {
    b.add(pipe, c, [x, y, z], [r, length, r], axisX)
  }
  function casting(section: [number, number][], steps = 32) {
    return new T.LatheGeometry(
      section.map(([x, r]) => new T.Vector2(r, x)),
      steps,
    )
  }
  const scroll = casting([
    [-0.36, 0.23],
    [-0.31, 0.34],
    [-0.24, 0.46],
    [-0.16, 0.51],
    [0.12, 0.51],
    [0.22, 0.46],
    [0.29, 0.33],
    [0.31, 0.17],
    [0.31, 0],
  ])
  const jacket = casting([
    [-0.52, 0.12],
    [-0.48, 0.29],
    [-0.41, 0.34],
    [0.39, 0.34],
    [0.43, 0.36],
    [0.58, 0.36],
    [0.623, 0.326],
    [0.623, 0.24],
  ])
  const valve = casting(
    [
      [-0.19, 0.17],
      [-0.09, 0.218],
      [0.085, 0.218],
      [0.19, 0.17],
    ],
    20,
  )
  const bezel = casting(
    [
      [-0.046, 0.001],
      [-0.046, 0.145],
      [0.027, 0.145],
      [0.044, 0.135],
      [0.044, 0.123],
      [0.034, 0.118],
      [0.034, 0.001],
    ],
    32,
  )
  const cable = new T.TubeGeometry(
    new T.CatmullRomCurve3([
      new T.Vector3(-12.9, 1.29, -0.176),
      new T.Vector3(-12.9, 1.25, -0.396),
      new T.Vector3(-12.92, 0.891, -0.508),
      new T.Vector3(-12.9, 0.468, -0.534),
      new T.Vector3(-12.82, 0.364, -0.72),
      new T.Vector3(-12.729, 0.417, -0.961),
      new T.Vector3(-12.729, 0.422, -1.086),
    ]),
    36,
    0.023,
    8,
  )

  // Opposed flange plates with an exposed dark gasket and through studs.
  function flange(at: Point, along: 0 | 1 | 2, color: number, r = 0.172) {
    const shift = (a: number, b = 0, c = 0): Point => {
      const p: Point = [...at]
      p[along] += a
      p[(along + 1) % 3] += b
      p[(along + 2) % 3] += c
      return p
    }
    rod(rubber, seal, shift(-0.012), shift(0.012), r + 0.049)
    for (const s of [-1, 1]) rod(paint, color, shift(s * 0.011), shift(s * 0.054), r + 0.081)
    for (let i = 0; i < 8; i++) {
      const a = around(i + 0.5, 8),
        y = (r + 0.043) * Math.cos(a),
        z = (r + 0.043) * Math.sin(a)
      metal.segment(nut, i % 3 ? iron : rust, shift(-0.08, y, z), shift(0.08, y, z), 0.021)
    }
  }

  // All instrument faces point toward +X. Positive Z is left on the plate.
  function gauge(x: number, y: number, z: number, reading: number) {
    brass.add(bezel, gold, [x, y, z], [1, 1, 1], axisX)
    axle(paint, ivory, x + 0.036, y, z, 0.121, 0.006)
    const mark = (a: number, r: number, l: number, width: number, c: number) =>
      box(paint, c, [x + 0.04, y + r * Math.cos(a), z + r * Math.sin(a)], [0.002, l, width], a)
    for (let i = 0; i <= 24; i++)
      mark(2.32 - i * 0.193, 0.098, i % 4 ? 0.012 : 0.026, 0.005, i < 20 ? ink : red)
    mark(reading, 0.031, 0.139, 0.009, ink)
    box(paint, ink, [x + 0.04, y - 0.056, z], [0.002, 0.012, 0.052])
    box(paint, ink, [x + 0.04, y - 0.069, z], [0.002, 0.004, 0.032])
    for (const s of [-1, 1]) axle(metal, dark, x + 0.043, y - 0.06, z + 0.065 * s, 0.005, 0.009)
    axle(brass, rust, x + 0.046, y, z, 0.015, 0.012)
  }

  // Screen-printed strokes keep the channel identifiers legible up close.
  function label(x: number, y: number, z: number, id: number, scale: number) {
    const segments = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg']
    const strokes = ['abefg', 'g', segments[0], segments[id]]
    const bars = [
      [0, 1, 1, 0],
      [0.5, 0.5, 0, 1],
      [0.5, -0.5, 0, 1],
      [0, -1, 1, 0],
      [-0.5, -0.5, 0, 1],
      [-0.5, 0.5, 0, 1],
      [0, 0, 1, 0],
    ]
    box(paint, ink, [x, y, z], [0.012, scale * 3.4, scale * 7.6])
    for (const s of [-1, 1]) axle(metal, steel, x + 0.009, y, z + scale * 3.43 * s, 0.007, 0.007)
    for (let i = 0; i < 4; i++)
      for (const char of strokes[i]) {
        const [u, v, d, h] = bars[char.charCodeAt(0) - 97]
        box(
          paint,
          ivory,
          [x + 0.007, y + v * scale, z - (u + 1.65 * (i - 1.5)) * scale],
          [0.002, (h + 0.18) * scale, (d + 0.18) * scale],
        )
      }
  }

  function starter(z: number, id: number) {
    const x = -12.63
    box(concrete, 0x908977, [x, 0.07, z], [0.53, 0.14, 0.79])
    box(metal, dark, [x, 0.16, z], [0.44, 0.06, 0.69])
    box(paint, 0xa7ac9c, [x, 1.02, z], [0.41, 1.71, 0.68])
    box(rubber, seal, [x + 0.209, 1.016, z], [0.016, 1.64, 0.635])
    box(paint, cream, [x + 0.23, 1.016, z], [0.04, 1.62, 0.615])
    box(paint, 0xb7bdac, [x, 1.887, z], [0.565, 0.043, 0.74])
    label(x + 0.256, 1.7, z, id, 0.044)
    gauge(x + 0.286, 1.415, z, (id - 2.6) * 0.59)
    box(metal, dark, [x + 0.264, 1.108, z], [0.023, 0.153, 0.438])
    for (let i = -1; i <= 1; i++) {
      const v = z + 0.144 * i
      axle(brass, steel, x + 0.285, 1.108, v, 0.055, 0.025)
      axle(paint, [red, ink, 0x66a37d][i + 1], x + 0.308, 1.108, v, 0.04, 0.035)
      if (i < 0) paint.add(wire, ivory, [x + 0.326, 1.108, v], [0.018, 0.018, 0.018], face)
      if (i > 0) box(paint, ivory, [x + 0.326, 1.108, v], [0.002, 0.035, 0.005])
      if (i === 0) box(paint, steel, [x + 0.329, 1.108, v], [0.012, 0.061, 0.018], id === 2 ? -0.55 : 0.55)
    }
    // Latch, riveted rating plate and isolator lever on the cabinet flank.
    box(metal, dark, [x, 0.927, z + 0.345], [0.247, 0.154, 0.012])
    for (let j = 0; j < 6; j++)
      box(brass, steel, [x - 0.024, 0.886 + j * 0.017, z + 0.353], [j % 3 ? 0.144 : 0.099, 0.005, 0.003])
    for (const s of [-1, 1])
      metal.add(
        nut,
        rust,
        [x + s * 0.102, 0.927, z + 0.354],
        [0.009, 0.009, 0.009],
        new T.Euler(Math.PI / 2, 0, 0),
      )
    rod(metal, dark, [x, 1.336, z + 0.34], [x, 1.336, z + 0.393], 0.079)
    rod(paint, red, [x, 1.336, z + 0.398], [x + 0.115, 1.454, z + 0.398], 0.025)
    for (let i = 0; i < 7; i++) {
      box(rubber, dark, [x + 0.252, 0.37 + i * 0.042, z], [0.005, 0.018, 0.38])
      box(paint, cream, [x + 0.264, 0.386 + i * 0.042, z], [0.029, 0.014, 0.395])
    }
    for (const s of [-1, 1]) {
      box(metal, steel, [x + 0.246, 1 + s * 0.57, z + 0.311], [0.04, 0.103, 0.022])
      rod(metal, iron, [x - 0.172, 0.26, z + s * 0.112], [-14.91, 0.26, z + s * 0.112], 0.032)
    }
    box(metal, dark, [x + 0.28, 0.865, z - 0.218], [0.054, 0.136, 0.027])
    rod(brass, gold, [x - 0.099, 0.422, z + 0.34], [x - 0.099, 0.422, z + 0.406], 0.042)
    w.player.box([x - 0.26, 0, z - 0.39], [x + 0.34, 1.92, z + 0.39])
  }

  function motor(z: number, c: number) {
    const x = -12.795,
      y = 0.875
    paint.add(jacket, c, [x, y, z], [1, 1, 1], axisX)
    // Cast ribs, end bolts, conduit box and foundation feet.
    for (let i = 0; i < 30; i++) {
      const a = around(i, 30)
      box(paint, c, [x, y + 0.364 * Math.cos(a), z + 0.364 * Math.sin(a)], [0.75, 0.062, 0.019], a)
    }
    box(paint, c, [x - 0.106, 1.29, z], [0.352, 0.182, 0.3])
    box(paint, c, [x - 0.106, 1.39, z], [0.38, 0.033, 0.333])
    for (const dx of [-0.251, 0.039])
      for (const dz of [-0.117, 0.117])
        metal.add(nut, steel, [x + dx, 1.414, z + dz], [0.013, 0.018, 0.013])
    rubber.add(cable, seal, [0, 0, z])
    rod(brass, gold, [x - 0.106, 1.29, z - 0.15], [x - 0.106, 1.29, z - 0.226], 0.042)
    for (let j = 0; j < 5; j++)
      box(
        metal,
        j ? steel : rust,
        [x - 0.107, 1.25 + j * 0.018, z + 0.151],
        [j ? 0.192 : 0.123, 0.007, 0.003],
      )
    for (const side of [-1, 1]) {
      box(paint, c, [x, 0.502, z + side * 0.192], [0.678, 0.215, 0.125])
      box(paint, c, [x, 0.412, z + side * 0.25], [0.794, 0.061, 0.298])
      for (const dx of [-0.31, 0.31])
        metal.add(nut, steel, [x + dx, 0.462, z + side * 0.344], [0.035, 0.039, 0.035])
    }
    // Recessed fan behind concentric wire guards on the outboard end.
    axle(rubber, seal, x + 0.6, y, z, 0.323, 0.042)
    for (let i = 0; i < 9; i++) {
      const a = around(i, 9)
      box(
        metal,
        iron,
        [x + 0.625, y + 0.177 * Math.cos(a), z + 0.177 * Math.sin(a)],
        [0.013, 0.22, 0.067],
        a + 0.31,
      )
    }
    for (const r of [0.092, 0.147, 0.203, 0.26, 0.307])
      metal.add(wire, iron, [x + 0.644, y, z], [r, r, r], face)
    for (let i = 0; i < 6; i++) {
      const a = around(i, 6)
      box(paint, c, [x + 0.649, y + 0.188 * Math.cos(a), z + 0.188 * Math.sin(a)], [0.016, 0.283, 0.016], a)
      metal.add(
        nut,
        i % 2 ? rust : steel,
        [x + 0.632, y + 0.331 * Math.cos(a), z + 0.331 * Math.sin(a)],
        [0.017, 0.034, 0.017],
        axisX,
      )
    }
    axle(paint, c, x + 0.66, y, z, 0.084, 0.044)
    axle(brass, gold, x + 0.685, y, z, 0.033, 0.012)
    axle(brass, steel, -13.383, y, z, 0.088, 0.45)
    axle(metal, dark, -13.358, y, z, 0.146, 0.136)
    for (const dx of [-0.064, 0.064]) axle(brass, gold, -13.358 + dx, y, z, 0.15, 0.023)
  }

  function riser(z: number, id: number) {
    const x = -13.838,
      c = id === 3 ? 0xbf7931 : ochre
    rod(paint, c, [x, 1.09, z], [x, 2.996, z], 0.172)
    paint.add(elbow, c, [x - 0.48, 2.995, z])
    rod(paint, c, [x - 0.46, 3.475, z], [-14.47, 3.475, z], 0.172)
    flange([x, 1.51, z], 1, c)
    flange([x, 2.49, z], 1, c)
    // Two faded chevrons show the direction of flow.
    for (const h of [2.702, 2.794])
      for (const side of [-1, 1])
        box(paint, cream, [x + 0.169, h, z + 0.031 * side], [0.009, 0.092, 0.019], -0.82 * side)
    paint.add(valve, teal, [x, 2.014, z])
    axle(paint, teal, x + 0.206, 2.014, z, 0.138, 0.202)
    axle(brass, gold, x + 0.339, 2.014, z, 0.081, 0.122)
    axle(metal, steel, x + 0.467, 2.014, z, 0.029, 0.154)
    const wx = x + 0.551
    paint.add(wheel, red, [wx, 2.014, z], [1, 1, 1], face)
    for (let i = 0; i < 3; i++)
      box(paint, red, [wx, 2.014, z], [0.021, 0.444, 0.027], around(i, 6) + 0.2 * id)
    axle(paint, red, wx, 2.014, z, 0.062, 0.062)
    metal.add(nut, steel, [wx + 0.04, 2.014, z], [0.03, 0.033, 0.03], axisX)
    rod(brass, gold, [x, 1.802, z], [x, 1.802, z - 0.554], 0.022)
    rod(brass, gold, [x, 1.802, z - 0.554], [x + 0.256, 1.802, z - 0.554], 0.022)
    gauge(x + 0.269, 1.802, z - 0.554, [0, -0.44, 0.24, 0.76, -0.21][id])
  }

  const stations = [-7.4, -2.8, 1.8, 6.4]
  stations.forEach((z, i) => {
    const c = [0x3d7770, 0x356767, 0x50776c, 0x3f726f][i]
    box(concrete, 0x8b8879, [-13.376, 0.145, z], [2.602, 0.29, 1.414])
    box(metal, dark, [-13.38, 0.319, z], [2.474, 0.062, 1.204])
    for (const s of [-1, 1]) {
      box(metal, iron, [-13.38, 0.366, z + s * 0.302], [2.365, 0.055, 0.276])
      box(paint, c, [-13.855, 0.513, z + s * 0.286], [0.51, 0.255, 0.122])
    }
    label(-12.068, 0.145, z, i + 1, 0.056)
    paint.add(scroll, c, [-13.841, 0.875, z], [1, 1, 1], axisX)
    axle(paint, c, -13.61, 0.875, z, 0.482, 0.06)
    for (let j = 0; j < 12; j++) {
      const a = around(j, 12)
      metal.add(
        nut,
        j % 3 ? iron : rust,
        [-13.564, 0.875 + 0.436 * Math.cos(a), z + 0.436 * Math.sin(a)],
        [0.025, 0.036, 0.025],
        axisX,
      )
    }
    axle(paint, teal, -14.54, 0.875, z, 0.226, 0.819)
    flange([-14.243, 0.875, z], 0, teal, 0.226)
    axle(metal, iron, -14.905, 0.875, z, 0.305, 0.088)
    rod(paint, teal, [-14.606, 0.875, z], [-14.606, 2.595, z], 0.144)
    flange([-14.606, 1.846, z], 1, teal, 0.144)
    motor(z, c)
    riser(z + 0.355, i + 1)
    starter(z - 1.39, i + 1)
    w.player.box([-14.95, 0, z - 0.707], [-12.052, 1.41, z + 0.707])
    w.player.box([-14.95, 1.4, z - 0.5], [-13.19, 3.52, z + 0.65])
  })

  // A steel service rack carries the two common lines and the signal conduit.
  for (const [x, y, r, c] of [
    [-14.47, 3.475, 0.21, ochre],
    [-14.606, 2.6, 0.144, teal],
  ]) {
    rod(paint, c, [x, y, -10.79], [x, y, 8.32], r)
    for (const z of [-10.68, -5.78, -1.22, 3.38, 8.25]) flange([x, y, z], 2, c, r)
    for (const z of [-9.52, -4.91, -0.31, 4.29, 7.76]) {
      box(metal, iron, [-14.56, y - r - 0.039, z], [0.78, 0.075, 0.128])
      box(metal, iron, [-14.918, y - r - 0.23, z], [0.06, 0.494, 0.179])
      rod(metal, iron, [-14.917, y - r - 0.44, z], [x + 0.134, y - r - 0.052, z], 0.035)
      metal.add(uBolt, steel, [x, y, z], [r, r, r])
      for (const s of [-1, 1]) {
        rod(metal, steel, [x + s * r, y - r - 0.116, z], [x + s * r, y, z], 0.014)
        metal.add(nut, rust, [x + s * r, y - r - 0.092, z], [0.024, 0.031, 0.024])
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const y = 3.791 + i * 0.076
    rod(metal, i % 2 ? iron : steel, [-14.81, y, -10.76], [-14.81, y, 8.41], 0.026)
    for (const z of [-9.1, -4.48, 0.12, 4.72]) {
      rod(metal, iron, [-14.81, y, z + 0.073 * i], [-14.81, 0.05, z + 0.073 * i], 0.022)
      box(metal, dark, [-14.856, y, z + 0.073 * i], [0.165, 0.069, 0.065])
    }
  }
  // Recessed floor drain in front of the plinths.
  box(rubber, ink, [-11.893, 0.006, -1.15], [0.324, 0.012, 19.18])
  for (const x of [-12.04, -11.75]) box(metal, iron, [x, 0.017, -1.15], [0.033, 0.022, 19.18])
  for (let i = 0; i < 266; i++)
    box(metal, i % 12 ? iron : rust, [-11.893, 0.019, -10.68 + i * 0.072], [0.271, 0.019, 0.031])

  function install(batch: Batch, finish: Finish) {
    const mesh = batch.mesh(material(finish))
    mesh.name = 'Pump gallery / ' + finish
    w.scene.add(mesh)
  }
  install(paint, 'paint')
  install(metal, 'metal')
  install(brass, 'brass')
  install(concrete, 'concrete')
  install(rubber, 'rubber')
}
