import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Batch, seeded, type World } from '@nyaughh/lantern'

type Finish = 'metal' | 'paint' | 'concrete' | 'brass' | 'wood' | 'rubber'
type Point = [number, number, number]

/** Station 04. A dry changing room, a wet bench and a charting station. */
export function addLab(w: World, material: (kind: Finish) => T.Material): void {
  const metal = new Batch(),
    paint = new Batch(),
    concrete = new Batch()
  const brass = new Batch(),
    wood = new Batch(),
    rubber = new Batch()
  const random = seeded(704)
  const ink = 0x232c2b,
    coal = 0x151c1d,
    steel = 0xb1afa0,
    dark = 0x555f59,
    rust = 0x985538
  const enamel = 0xd1cdb3,
    linen = 0xe3dcbe,
    jade = 0x557d74,
    spruce = 0x355e59,
    ochre = 0xc59440
  const bronze = 0xb28c4b,
    oak = 0x916844,
    paper = 0xe8e1c9,
    slate = 0x526b75,
    red = 0xa64732
  const block = new T.BoxGeometry(),
    plane = new T.PlaneGeometry()
  const small = new T.CylinderGeometry(1, 1, 1, 8)
  const ring = new T.CylinderGeometry(1, 1, 1, 24)
  const axisX = new T.Euler(0, 0, Math.PI / 2),
    axisZ = new T.Euler(Math.PI / 2, 0, 0)
  function box(
    b: Batch,
    c: number,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    rot?: T.Euler,
  ) {
    b.add(block, c, [x, y, z], [sx, sy, sz], rot)
  }
  function rounded(b: Batch, c: number, p: Point, size: Point, r: number) {
    b.add(new RoundedBoxGeometry(...size, 1, r), c, p)
  }
  function pipe(b: Batch, c: number, p: Point, q: Point, r: number) {
    b.segment(small, c, p, q, r)
  }
  function tube(b: Batch, c: number, r: number, ...path: Point[]) {
    const curve = new T.CatmullRomCurve3(path.map((a) => new T.Vector3(...a)))
    b.add(new T.TubeGeometry(curve, path.length * 3, r, 7), c, [0, 0, 0])
  }
  function cylinder(
    b: Batch,
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    axis?: T.Euler,
  ) {
    b.add(r > 0.044 ? ring : small, c, [x, y, z], [r, h, r], axis)
  }
  function solid(x: number, z: number, sx: number, sz: number, h: number) {
    w.player.box([x - sx / 2, 0, z - sz / 2], [x + sx / 2, h, z + sz / 2])
  }
  function handle(x: number, y: number, z: number, length = 0.135) {
    box(metal, steel, x, y, z - 0.027, length, 0.013, 0.015)
    for (const s of [-1, 1])
      box(metal, dark, x + s * (length / 2 - 0.009), y, z - 0.014, 0.014, 0.016, 0.032)
  }
  function tag(x: number, y: number, z: number, width = 0.104) {
    box(brass, bronze, x, y, z - 0.004, width, 0.043, 0.008)
    box(paint, linen, x, y, z - 0.009, width - 0.012, 0.032, 0.003)
    box(rubber, dark, x, y, z - 0.011, width * (0.32 + 0.45 * random()), 0.005, 0.002)
  }
  // Viewed from the tank, +X is left.
  const turn = Math.PI * 2
  function line(c: number, x: number, y: number, z: number, u: number, t: number, width: number) {
    paint.add(
      plane,
      c,
      [(x + u) / 2, (y + t) / 2, z],
      [Math.hypot(u - x, t - y), width, 1],
      new T.Euler(0, Math.PI, Math.atan2(t - y, x - u)),
    )
  }
  // Compact single-line lettering for the charts and enamel number plates.
  const letters: Record<string, string> = {
    '0': '104051554616050110',
    '1': '022026 0646',
    '2': '0110405152040656',
    '3': '004051424353544605 2343',
    '4': '4046 400454',
    '5': '5000034355554606',
    '6': '40100105164655544303',
    '7': '005026',
    '8': '104051524313020110 134354554616050413',
    '9': '43130201104051544616',
    A: '06203056 1444',
    E: '50000656 0333',
    I: '0040 2026 0646',
    L: '000656',
    N: '06005650',
    M: '0600235056',
    O: '104051554616050110',
    R: '06004051524303 2356',
    S: '50100102134354554606',
    T: '0050 2026',
    W: '0006235650',
    '/': '0650',
  }
  function lettering(text: string, x: number, y: number, z: number, h: number, c = ink) {
    const step = h / 6
    for (let i = 0; i < text.length; i++) {
      for (const path of (letters[text[i]] || '').split(' ')) {
        for (let j = 2; j < path.length; j += 2) {
          const p = x - i * step * 7
          line(
            c,
            p - step * +path[j - 2],
            y - step * +path[j - 1],
            z,
            p - step * +path[j],
            y - step * +path[j + 1],
            h * 0.105,
          )
        }
      }
    }
  }

  function instrumentCase(x: number, y: number, z: number, c: number) {
    rounded(paint, c, [x, y + 0.158, z], [0.625, 0.316, 0.332], 0.023)
    for (const s of [-1, 1]) {
      box(rubber, ink, x + s * 0.205, y + 0.159, z, 0.034, 0.324, 0.341)
      box(brass, bronze, x + s * 0.205, y + 0.208, z - 0.174, 0.056, 0.071, 0.012)
      box(metal, dark, x + s * 0.098, y + 0.33, z, 0.019, 0.046, 0.029)
    }
    cylinder(rubber, coal, x, y + 0.353, z, 0.017, 0.213, axisX)
    tag(x, y + 0.141, z - 0.166, 0.146)
  }

  // Six steel lockers stand on a common recessed plinth.
  const lockers = [0x657f75, 0x557669, 0x677f75, 0x617671, 0x70857d, 0x61786f]
  box(metal, dark, -13.2, 0.075, 17.5, 2.82, 0.15, 0.51)
  box(metal, ink, -13.2, 1.026, 17.502, 2.89, 1.756, 0.584)
  box(paint, 0x6c8075, -13.2, 1.924, 17.498, 2.925, 0.04, 0.63)
  for (let i = 0; i < 6; i++) {
    const x = -14.4 + i * 0.48,
      c = lockers[i]
    box(paint, c, x, 1.025, 17.193, 0.466, 1.73, 0.042)
    for (const side of [-1, 1]) {
      box(paint, c, x + side * 0.218, 1.025, 17.166, 0.019, 1.71, 0.014)
      box(metal, steel, x + 0.218, 1.01 + side * 0.61, 17.159, 0.018, 0.087, 0.017)
      for (let j = 0; j < 6; j++) {
        const y = 1.06 + side * 0.59 + j * 0.029
        box(rubber, dark, x, y, 17.168, 0.283, 0.014, 0.009)
        box(paint, c, x, y + 0.009, 17.159, 0.293, 0.017, 0.015, new T.Euler(-0.47, 0, 0))
      }
    }
    box(brass, bronze, x, 1.519, 17.163, 0.145, 0.079, 0.018)
    box(paint, linen, x, 1.519, 17.152, 0.127, 0.065, 0.006)
    lettering('0' + (6 - i), x + 0.046, 1.541, 17.147, 0.044)
    box(metal, steel, x - 0.153, 1.044, 17.16, 0.064, 0.175, 0.019)
    box(rubber, ink, x - 0.153, 1.061, 17.147, 0.04, 0.106, 0.009)
    cylinder(brass, bronze, x - 0.153, 0.987, 17.14, 0.012, 0.025, axisZ)
    if (i === 1 || i === 4) box(paint, rust, x + 0.17, 0.176, 17.168, 0.06, 0.008, 0.009)
  }
  solid(-13.2, 17.468, 2.93, 0.66, 1.95)
  instrumentCase(-14.1, 1.95, 17.53, 0x64594a)
  // Oak slats and welded tubular bench supports.
  for (let j = 0; j < 4; j++) box(wood, oak, -13.14, 0.44, 15.93 + j * 0.092, 2.6, 0.047, 0.081)
  for (const x of [-14.15, -12.13]) {
    box(metal, dark, x, 0.39, 16.07, 0.06, 0.054, 0.364)
    for (const s of [-1, 1]) {
      pipe(metal, dark, [x, 0.397, 16.07 + s * 0.112], [x, 0.026, 16.07 + s * 0.161], 0.026)
      cylinder(rubber, ink, x, 0.018, 16.07 + s * 0.161, 0.032, 0.036)
    }
  }
  solid(-13.14, 16.07, 2.6, 0.39, 0.465)
  // A cork lifering kept on a wall hook beside the changing bench.
  const center: Point = [-14.856, 1.852, 14.816]
  for (let j = 0; j < 4; j++) {
    const a = (j * Math.PI) / 2 + 0.63
    const arc = new T.TorusGeometry(0.323, 0.083, 10, 13, Math.PI / 2 - 0.31).rotateZ(a)
    const wrap = new T.TorusGeometry(0.323, 0.085, 10, 5, 0.31).rotateZ(a - 0.31)
    paint.add(arc, 0xc4502b, center, [1, 1, 1], new T.Euler(0, Math.PI / 2, 0))
    paint.add(wrap, linen, center, [1, 1, 1], new T.Euler(0, Math.PI / 2, 0))
    const path: Point[] = []
    for (let k = 0; k < 5; k++) {
      const t = a - 0.155 + (k * Math.PI) / 8,
        r = k === 0 || k === 4 ? 0.394 : 0.459
      path.push([center[0], center[1] + r * Math.sin(t), center[2] - r * Math.cos(t)])
    }
    tube(paint, 0xc6bca0, 0.012, ...path)
  }
  box(metal, dark, -14.926, 2.287, 14.816, 0.134, 0.23, 0.066)
  pipe(metal, steel, [-14.874, 2.31, 14.816], [-14.847, 2.19, 14.816], 0.019)

  function stool(x: number, z: number, h: number, back = false) {
    const r = back ? 0.224 : 0.178
    cylinder(wood, oak, x, h - 0.034, z, r, 0.068)
    cylinder(metal, dark, x, h - 0.083, z, r * 0.9, 0.032)
    for (let i = 0; i < 4; i++) {
      const angle = ((i + 0.5) * Math.PI) / 2
      const u = Math.cos(angle),
        v = Math.sin(angle)
      pipe(
        metal,
        dark,
        [x + 0.14 * u, h - 0.078, z + 0.14 * v],
        [x + 0.239 * u, 0.01, z + 0.239 * v],
        0.016,
      )
    }
    metal.add(new T.TorusGeometry(0.205, 0.011, 6, 18), steel, [x, 0.188, z], [1, 1, 1], axisZ)
    if (back) {
      for (const s of [-1, 1])
        pipe(metal, dark, [x + s * 0.15, h - 0.08, z - 0.1], [x + s * 0.15, h + 0.423, z - 0.245], 0.015)
      rounded(wood, oak, [x, h + 0.366, z - 0.216], [0.46, 0.16, 0.036], 0.016)
    }
    solid(x, z, 0.45, 0.47, h + (back ? 0.444 : 0))
  }
  function desk(x: number, z: number, width: number) {
    box(wood, oak, x, 0.765, z, width, 0.054, 0.852)
    box(paint, spruce, x, 0.682, z, width - 0.1, 0.114, 0.745)
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        const dx = x + s * (width / 2 - 0.089)
        box(metal, dark, dx, 0.33, z + t * 0.336, 0.049, 0.66, 0.053)
        box(rubber, ink, dx, 0.028, z + t * 0.336, 0.058, 0.056, 0.061)
      }
    const offset = x + width / 2 - 0.354
    box(metal, dark, offset, 0.425, z, 0.483, 0.595, 0.683)
    for (let i = 0; i < 3; i++) {
      const y = 0.233 + i * 0.193
      box(paint, jade, offset, y, z - 0.356, 0.47, 0.181, 0.043)
      handle(offset, y + 0.044, z - 0.378)
    }
    solid(x, z, width, 0.851, 0.793)
  }
  function logBook(x: number, y: number, z: number, c: number, rot: number) {
    const tilt = new T.Euler(0, rot, 0)
    box(paint, linen, x, y + 0.026, z, 0.231, 0.042, 0.305, tilt)
    for (const dy of [0.003, 0.049]) box(paint, c, x, y + dy, z, 0.244, 0.006, 0.32, tilt)
    box(paint, c, x + 0.117 * Math.cos(rot), y + 0.026, z - 0.117 * Math.sin(rot), 0.013, 0.048, 0.32, tilt)
    box(paint, paper, x, y + 0.053, z, 0.128, 0.002, 0.08, tilt)
    for (let i = 0; i < 3; i++) {
      const dx = 0.023 - i * 0.019
      box(
        rubber,
        slate,
        x + Math.sin(rot) * dx,
        y + 0.0545,
        z + Math.cos(rot) * dx,
        0.107 - i * 0.013,
        0.001,
        0.004,
        tilt,
      )
    }
  }
  function mug(x: number, y: number, z: number) {
    cylinder(paint, enamel, x, y + 0.056, z, 0.049, 0.112)
    cylinder(rubber, 0x37271c, x, y + 0.113, z, 0.042, 0.003)
    metal.add(new T.TorusGeometry(0.046, 0.0045, 5, 14), spruce, [x, y + 0.112, z], [1, 1, 1], axisZ)
    paint.add(new T.TorusGeometry(0.031, 0.007, 5, 14), enamel, [x - 0.05, y + 0.06, z])
  }
  function lamp(x: number, z: number) {
    cylinder(paint, spruce, x, 0.816, z, 0.109, 0.048)
    cylinder(brass, bronze, x, 0.846, z, 0.038, 0.044)
    const hinge: Point = [x + 0.101, 1.074, z + 0.012]
    const shade: Point = [x - 0.195, 1.331, z - 0.192]
    for (const s of [-1, 1]) {
      const joint: Point = [hinge[0] + s * 0.018, hinge[1], hinge[2]]
      pipe(metal, dark, [x + s * 0.018, 0.852, z], joint, 0.011)
      pipe(metal, dark, joint, [shade[0] + s * 0.019, shade[1], shade[2]], 0.011)
    }
    cylinder(brass, bronze, ...hinge, 0.026, 0.065, axisX)
    cylinder(brass, bronze, ...shade, 0.026, 0.064, axisX)
    const tilt = new T.Euler(0.29, 0, -0.32)
    paint.add(
      new T.CylinderGeometry(0.047, 0.117, 0.134, 24),
      spruce,
      [shade[0] - 0.021, shade[1] - 0.074, shade[2] - 0.018],
      [1, 1, 1],
      tilt,
    )
    cylinder(paint, linen, shade[0] - 0.042, shade[1] - 0.137, shade[2] - 0.039, 0.107, 0.006, tilt)
    tube(
      rubber,
      ink,
      0.004,
      [x, 0.814, z + 0.094],
      [x + 0.078, 0.797, z + 0.165],
      [x + 0.176, 0.79, 17.785],
      [x + 0.15, 0.29, 17.811],
    )
  }
  desk(-9.57, 17.34, 2.42)
  stool(-9.74, 16.406, 0.456, true)
  logBook(-9.87, 0.792, 17.146, 0x834c38, 0.146)
  logBook(-9.44, 0.792, 17.28, spruce, -0.23)
  mug(-10.3, 0.792, 17.39)
  lamp(-10.458, 17.579)
  instrumentCase(-8.83, 0.793, 17.43, 0x666d60)
  // Shift log with pinned tide traces, clipped to a corkboard.
  box(wood, oak, -9.626, 1.812, 17.808, 2.39, 1.22, 0.068)
  box(paint, 0x977451, -9.626, 1.812, 17.766, 2.31, 1.14, 0.021)
  for (let i = 0; i < 5; i++) {
    const x = -10.48 + i * 0.424,
      y = 1.978 + random() * 0.15
    box(paint, i === 2 ? 0xe1ce98 : paper, x, y - 0.186, 17.749, 0.33, 0.453, 0.008)
    cylinder(paint, red, x, y + 0.013, 17.739, 0.011, 0.014, axisZ)
    lettering('0' + (7 - i) + ' / 76', x + 0.119, y - 0.03, 17.741, 0.026)
    for (let j = 0; j < 6; j++)
      box(paint, slate, x + 0.026, y - 0.097 - j * 0.024, 17.744, 0.123 + 0.112 * random(), 0.004, 0.003)
    const tide = (k: number) => y - 0.315 + 0.046 * Math.sin(k * 0.273 + i) + 0.012 * Math.cos(0.632 * k)
    for (let j = 1; j <= 40; j++)
      line(red, x - 0.137 + j * 0.0065, tide(j - 1), 17.739, x - 0.13 + j * 0.0065, tide(j), 0.003)
    if (i === 0 || i === 3) tag(x, 1.481, 17.749, 0.22)
  }

  // Zinc work surfaces on an enamel cabinet run. Alternate drawers and doors.
  function cupboards(x: number, count: number, c: number) {
    const width = count * 0.559
    box(rubber, ink, x, 0.072, 17.47, width - 0.08, 0.144, 0.605)
    box(metal, dark, x, 0.499, 17.445, width, 0.721, 0.74)
    for (let i = 0; i < count; i++) {
      const px = x + (i - (count - 1) / 2) * 0.559
      const n = i % 4 === 0 ? 3 : 1
      for (let j = 0; j < n; j++) {
        const h = 0.695 / n,
          y = 0.15 + (j + 0.5) * h
        box(paint, c, px, y, 17.06, 0.544, h - 0.01, 0.043)
        handle(px + (n === 1 ? (i % 2 ? 0.148 : -0.148) : 0), y + h / 2 - 0.071, 17.038)
        if (n === 3) tag(px, y - 0.034, 17.038)
      }
    }
    box(metal, steel, x, 0.886, 17.415, width + 0.054, 0.055, 0.821)
    box(rubber, ink, x, 0.892, 17.001, width + 0.056, 0.047, 0.016)
    box(metal, steel, x, 1.022, 17.798, width + 0.054, 0.225, 0.048)
    solid(x, 17.394, width + 0.057, 0.85, 0.914)
  }
  cupboards(-5.37, 7, 0x69877a)
  cupboards(3.13, 6, 0x8e9486)
  // Raised lips, cross-handled taps and swan neck.
  box(metal, dark, -6.36, 0.931, 17.391, 0.819, 0.038, 0.521)
  box(rubber, ink, -6.36, 0.952, 17.391, 0.759, 0.006, 0.46)
  for (const s of [-1, 1]) {
    box(metal, steel, -6.36 + s * 0.397, 0.959, 17.391, 0.028, 0.025, 0.539)
    box(metal, steel, -6.36, 0.959, 17.391 + s * 0.256, 0.77, 0.025, 0.026)
    const x = -6.36 + s * 0.184
    cylinder(metal, steel, x, 1.011, 17.708, 0.026, 0.18)
    cylinder(brass, bronze, x, 1.103, 17.708, 0.011, 0.107, axisX)
    cylinder(paint, s > 0 ? slate : red, x, 1.117, 17.708, 0.015, 0.012)
  }
  tube(
    metal,
    steel,
    0.018,
    [-6.36, 0.914, 17.708],
    [-6.36, 1.274, 17.708],
    [-6.36, 1.347, 17.642],
    [-6.36, 1.343, 17.531],
    [-6.36, 1.293, 17.485],
    [-6.36, 1.205, 17.485],
  )
  cylinder(metal, dark, -6.36, 1.21, 17.485, 0.023, 0.039)
  // A ceramic drying rack and a handful of inverted flasks.
  box(paint, 0xb5b8aa, -6.356, 1.99, 17.783, 1.072, 0.774, 0.095)
  box(metal, steel, -6.356, 1.597, 17.685, 1.112, 0.06, 0.278)
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 3; j++) {
      const x = -6.768 + i * 0.164,
        y = 1.712 + j * 0.209
      pipe(metal, dark, [x, y, 17.753], [x, y + 0.092, 17.536], 0.011)
      if (i + j === 3 || (i === 0 && j === 2)) {
        const tilt = new T.Euler(-1.16, 0, 0)
        paint.add(
          new T.CylinderGeometry(0.053, 0.021, 0.14, 12),
          0x829f90,
          [x, y + 0.068, 17.594],
          [1, 1, 1],
          tilt,
        )
        cylinder(paint, 0x8aab9f, x, y + 0.103, 17.516, 0.053, 0.04, tilt)
      }
    }

  // Amber reagent bottles with sloping shoulders, paper bands and screw caps.
  const bottleBody = new T.LatheGeometry(
    [
      [0.046, 0],
      [0.053, 0.009],
      [0.053, 0.149],
      [0.05, 0.162],
      [0.024, 0.182],
      [0.024, 0.21],
    ].map(([x, y]) => new T.Vector2(x, y)),
    12,
  )
  function bottle(x: number, y: number, z: number, size: number, c: number) {
    paint.add(bottleBody, c, [x, y, z], [size, size, size])
    cylinder(rubber, ink, x, y + 0.215 * size, z, 0.029 * size, 0.036 * size)
    box(paint, linen, x, y + 0.09 * size, z - 0.052 * size, 0.068 * size, 0.078 * size, 0.005)
    box(
      paint,
      random() < 0.4 ? red : dark,
      x,
      y + 0.11 * size,
      z - 0.055 * size,
      0.058 * size,
      0.009 * size,
      0.003,
    )
    box(paint, dark, x, y + 0.083 * size, z - 0.055 * size, 0.047 * size, 0.005 * size, 0.003)
  }
  for (const x of [-5.42, -4.68, -3.888]) {
    box(metal, dark, x, 1.908, 17.789, 0.04, 1.361, 0.05)
    for (const y of [1.399, 1.863, 2.327]) {
      box(metal, dark, x, y - 0.052, 17.61, 0.032, 0.049, 0.356)
      pipe(metal, dark, [x, y - 0.225, 17.77], [x, y - 0.062, 17.491], 0.016)
    }
  }
  for (let level = 0; level < 3; level++) {
    const y = 1.399 + level * 0.464
    box(paint, enamel, -4.662, y, 17.596, 1.944, 0.056, 0.333)
    for (let i = 0; i < 11; i++) {
      if ((i < 3 && level === 2) || random() < 0.13) continue
      bottle(
        -5.49 + i * 0.166,
        y + 0.028,
        17.549 + 0.046 * random(),
        0.79 + 0.55 * random(),
        random() > 0.3 ? 0x764221 : 0x45685c,
      )
    }
  }
  for (let i = 0; i < 4; i++)
    bottle(-5.425 + i * 0.152, 0.914, 17.28 + 0.08 * random(), 0.95 + random() * 0.42, 0x734323)
  box(paint, enamel, -4.235, 0.966, 17.403, 0.582, 0.104, 0.36)
  box(metal, dark, -4.235, 1.02, 17.403, 0.54, 0.008, 0.322)
  // Flat-file drawers store uncurling survey sheets under the wall chart.
  box(metal, dark, -2.399, 0.605, 17.397, 1.514, 1.21, 0.843)
  for (let i = 0; i < 9; i++) {
    const y = 0.124 + i * 0.124
    box(paint, 0x78847c, -2.399, y, 16.96, 1.49, 0.11, 0.04)
    tag(-2.399, y, 16.939, 0.168)
    for (const s of [-1, 1]) handle(-2.399 + 0.44 * s, y, 16.939, 0.171)
  }
  for (let i = 0; i < 4; i++) {
    const z = 17.113 + i * 0.134,
      x = -2.457 + 0.039 * i
    cylinder(paint, i % 2 ? linen : 0xb9a985, x, 1.26, z, 0.05, 1.048, axisX)
    for (const s of [-1, 1]) {
      cylinder(rubber, 0x6e604c, x + s * 0.524, 1.26, z, 0.037, 0.003, axisX)
      cylinder(paint, 0x876d48, x + s * 0.287, 1.26, z, 0.051, 0.018, axisX)
    }
  }
  solid(-2.399, 17.356, 1.524, 0.931, 1.31)
  desk(-0.194, 17.346, 2.557)
  stool(-0.11, 16.424, 0.456, true)
  logBook(0.616, 0.793, 17.295, slate, -0.11)
  logBook(0.613, 0.847, 17.281, 0x9a5736, 0.05)
  lamp(0.869, 17.578)
  mug(-0.946, 0.792, 17.495)
  box(paint, paper, -0.233, 0.797, 17.312, 0.52, 0.01, 0.352, new T.Euler(0, 0.09, 0))
  pipe(paint, ochre, [-0.381, 0.809, 17.195], [-0.22, 0.809, 17.244], 0.005)

  // Bathymetric survey. The contours share a headland profile, with more
  // smoothing and wider intervals as the survey extends into deeper water.
  const chartX = -0.195,
    chartY = 1.945
  box(wood, oak, chartX, chartY, 17.808, 2.505, 1.592, 0.075)
  box(paint, paper, chartX, chartY, 17.763, 2.431, 1.525, 0.018)
  box(paint, 0xa8c5c1, chartX, chartY - 0.04, 17.749, 2.259, 1.237, 0.008)
  function coast(t: number, k: number) {
    const h = t * 7
    return (
      chartX +
      0.614 -
      k * 0.182 +
      (0.294 * Math.sin(h) +
        0.095 * Math.sin(h * 2.4) +
        0.053 * Math.cos(h * 5.1) +
        0.013 * Math.sin(h * 14.7)) /
        (1 + k * 0.28)
    )
  }
  const edge = Array.from({ length: 95 }, (_, i) => -0.612 + (1.224 * i) / 94)
  const points = edge.map((t) => new T.Vector2(-coast(t, 0), t))
  const bound = -chartX - 1.127
  points.push(new T.Vector2(bound, 0.612), new T.Vector2(bound, -0.612))
  paint.add(
    new T.ShapeGeometry(new T.Shape(points)),
    0xd5c6a0,
    [0, chartY - 0.04, 17.742],
    [1, 1, 1],
    new T.Euler(0, Math.PI, 0),
  )
  for (let k = 0; k <= 8; k++) {
    for (let i = 1; i < edge.length; i++) {
      const a = edge[i - 1],
        b = edge[i]
      line(
        k ? 0x668f90 : 0x4d665c,
        coast(a, k),
        chartY - 0.04 + a,
        17.739,
        coast(b, k),
        chartY - 0.04 + b,
        k ? 0.004 : 0.009,
      )
    }
  }
  for (let i = 0; i < 13; i++)
    box(paint, 0x849c96, chartX - 1.109 + i * 0.185, chartY - 0.04, 17.737, 0.002, 1.225, 0.002)
  for (let i = 0; i < 7; i++)
    box(paint, 0x849c96, chartX, chartY - 0.607 + i * 0.189, 17.733, 2.24, 0.002, 0.002)
  for (let i = 0; i < 6; i++) {
    const x = chartX + 0.182 - i * 0.202,
      y = chartY - 0.323 + i * 0.123
    line(red, x - 0.019, y, 17.728, x + 0.019, y, 0.009)
    line(red, x, y - 0.019, 17.727, x, y + 0.019, 0.009)
    lettering('0' + (i + 1), x + 0.028, y - 0.027, 17.725, 0.026)
    if (i < 5)
      for (let k = 1; k < 5; k++)
        line(red, x - k * 0.04, y + k * 0.0246, 17.727, x - k * 0.04 - 0.018, y + k * 0.0246 + 0.011, 0.004)
  }
  const north = chartX + 0.916,
    compass = chartY - 0.405
  lettering('N', north + 0.02, compass + 0.185, 17.724, 0.051)
  for (let i = 0; i < 32; i++) {
    const a = (i * turn) / 32,
      b = ((i + 1) * turn) / 32
    line(
      slate,
      north + 0.111 * Math.sin(a),
      compass + 0.111 * Math.cos(a),
      17.722,
      north + 0.111 * Math.sin(b),
      compass + 0.111 * Math.cos(b),
      0.004,
    )
    if (i % 4 === 0) {
      line(
        ink,
        north + 0.114 * Math.sin(a),
        compass + 0.114 * Math.cos(a),
        17.72,
        north,
        compass,
        i % 8 ? 0.005 : 0.01,
      )
    }
  }
  for (let j = 0; j < 8; j++)
    box(paint, j % 2 ? ink : linen, chartX + 0.575 - j * 0.052, chartY - 0.572, 17.723, 0.052, 0.023, 0.003)
  lettering('500 M', chartX + 0.454, chartY - 0.511, 17.726, 0.029)
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      cylinder(brass, bronze, chartX + s * 1.181, chartY + t * 0.724, 17.753, 0.013, 0.014, axisZ)
  lettering('LOW WATER  /  STATION 04', chartX + 1.118, chartY + 0.705, 17.746, 0.065)
  lettering('1976', chartX - 0.867, chartY + 0.705, 17.746, 0.065)

  // Tide recorder with a paper roll, two analog channels and a case handle.
  function gauge(x: number, y: number, z: number, r: number, theta: number) {
    cylinder(rubber, ink, x, y, z, r, 0.048, axisZ)
    cylinder(brass, bronze, x, y, z - 0.023, r * 0.913, 0.014, axisZ)
    cylinder(paint, linen, x, y, z - 0.034, r * 0.853, 0.011, axisZ)
    for (let i = 0; i < 21; i++) {
      const a = -2.14 + i * 0.214,
        u = Math.sin(a),
        v = Math.cos(a)
      const t = i % 5 === 0 ? 0.561 : 0.673
      line(
        i > 17 ? red : dark,
        x + u * r * t,
        y + v * r * t,
        z - 0.041,
        x + u * r * 0.777,
        y + v * r * 0.777,
        r * 0.027,
      )
    }
    line(ink, x, y, z - 0.044, x + Math.sin(theta) * r * 0.68, y + Math.cos(theta) * r * 0.68, r * 0.049)
    cylinder(rubber, ink, x, y, z - 0.045, r * 0.082, 0.012, axisZ)
  }
  rounded(paint, 0x576c69, [2.38, 1.277, 17.468], [1.134, 0.724, 0.565], 0.032)
  box(metal, steel, 2.38, 1.277, 17.175, 1.074, 0.66, 0.021)
  box(rubber, ink, 2.59, 1.284, 17.156, 0.576, 0.54, 0.029)
  box(paint, paper, 2.59, 1.284, 17.13, 0.495, 0.444, 0.026)
  for (const y of [1.065, 1.5]) cylinder(metal, dark, 2.59, y, 17.11, 0.026, 0.536, axisX)
  for (let i = 0; i < 11; i++) box(paint, 0xb0ada0, 2.368 + i * 0.044, 1.282, 17.115, 0.002, 0.374, 0.002)
  for (let i = 0; i < 9; i++) box(paint, 0xb0ada0, 2.591, 1.116 + i * 0.042, 17.111, 0.484, 0.002, 0.002)
  const wave = (i: number) =>
    2.59 + 0.129 * Math.cos(i * 0.24) + 0.053 * Math.sin(i * 0.56) + 0.016 * Math.cos(i * 2.9)
  for (let i = 1; i <= 70; i++)
    line(red, wave(i - 1), 1.101 + (i - 1) * 0.0052, 17.108, wave(i), 1.101 + i * 0.0052, 0.004)
  gauge(2.087, 1.411, 17.143, 0.133, -0.742)
  gauge(2.087, 1.14, 17.143, 0.109, 0.239)
  solid(2.38, 17.421, 1.14, 0.71, 1.639)
  // Compact field receiver, bakelite tuning knobs and a slack patch cord.
  rounded(paint, enamel, [3.656, 1.099, 17.492], [0.619, 0.372, 0.478], 0.019)
  box(rubber, dark, 3.66, 1.153, 17.242, 0.561, 0.151, 0.032)
  box(paint, 0xc8b98e, 3.66, 1.156, 17.222, 0.519, 0.113, 0.015)
  for (let i = 0; i < 36; i++)
    box(rubber, ink, 3.422 + i * 0.0136, 1.148, 17.212, 0.003, i % 5 ? 0.031 : 0.069, 0.003)
  box(paint, red, 3.767, 1.153, 17.208, 0.005, 0.108, 0.003)
  for (let i = 0; i < 5; i++)
    cylinder(rubber, ink, 3.441 + i * 0.104, 1.01, 17.222, i === 0 ? 0.05 : 0.027, 0.067, axisZ)
  tube(
    rubber,
    ink,
    0.007,
    [3.899, 0.987, 17.247],
    [3.968, 0.976, 17.139],
    [4.231, 0.928, 17.133],
    [4.361, 0.932, 17.386],
    [4.162, 0.929, 17.647],
    [3.95, 1.027, 17.656],
  )
  solid(3.662, 17.486, 0.63, 0.576, 1.29)
  // The exposed instrument bus climbs the wall to the incoming service line.
  for (const side of [-1, 1]) {
    const x = 3.492 + side * 0.05,
      y = 2.964 - side * 0.042
    pipe(metal, dark, [x, 0.956, 17.756], [x, y - 0.06, 17.756], 0.022)
    tube(metal, dark, 0.022, [x, y - 0.06, 17.756], [x + 0.018, y - 0.018, 17.756], [x + 0.06, y, 17.756])
    pipe(metal, dark, [x + 0.06, y, 17.756], [7.83, y, 17.756], 0.021)
    for (const px of [4.606, 6.324, 7.331]) {
      cylinder(metal, steel, px, y, 17.756, 0.026, 0.032, axisX)
      box(metal, dark, px, y, 17.804, 0.033, 0.046, 0.092)
    }
  }
  for (const h of [1.49, 2.546]) {
    box(metal, dark, 3.49, h, 17.799, 0.239, 0.059, 0.068)
    box(metal, steel, 3.49, h, 17.724, 0.185, 0.036, 0.019)
  }
  box(metal, ink, 3.486, 2.008, 17.687, 0.671, 0.803, 0.195)
  box(paint, 0x6d8176, 3.486, 2.008, 17.57, 0.641, 0.776, 0.051)
  tag(3.486, 2.299, 17.544, 0.246)
  for (const s of [-1, 1]) {
    const x = 3.486 + s * 0.148
    gauge(x, 2.091, 17.524, 0.116, 0.54 * s)
    cylinder(rubber, ink, x, 1.827, 17.528, 0.063, 0.047, axisZ)
    box(paint, s > 0 ? red : ochre, x, 1.827, 17.49, 0.027, 0.093, 0.038, new T.Euler(0, 0, s * 0.46))
  }

  // Box files, bound field notes and card cartons with lift-off lids.
  const archive = 6.269
  for (const x of [archive - 1.079, archive, archive + 1.079]) {
    for (const z of [17.295, 17.776]) box(metal, spruce, x, 1.2, z, 0.047, 2.4, 0.047)
  }
  const spines = [0x425351, 0x99513c, 0xb99a63, 0x435466, 0x7f7d61, 0x717b75]
  for (let i = 0; i < 5; i++) {
    const y = 0.16 + i * 0.536
    box(wood, oak, archive, y, 17.527, 2.236, 0.052, 0.548)
    for (const s of [-1, 1]) {
      const x = archive + s * 0.54
      if ((i + s) % 2 || i === 4) {
        for (let j = 0; j < 2; j++) {
          if (i === 4 && j === 0) continue
          const u = x - 0.225 + j * 0.458
          box(paint, j ? 0xb89f74 : 0xbca984, u, y + 0.178, 17.523, 0.404, 0.304, 0.402)
          box(paint, 0xceb789, u, y + 0.329, 17.523, 0.423, 0.05, 0.422)
          tag(u, y + 0.204, 17.32, 0.188)
          box(rubber, dark, u, y + 0.119, 17.315, 0.101, 0.024, 0.011)
        }
      } else {
        for (let j = 0; j < 11; j++) {
          const u = x - 0.423 + j * 0.083,
            h = 0.29 + random() * 0.118,
            z = 17.472 + random() * 0.035
          const c = spines[Math.floor(random() * spines.length)]
          box(paint, c, u, y + 0.026 + h / 2, z, 0.075, h, 0.313)
          box(paint, linen, u, y + 0.026 + h * 0.63, z - 0.159, 0.048, h * 0.506, 0.006)
          cylinder(rubber, ink, u, y + 0.096, z - 0.164, 0.014, 0.008, axisZ)
        }
      }
    }
  }
  solid(archive, 17.533, 2.245, 0.565, 2.673)

  // Freestanding sample bench. The clear aisle behind it leads to the chart.
  const bx = -2.429,
    bz = 14.811
  box(paint, 0x50625d, bx, 0.918, bz, 2.548, 0.071, 0.993)
  box(metal, steel, bx, 0.874, bz, 2.57, 0.021, 1.01)
  box(wood, oak, bx, 0.231, bz, 2.452, 0.044, 0.856)
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      box(metal, dark, bx + s * 1.164, 0.432, bz + t * 0.391, 0.058, 0.864, 0.058)
      box(rubber, ink, bx + s * 1.164, 0.03, bz + t * 0.391, 0.076, 0.06, 0.076)
    }
  solid(bx, bz, 2.584, 1.018, 0.954)
  instrumentCase(-3.112, 0.255, 14.721, 0x805d3d)
  stool(-4.17, 14.917, 0.667)
  // Optical bench microscope with separate objective turret and eyepieces.
  const mx = -2.072
  rounded(paint, enamel, [mx, 0.989, 14.755], [0.273, 0.071, 0.381], 0.031)
  box(rubber, coal, mx, 0.958, 14.759, 0.237, 0.012, 0.343)
  cylinder(metal, steel, mx, 1.026, 14.705, 0.059, 0.012)
  cylinder(metal, steel, mx, 1.203, 14.875, 0.031, 0.421)
  cylinder(paint, linen, mx, 1.237, 14.875, 0.055, 0.22)
  rounded(paint, enamel, [mx, 1.404, 14.799], [0.115, 0.096, 0.243], 0.028)
  paint.add(new T.CylinderGeometry(0.071, 0.089, 0.123, 24), linen, [mx, 1.404, 14.706])
  cylinder(metal, steel, mx, 1.459, 14.706, 0.073, 0.012)
  cylinder(rubber, dark, mx, 1.357, 14.706, 0.088, 0.008)
  box(brass, bronze, mx, 1.415, 14.625, 0.085, 0.029, 0.005)
  lettering('04', mx + 0.02, 1.424, 14.621, 0.018)
  cylinder(rubber, ink, mx, 1.329, 14.706, 0.073, 0.033)
  for (const s of [-1, 1]) {
    cylinder(rubber, ink, mx + s * 0.084, 1.177, 14.875, 0.05, 0.065, axisX)
    cylinder(metal, steel, mx + s * 0.12, 1.177, 14.875, 0.046, 0.008, axisX)
    cylinder(rubber, dark, mx + s * 0.132, 1.177, 14.875, 0.027, 0.026, axisX)
    const x = mx + s * 0.033
    pipe(metal, dark, [x, 1.439, 14.722], [x, 1.523, 14.611], 0.022)
    pipe(metal, steel, [x, 1.495, 14.648], [x, 1.507, 14.632], 0.023)
    pipe(rubber, ink, [x, 1.523, 14.611], [x, 1.553, 14.571], 0.026)
    pipe(metal, steel, [x, 1.553, 14.571], [x, 1.557, 14.566], 0.021)
    pipe(rubber, coal, [x, 1.557, 14.566], [x, 1.559, 14.563], 0.018)
    box(metal, steel, mx + s * 0.036, 1.199, 14.755, 0.01, 0.005, 0.116)
    cylinder(brass, bronze, mx + s * 0.036, 1.202, 14.8, 0.008, 0.006)
  }
  for (let i = 0; i < 3; i++) {
    const a = (turn * i) / 3,
      x = mx + 0.044 * Math.sin(a),
      z = 14.706 + 0.044 * Math.cos(a)
    cylinder(brass, bronze, x, 1.268, z, 0.017, 0.099)
    cylinder(metal, steel, x, 1.292, z, 0.02, 0.024)
    cylinder(paint, [red, ochre, slate][i], x, 1.252, z, 0.018, 0.005)
    cylinder(metal, dark, x, 1.226, z, 0.018, 0.018)
  }
  box(rubber, ink, mx, 1.176, 14.758, 0.215, 0.029, 0.216)
  box(metal, steel, mx, 1.193, 14.708, 0.108, 0.004, 0.038)
  cylinder(paint, 0x944f3e, mx, 1.196, 14.708, 0.009, 0.002)
  cylinder(metal, dark, mx, 1.088, 14.704, 0.053, 0.132)
  cylinder(paint, linen, mx, 1.155, 14.704, 0.044, 0.006)
  cylinder(metal, steel, mx, 1.137, 14.704, 0.058, 0.009)
  cylinder(metal, steel, mx, 1.05, 14.704, 0.055, 0.009)
  // A partially opened slide case and a folded note sheet.
  box(wood, oak, -1.612, 0.989, 14.638, 0.203, 0.071, 0.237)
  box(rubber, ink, -1.612, 1.025, 14.638, 0.179, 0.007, 0.219)
  for (let i = 0; i < 15; i++) {
    const z = 14.545 + 0.013 * i
    if (i === 3 || i === 9 || i === 11) continue
    box(metal, steel, -1.612, 1.044, z, 0.147, 0.034, 0.006)
    box(paint, paper, -1.563, 1.062, z, 0.038, 0.003, 0.007)
  }
  box(wood, oak, -1.612, 1.124, 14.769, 0.199, 0.223, 0.017, new T.Euler(0.167, 0, 0))
  box(brass, bronze, -1.612, 1.013, 14.513, 0.039, 0.027, 0.012)
  box(paint, linen, -2.686, 0.958, 15.072, 0.381, 0.006, 0.212, new T.Euler(0, -0.03, 0))
  for (let i = 0; i < 7; i++)
    box(paint, slate, -2.66, 0.962, 15.145 - i * 0.021, 0.182 + random() * 0.115, 0.002, 0.003)
  pipe(paint, ochre, [-2.761, 0.969, 15.018], [-2.571, 0.969, 15.092], 0.005)
  solid(mx, 14.752, 0.296, 0.391, 1.561)
  logBook(-2.587, 0.955, 14.663, red, 0.154)
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 4; j++)
      bottle(-3.476 + 0.15 * j, 0.956, 14.662 + 0.19 * i, 1.02 + random() * 0.17, i ? 0x664128 : 0x4d6461)
  box(wood, oak, -3.243, 0.993, 14.902, 0.669, 0.076, 0.027)
  for (const s of [-1, 1]) box(wood, oak, -3.245 + s * 0.329, 0.993, 14.726, 0.026, 0.076, 0.372)
  // Brass-rimmed station clock facing into the lab from the tank wall.
  cylinder(metal, ink, 1.76, 2.415, 12.227, 0.279, 0.122, axisZ)
  cylinder(brass, bronze, 1.76, 2.415, 12.296, 0.264, 0.024, axisZ)
  cylinder(paint, linen, 1.76, 2.415, 12.311, 0.234, 0.009, axisZ)
  for (let i = 0; i < 60; i++) {
    const a = (i * turn) / 60,
      r = i % 5 ? 0.209 : 0.197
    box(
      rubber,
      dark,
      1.76 + r * Math.sin(a),
      2.415 + r * Math.cos(a),
      12.317,
      i % 5 ? 0.005 : 0.014,
      i % 5 ? 0.022 : 0.044,
      0.004,
      new T.Euler(0, 0, -a),
    )
  }
  pipe(rubber, ink, [1.76, 2.415, 12.323], [1.677, 2.49, 12.323], 0.01)
  pipe(rubber, ink, [1.76, 2.415, 12.336], [1.913, 2.502, 12.336], 0.007)
  cylinder(paint, red, 1.76, 2.415, 12.346, 0.019, 0.011, axisZ)
  box(concrete, 0xb2a78c, -6.36, 1.248, 17.81, 1.826, 0.648, 0.034)
  const finishes: Record<Finish, Batch> = { metal, paint, brass, wood, rubber, concrete }
  for (const [kind, batch] of Object.entries(finishes)) {
    const mesh = batch.mesh(material(kind as Finish))
    mesh.name = 'Station laboratory / ' + kind
    w.scene.add(mesh)
  }
}
