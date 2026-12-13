import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Batch, seeded, type World } from '@nyaughh/lantern'
import { crag, weatherRock } from './headland.js'

type Finish = 'metal' | 'paint' | 'concrete' | 'brass' | 'wood' | 'rubber' | 'rock'
type Point = [number, number, number]

// The deck sits close enough to the water that the visitor can see individual
// fractures. Weld the subdivided edges before wearing down the hard corners.
// Only these eight prototype shapes need to be processed at load time.
function worn(source: T.BufferGeometry, divisions: number) {
  const p = source.getAttribute('position')
  const vertices: T.Vector3[] = [],
    faces: number[] = []
  const indices = new Map<string, number>()
  const neighbors: Set<number>[] = []
  const point = (v: T.Vector3) => {
    const key = [v.x, v.y, v.z].map((x) => Math.round(x * 10000)).join(',')
    if (indices.has(key)) return indices.get(key)!
    const i = vertices.length
    vertices.push(v)
    indices.set(key, i)
    neighbors.push(new Set())
    return i
  }
  function triangle(a: number, b: number, c: number) {
    faces.push(a, b, c)
    neighbors[a].add(b).add(c)
    neighbors[b].add(c).add(a)
    neighbors[c].add(a).add(b)
  }
  for (let i = 0; i < p.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((d) => new T.Vector3().fromBufferAttribute(p, i + d))
    const lattice: number[][] = []
    for (let j = 0; j <= divisions; j++) {
      const row: number[] = []
      lattice.push(row)
      for (let k = 0; k <= divisions - j; k++) {
        const pos = a
          .clone()
          .multiplyScalar(1 - (j + k) / divisions)
          .addScaledVector(b, j / divisions)
          .addScaledVector(c, k / divisions)
        const v = point(pos)
        row.push(v)
        if (j > 0) {
          const prev = lattice[j - 1]
          triangle(prev[k], v, prev[k + 1])
          if (k > 0) triangle(prev[k], row[k - 1], v)
        }
      }
    }
  }
  const data: number[] = []
  vertices.forEach((v, i) => {
    const mean = new T.Vector3()
    const adjacent = neighbors[i]
    adjacent.forEach((j) => mean.add(vertices[j]))
    mean.divideScalar(adjacent.size)
    const u = v.clone().lerp(mean, 0.35)
    const { x, y, z } = u
    const layer = 9.1 * y + 3.2 * x - 1.44 * z
    const fissure = Math.sin(layer * 2.4 + Math.sin(z * 7 + x))
    const scar =
      0.057 * Math.sin(10 * x + 3 * z + 5 * y) * Math.cos(z * 9 - y) +
      0.034 * fissure +
      0.025 * Math.sin(z * 29 - y * 13 + x * 21)
    u.x += x * scar
    u.z += z * scar
    u.y += 0.56 * scar + 0.032 * Math.sin(4.7 * z + 3.9 * x) + 0.022 * Math.sin(23 * x - 14 * z)
    data.push(u.x, u.y, u.z)
  })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(data, 3))
  g.setIndex(faces)
  g.computeVertexNormals()
  return g
}

export function addDeck(w: World, material: (kind: Finish) => T.Material): T.Mesh[] {
  const metal = new Batch(),
    paint = new Batch(),
    brass = new Batch()
  const wood = new Batch(),
    rubber = new Batch()
  const block = new T.BoxGeometry(),
    bolt = new T.CylinderGeometry(1, 1, 1, 6)
  const pole = new T.CylinderGeometry(1, 1, 1, 12),
    rounded = new RoundedBoxGeometry(1, 1, 1, 2, 0.17)
  const rim = new T.TorusGeometry(1, 0.112, 7, 24)
  const petrol = 0x275757,
    grey = 0x7e8983,
    iron = 0x37433f,
    rust = 0x85472b
  const nickel = 0xc0beb4,
    gold = 0xc49d57,
    orange = 0xda4e1f,
    ivory = 0xe2dbb8,
    black = 0x171c1d
  const rng = seeded(1891),
    tau = Math.PI * 2
  const profile = (points: [number, number][], sides = 24) =>
    new T.LatheGeometry(
      points.map(([y, r]) => new T.Vector2(r, y)),
      sides,
    )
  function fastener(x: number, y: number, z: number, r: number) {
    metal.add(bolt, rng() > 0.36 ? grey : rust, [x, y, z], [r, 0.019, r])
  }

  // The two axes of the sight line point from the pedestal to the distant lantern.
  const yaw = -Math.atan2(14, 84)
  const pitch = Math.atan2(19 - 1.69, Math.hypot(14, 84))
  const head = new T.Euler(pitch, yaw, 0, 'YXZ')
  const base = new T.Euler(0, yaw, 0)
  const local = (x: number, y: number, z: number, rot = head): Point =>
    new T.Vector3(x, y, z)
      .applyEuler(rot)
      .add(new T.Vector3(0, 1.69, -19))
      .toArray()
  const pivot: Point = [0, 0, -19]
  paint.add(
    profile([
      [0, 0.265],
      [0.036, 0.265],
      [0.056, 0.242],
      [0.056, 0.156],
      [0.134, 0.142],
      [0.151, 0.12],
      [0.16, 0.096],
      [1.22, 0.077],
      [1.239, 0.099],
      [1.29, 0.099],
      [1.29, 0],
    ]),
    petrol,
    pivot,
  )
  for (let i = 0; i < 8; i++)
    fastener(0.2 * Math.sin((i * tau) / 8), 0.065, -19 + 0.2 * Math.cos((i * tau) / 8), 0.019)
  for (const y of [0.15, 1.17, 1.304]) brass.add(pole, gold, [0, y, -19], [0.103, 0.023, 0.103])
  metal.add(rounded, grey, local(0, -0.325, 0, base), [0.426, 0.154, 0.157], base)
  // Engraved station number on the cast trunnion.
  brass.add(rounded, gold, local(0, -0.325, 0.08, base), [0.264, 0.085, 0.009], base)
  paint.add(block, iron, local(0, -0.325, 0.085, base), [0.251, 0.072, 0.003], base)
  for (const s of [-1, 1]) {
    for (let i = -1; i <= 1; i++)
      brass.add(
        block,
        gold,
        local(s * 0.072, -0.325 + i * 0.009, 0.087, base),
        [0.041 - 0.013 * Math.abs(i), 0.004, 0.002],
        base,
      )
    brass.segment(
      bolt,
      nickel,
      local(s * 0.11, -0.325, 0.086, base),
      local(s * 0.11, -0.325, 0.089, base),
      0.005,
    )
  }
  for (const [x, y, width, height] of [
    [-0.018, 0.022, 0.03, 0.006],
    [-0.018, -0.022, 0.03, 0.006],
    [-0.03, 0, 0.006, 0.045],
    [-0.006, 0, 0.006, 0.045],
    [0.006, 0.011, 0.006, 0.027],
    [0.03, 0, 0.006, 0.05],
    [0.018, 0, 0.024, 0.006],
  ])
    paint.add(block, ivory, local(x, -0.325 + y, 0.088, base), [width, height, 0.002], base)
  // Cast head, rear vent slots, coin slot, knurled return knob and two handles.
  paint.add(rounded, petrol, local(0, 0, 0), [0.369, 0.264, 0.414], head)
  metal.add(rounded, nickel, local(0, 0.019, 0.158), [0.342, 0.219, 0.129], head)
  paint.add(rounded, 0x637d75, local(0, 0.009, 0.199), [0.288, 0.176, 0.064], head)
  for (let i = 0; i < 4; i++)
    metal.add(block, grey, local(0, 0.071 - 0.008 * i, 0.231), [0.084, 0.0028, 0.004], head)
  brass.add(rounded, gold, local(0, -0.082, 0.219), [0.093, 0.041, 0.022], head)
  rubber.add(block, black, local(0, -0.082, 0.231), [0.048, 0.006, 0.004], head)
  brass.segment(pole, nickel, local(0.083, -0.073, 0.213), local(0.083, -0.073, 0.244), 0.018)
  metal.add(block, iron, local(0.083, -0.073, 0.246), [0.028, 0.007, 0.007], head)
  for (const s of [-1, 1]) {
    const lens = (b: Batch, c: number, x: number, z1: number, z2: number, r: number) =>
      b.segment(pole, c, local(s * x, 0, z1), local(s * x, 0, z2), r)
    lens(brass, nickel, 0.043, 0.214, 0.247, 0.038)
    lens(rubber, black, 0.043, 0.247, 0.289, 0.033)
    lens(brass, 0x345969, 0.043, 0.289, 0.291, 0.022)
    brass.segment(
      bolt,
      0x8dbac5,
      local(s * 0.043 + 0.008, 0.009, 0.291),
      local(s * 0.043 + 0.008, 0.009, 0.292),
      0.004,
    )
    rubber.add(rim, black, local(0.043 * s, 0, 0.29), [0.03, 0.03, 0.03], head)
    for (const h of [0.056, -0.038])
      brass.segment(bolt, nickel, local(0.112 * s, h, 0.222), local(0.112 * s, h, 0.236), 0.006)
    lens(metal, iron, 0.081, -0.157, -0.246, 0.076)
    lens(brass, gold, 0.081, -0.246, -0.26, 0.077)
    lens(rubber, black, 0.081, -0.26, -0.265, 0.068)
    lens(brass, 0x30606e, 0.081, -0.265, -0.268, 0.057)
    paint.add(rounded, petrol, local(s * 0.208, -0.154, 0, base), [0.071, 0.437, 0.141], base)
    for (const [x, r, c] of [
      [0.211, 0.083, grey],
      [0.25, 0.065, nickel],
      [0.268, 0.036, gold],
    ])
      brass.segment(pole, c, local(s * (x - 0.025), 0, 0), local(s * x, 0, 0), r)
    const grip = local(s * 0.254, -0.156, 0.184)
    metal.segment(pole, nickel, local(s * 0.184, -0.055, 0.143), grip, 0.016)
    rubber.segment(pole, black, grip, local(s * 0.264, -0.311, 0.217), 0.029)
    brass.segment(pole, nickel, local(s * 0.264, -0.311, 0.217), local(s * 0.265, -0.323, 0.219), 0.029)
  }
  w.player.box([-0.27, 0, -19.33], [0.27, 1.87, -18.68])

  // Curved cast-iron twin bitts on footplates. Each hawser leads out of a
  // loose spiral on deck and makes a climbing turn around the nearest post.
  const bitt = profile(
    [
      [0.054, 0.106],
      [0.092, 0.096],
      [0.29, 0.084],
      [0.326, 0.127],
      [0.367, 0.127],
      [0.389, 0.101],
      [0.389, 0],
    ],
    16,
  )
  function mooring(x: number, side: number) {
    const z = -19.18
    metal.add(block, iron, [x, 0.028, z], [0.796, 0.056, 0.366])
    for (const s of [-1, 1]) {
      metal.add(bitt, 0x555b54, [x + s * 0.202, 0, z])
      for (const t of [-1, 1]) fastener(x + s * 0.328, 0.065, z + t * 0.123, 0.023)
    }
    w.player.box([x - 0.398, 0, z - 0.183], [x + 0.398, 0.389, z + 0.183])
    const line: T.Vector3[] = []
    for (let j = 0; j <= 115; j++) {
      const a = (tau * j) / 23,
        r = 0.102 + 0.00212 * j
      line.push(
        new T.Vector3(x + side * (0.917 - r * Math.cos(a)), 0.025, z + 0.164 + r * Math.sin(a) * 0.89),
      )
    }
    line.push(new T.Vector3(x + side * 0.48, 0.043, z + 0.106))
    for (let j = 0; j <= 39; j++) {
      const a = (tau * j) / 20,
        r = 0.124 - j * 0.0004
      line.push(
        new T.Vector3(x + side * (0.202 - r * Math.sin(a)), 0.096 + 0.0025 * j, z + r * Math.cos(a)),
      )
    }
    rubber.add(new T.TubeGeometry(new T.CatmullRomCurve3(line), 180, 0.023, 6), 0xb89962, [0, 0, 0])
  }
  mooring(-7.5, -1)
  mooring(4.29, 1)
  mooring(13.32, -1)

  // Shipping boxes with open grain, strap irons, nailed battens and lifting eyes.
  function crate(x: number, y: number, z: number, s: number, a: number) {
    const q = new T.Euler(0, a, 0)
    const at = (u: number, v: number, d: number): Point => [
      x + s * (u * Math.cos(a) + d * Math.sin(a)),
      y + s * v,
      z + s * (d * Math.cos(a) - u * Math.sin(a)),
    ]
    function board(u: number, v: number, d: number, width: number, h: number, length: number, roll = 0) {
      wood.add(
        block,
        rng() < 0.6 ? 0xd1c4a6 : 0xaea185,
        at(u, v, d),
        [width * s, h * s, length * s],
        new T.Euler(0, a, roll, 'YXZ'),
      )
    }
    board(0, 0.356, 0, 0.994, 0.614, 0.682)
    for (let j = 0; j < 6; j++) board(0, 0.683, -0.291 + j * 0.116, 1, 0.032, 0.113)
    for (const side of [-1, 1]) {
      for (const h of [0.057, 0.653]) {
        board(0, h, 0.373 * side, 1.05, 0.107, 0.063)
        board(0.493 * side, h, 0, 0.062, 0.104, 0.69)
      }
      board(0, 0.355, side * 0.37, 0.933, 0.102, 0.055, side * 0.495)
      for (const t of [-1, 1]) {
        board(0.45 * t, 0.35, 0.373 * side, 0.095, 0.498, 0.061)
        metal.add(block, iron, at(0.452 * t, 0.349, 0.409 * side), [0.044 * s, 0.685 * s, 0.009 * s], q)
        for (const h of [0.066, 0.634])
          metal.segment(
            bolt,
            rust,
            at(0.452 * t, h, 0.413 * side),
            at(0.452 * t, h, 0.428 * side),
            0.014 * s,
          )
      }
      metal.add(block, iron, at(0.452 * side, 0.705, 0), [0.045 * s, 0.012 * s, 0.83 * s], q)
      metal.add(block, iron, at(0.504 * side, 0.443, 0), [0.018 * s, 0.084 * s, 0.238 * s], q)
      for (const d of [-0.087, 0.087])
        metal.segment(pole, grey, at(0.508 * side, 0.448, d), at(0.539 * side, 0.361, d), 0.015 * s)
      metal.segment(pole, grey, at(0.539 * side, 0.361, -0.09), at(0.539 * side, 0.361, 0.09), 0.017 * s)
    }
    // Paired "this way up" transfer on the open corner above the brace.
    paint.add(block, ivory, at(-0.257, 0.397, 0.343), [s * 0.15, s * 0.011, s * 0.003], q)
    for (const u of [-0.296, -0.218]) {
      paint.add(block, ivory, at(u, 0.46, 0.343), [s * 0.012, s * 0.098, s * 0.003], q)
      for (const d of [-1, 1])
        paint.add(
          block,
          ivory,
          at(u + d * 0.014, 0.499, 0.343),
          [s * 0.012, s * 0.041, s * 0.003],
          new T.Euler(0, a, d * 0.78, 'YXZ'),
        )
    }
    const dx = (0.54 * Math.abs(Math.cos(a)) + 0.43 * Math.abs(Math.sin(a))) * s
    const dz = (0.43 * Math.abs(Math.cos(a)) + 0.54 * Math.abs(Math.sin(a))) * s
    w.player.box([x - dx, y, z - dz], [x + dx, y + 0.712 * s, z + dz])
  }
  crate(-13.61, 0, -18.76, 1.16, -0.087)
  crate(-13.58, 0.826, -18.75, 0.84, 0.057)
  crate(-12.32, 0, -18.62, 0.935, 0.22)
  crate(17.36, 0, -18.72, 1.134, -0.23)
  crate(18.66, 0, -18.86, 0.94, 0.044)

  const float = profile([
    [0, 0.146],
    [0.039, 0.195],
    [0.166, 0.26],
    [0.31, 0.278],
    [0.408, 0.255],
    [0.51, 0.174],
    [0.59, 0.102],
    [0.648, 0.093],
    [0.648, 0],
  ])
  const band = profile([
    [0.286, 0.279],
    [0.311, 0.281],
    [0.36, 0.269],
  ])
  function buoy(x: number, z: number) {
    paint.add(float, orange, [x, 0, z])
    paint.add(band, ivory, [x, 0, z])
    rubber.add(pole, iron, [x, 0.619, z], [0.124, 0.106, 0.124])
    metal.add(rim, rust, [x, 0.681, z], [0.082, 0.085, 0.082])
    w.player.box([x - 0.248, 0, z - 0.248], [x + 0.248, 0.756, z + 0.248])
  }
  buoy(-11.416, -18.89)
  buoy(16.32, -18.82)

  // Timber bench below the stencilled station name.
  for (const x of [-3.5, -1.87]) {
    metal.add(block, iron, [x, 0.024, -12.89], [0.172, 0.048, 0.583])
    for (const z of [-13.08, -12.69]) {
      metal.add(block, iron, [x, 0.221, z], [0.078, 0.351, 0.076])
      fastener(x, 0.054, z + (z < -12.9 ? -0.069 : 0.069), 0.016)
    }
    metal.add(block, iron, [x, 0.393, -12.89], [0.077, 0.062, 0.56])
    metal.add(block, iron, [x, 0.66, -12.62], [0.065, 0.676, 0.062], new T.Euler(0.14, 0, 0))
  }
  for (let i = 0; i < 5; i++) {
    const z = -13.11 + i * 0.105
    wood.add(block, 0xe5cfad, [-2.685, 0.448, z], [2.19, 0.055, 0.093])
    for (const x of [-3.5, -1.87]) fastener(x, 0.47, z, 0.011)
  }
  for (let i = 0; i < 3; i++)
    wood.add(
      block,
      0xd3b68a,
      [-2.685, 0.635 + i * 0.131, -12.682 + i * 0.0183],
      [2.19, 0.117, 0.053],
      new T.Euler(0.14, 0, 0),
    )
  w.player.box([-3.78, 0, -13.16], [-1.59, 0.478, -12.642])
  w.player.box([-3.78, 0.478, -12.72], [-1.59, 1, -12.537])

  // Timber fenders bolted to the concrete face below the deck.
  for (let i = 0; i < 9; i++) {
    const x = -13.77 + 4.118 * i
    wood.add(block, 0x887969, [x, -2.12, -20.105], [0.286, 3.684, 0.249])
    for (const y of [-0.64, -2.01]) {
      metal.add(block, rust, [x, y, -20.23], [0.337, 0.097, 0.025])
      metal.segment(bolt, iron, [x, y, -20.24], [x, y, -20.286], 0.042)
    }
  }
  // Loose slabs around the seawall and a few larger reefs farther out.
  const shapes = Array.from({ length: 8 }, (_, i) => crag(rng, i % 2 === 0))
  const detailed = shapes.map((g) => worn(g, 3))
  const eroded = shapes.map((g) => worn(g, 2))
  const chips = seeded(4191)
  const reefs: T.Mesh[] = []
  const stone = material('rock')
  for (const [x, z, size] of [
    [-15.49, -20.6, 1.69],
    [-9.7, -21.24, 0.76],
    [-2.14, -20.82, 0.94],
    [6.48, -20.53, 1.16],
    [17.87, -21.12, 1.26],
    [21.53, -16.27, 1.58],
    [21.71, 3.3, 1.17],
    [22.58, 17.32, 1.73],
    [-15.89, -14.6, 1.42],
    [-17.68, -25.57, 1.26],
    [-11.58, -25.49, 0.63],
    [-1.22, -23.46, 0.43],
    [9.05, -26.48, 0.88],
    [18.38, -24.62, 1.23],
    [24.7, -14.77, 0.95],
    [24.12, 4.64, 0.84],
  ]) {
    const rock = new Batch()
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12,
        d = 0.13 + rng() * 2.46
      const r = size * (1.53 - d * 0.39) * (0.68 + rng() * 0.54)
      rock.add(
        (r > 0.93 ? detailed : eroded)[i % shapes.length],
        i % 3 ? 0xc7c5c0 : 0xa8a9a7,
        [x + d * Math.cos(a), -4.26, z + d * Math.sin(a)],
        [r * 1.25, 1.18 + r * 0.83, r * 0.81],
        new T.Euler(0.04 + rng() * 0.13, -0.56 + rng() * 0.33, -0.33 + rng() * 0.21),
      )
      if (r > 1.12) {
        // A second, thinner stratum follows the local dip and interrupts
        // the long straight silhouette of the broad slabs.
        const offset = (chips() - 0.5) * r * 0.72
        rock.add(
          eroded[3],
          0xbebcb3,
          [x + d * Math.cos(a) + offset, -3.11 + r * 0.32, z + d * Math.sin(a) - 0.18 * r],
          [r * 0.83, r * (0.41 + 0.15 * chips()), r * 0.53],
          new T.Euler(0.11, -0.51, -0.19),
        )
      }
    }
    const reef = rock.mesh(stone)
    reef.name = 'Sea deck / reef ' + reefs.length
    weatherRock(reef)
    reef.geometry.computeBoundingBox()
    reefs.push(reef)
    w.scene.add(reef)
  }
  for (const [b, kind] of [
    [metal, 'metal'],
    [paint, 'paint'],
    [brass, 'brass'],
    [wood, 'wood'],
    [rubber, 'rubber'],
  ] as const) {
    const mesh = b.mesh(material(kind))
    mesh.name = 'Sea deck / ' + kind
    w.scene.add(mesh)
  }
  return reefs
}

// The seawall encloses the station below the floors. If the rays to an
// entire reef still lie within that wall at y = -0.5 m, the concrete hides
// it. Project its highest corners, since deeper points cross closer to the
// eye. Shrink the occluder at all edges to leave a conservative margin.
export function behindSeawall(eye: T.Vector3, box: T.Box3) {
  const { min, max } = box
  if (max.y >= -0.5 || eye.y <= 0 || eye.x < -14.6 || eye.x > 20.34 || eye.z < -19.38 || eye.z > 17.45)
    return false
  const u = (eye.y + 0.5) / (eye.y - max.y)
  return (
    eye.x + (min.x - eye.x) * u > -14.6 &&
    eye.x + (max.x - eye.x) * u < 20.34 &&
    eye.z + (min.z - eye.z) * u > -19.38 &&
    eye.z + (max.z - eye.z) * u < 17.45
  )
}
