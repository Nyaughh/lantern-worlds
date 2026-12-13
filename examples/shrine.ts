import * as T from 'three'
import { Batch, seeded, type World } from '@nyaughh/lantern'
import { gateZ, ground, lamps } from './layout.js'
import { surface } from './surfaces.js'
import { addLanterns, courses } from './lanterns.js'
import type { Vec3 } from '@nyaughh/lantern/bake'

const pi = Math.PI
function paver(r: () => number) {
  // Eight corners, recessed bevel, chipped polygonal rim.
  const pts = [
    [-0.463, -0.5],
    [0.46, -0.5],
    [0.5, -0.451],
    [0.5, 0.455],
    [0.453, 0.5],
    [-0.463, 0.5],
    [-0.5, 0.45],
    [-0.5, -0.455],
  ]
  const p: number[] = [],
    index: number[] = []
  for (const pt of pts) {
    pt[0] += (r() - 0.5) * 0.012
    pt[1] += (r() - 0.5) * 0.012
  }
  for (let layer = 0; layer < 3; layer++) {
    const s = layer === 2 ? 0.967 : 1
    for (const [x, z] of pts) p.push(x * s, [-1, -0.18, 0][layer], z * s)
  }
  for (let i = 0; i < 16; i++) {
    const j = i % 8 === 7 ? i - 7 : i + 1
    index.push(i, i + 8, j, j, i + 8, j + 8)
  }
  for (let i = 17; i < 23; i++) index.push(16, i + 1, i)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setIndex(index)
  const flat = g.toNonIndexed()
  flat.computeVertexNormals()
  return flat
}
// Swept along the entire gate span. A single bevel follows the sweep
// without overlapping coplanar faces at the joins of the curved eaves.
function lintel(half: number, h: number, d: number) {
  const b = Math.min(h * 0.4, 0.021)
  const edges = [
    [-h + b, -d],
    [-h, -d + b],
    [-h, d - b],
    [-h + b, d],
    [h - b, d],
    [h, d - b],
    [h, -d + b],
    [h - b, -d],
  ]
  const p: number[] = [],
    idx: number[] = []
  const n = 48
  for (let i = 0; i <= n; i++) {
    const x = ((2 * i) / n - 1) * half
    const y = 0.48 * (x / 3.98) ** 4
    for (const [v, t] of edges) p.push(x, y + v, t)
    if (i === n) continue
    for (let j = 0; j < 8; j++) {
      const a = i * 8 + j,
        c = i * 8 + ((j + 1) % 8)
      idx.push(a, a + 8, c, c, a + 8, c + 8)
    }
  }
  for (let j = 1; j < 7; j++) {
    idx.push(0, j, j + 1, n * 8, n * 8 + j + 1, n * 8 + j)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setIndex(idx)
  const out = g.toNonIndexed()
  out.computeVertexNormals()
  return out
}

export function buildShrine(w: World, map: T.Texture) {
  const r = seeded(729),
    cube = new T.BoxGeometry(),
    disk = new T.CylinderGeometry(1, 1, 1, 24)
  const shaft = new T.CylinderGeometry(0.89, 1, 1, 24)
  const footing = courses(
    [
      [0.53, -0.32],
      [0.53, 0.275],
      [0.505, 0.304],
      [0.474, 0.304],
      [0.474, 0.351],
      [0.436, 0.39],
      [0, 0.39],
    ],
    12,
  )
  const dome = new T.IcosahedronGeometry(1, 1)
  const stone = new Batch(),
    path = new Batch(),
    wood = new Batch(),
    brass = new Batch(),
    light = new Batch()
  const red = 0xb02a10,
    gold = 0xc69147,
    dark = 0x211c1b
  const rail = 0x7e1b09
  const world = w.scene
  const chips = Array.from({ length: 12 }, () => paver(r))
  const tint = new T.Color()
  for (let i = 0; i < 56; i++) {
    const z = 22.33 - i * 0.811
    if (z > 20.38 || z < -20.87 || (z > 3.87 && z < 9.02)) continue
    const y = ground(0, z)
    let x = -1.81
    for (let k = 0; k < 3; k++) {
      const width = k === 2 ? 1.81 - x : 1.21 + (r() - 0.5) * 0.43
      tint.set(0x747471).multiplyScalar(0.73 + 0.45 * r())
      path.add(
        chips[(i * 3 + k) % 12],
        tint,
        [x + width * 0.5, y + 0.041 + r() * 0.013, z],
        [width - 0.012, 0.19, 0.801],
      )
      x += width
    }
  }
  for (let i = 0; i < 9; i++) {
    const z = 8.72 - 0.54 * i,
      y = ground(0, z) + 0.094
    for (let side = -1; side <= 1; side++) {
      path.add(
        chips[i + side + 1],
        tint.set(0x827f78).multiplyScalar(0.88 + 0.18 * r()),
        [side * 1.205, y + r() * 0.003, z],
        [1.19, 0.31, 0.57],
      )
    }
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 42; j++) {
      const z = j - 20.8
      const low = ground(0, z + 0.5),
        high = ground(0, z - 0.5)
      const tilt = Math.atan(high - low)
      stone.add(
        chips[j % 12],
        tint.set(0x686555).multiplyScalar(0.84 + 0.31 * r()),
        [s * 1.931, (high + low) * 0.5 + 0.118, z],
        [0.25, 0.35, 0.976 / Math.cos(tilt)],
        new T.Euler(tilt, 0, 0),
      )
    }
  }
  // Clip stones with slanting fracture planes. Larger outcrops shed talus around their bases.
  function boulder(detail: number) {
    const g = new T.IcosahedronGeometry(1, detail)
    const p = g.attributes.position
    const planes = Array.from({ length: 10 }, (_, i) => {
      const a = (2 * pi * (i + r() * 0.5)) / 10
      return new T.Vector4(Math.sin(a), r() * 0.9 - 0.35, Math.cos(a), 0.73 + 0.29 * r())
    })
    planes.push(new T.Vector4(r() * 0.37 - 0.16, 1, r() * 0.42 - 0.2, 0.65 + r() * 0.24))
    const f = r() * 7,
      slope = 0.19 + r() * 0.24
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i)
      const layer = Math.sin(12 * (slope * x + y + 0.13 * z) + f)
      let radius = 1.05 + 0.103 * Math.sin(x * 5 + z * 4 + f) * Math.cos(y * 5 - z * 3)
      for (const plane of planes) {
        const d = x * plane.x + y * plane.y + z * plane.z
        if (d > 0) radius = Math.min(radius, plane.w / d)
      }
      radius *= 1 + 0.036 * layer + 0.025 * Math.sin(14 * x + 21 * z + f)
      p.setXYZ(i, x * radius + 0.12 * y, y * radius, z * radius)
    }
    const rounded = g.attributes.normal.clone()
    g.computeVertexNormals()
    const n = g.attributes.normal
    const normal = new T.Vector3(),
      radial = new T.Vector3()
    for (let j = 0; j < n.count; j++) {
      normal.fromBufferAttribute(n, j).lerp(radial.fromBufferAttribute(rounded, j), 0.43).normalize()
      n.setXYZ(j, normal.x, normal.y, normal.z)
    }
    return g
  }
  const rockTypes = [0, 1, 2, 4].map((d) => Array.from({ length: 8 }, () => boulder(d)))
  const rockTint = [0x696856, 0x565750, 0x686559, 0x66645e, 0x515454]
  function rock(x: number, z: number, size: number, a: number) {
    const distance = Math.abs(x)
    if (distance < 2.07 + size || distance > 16.5 || Math.abs(z) > 21) return
    if (distance < 2.89 + size && [...lamps, gateZ, -15].some((p) => Math.abs(z - p) < 0.6 + size)) return
    if (Math.abs(x) < 6 && z < -18.6) return
    const shape = rockTypes[size > 0.91 ? 3 : size > 0.4 ? 2 : size > 0.13 ? 1 : 0]
    const height = size * (0.48 + 0.68 * r()),
      depth = size * (0.57 + r() * 0.39)
    const y = ground(x, z) - 0.05 - height * 0.09
    stone.add(
      shape[Math.floor(r() * shape.length)],
      tint.set(rockTint[Math.floor(r() * rockTint.length)]).multiplyScalar(0.72 + 0.49 * r()),
      [x, y, z],
      [size, height, depth],
      new T.Euler(0.18 * r() - 0.09, a, 0.41 * r() - 0.205, 'YXZ'),
    )
    if (height > 0.42) {
      const dx = 0.74 * Math.hypot(size * Math.cos(a), depth * Math.sin(a))
      const dz = 0.74 * Math.hypot(size * Math.sin(a), depth * Math.cos(a))
      w.player.box([x - dx, y - 0.46, z - dz], [x + dx, y + 0.7 * height, z + dz])
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 52; i++) {
      const x = side * (3.08 + r() ** 1.35 * 13.1),
        z = r() * 43 - 21.4
      const size = (0.28 + r() ** 1.3 * 1.34) * Math.min(1, Math.abs(x) * 0.25)
      const a = r() * pi
      rock(x, z, size, a)
      for (let j = 0; j < 6; j++) {
        const angle = r() * pi * 2
        const d = size * (0.72 + 0.84 * r())
        rock(
          x + Math.cos(angle) * d,
          z + Math.sin(angle) * d,
          size * (0.09 + 0.48 * r() ** 2),
          a + r() * 0.7,
        )
      }
    }
    for (let i = 0; i < 220; i++) {
      const x = side * (2.12 + r() ** 1.8 * 1.45)
      rock(x, r() * 44 - 22, 0.047 + r() ** 2 * 0.19, r() * pi)
    }
  }
  addLanterns(w, stone, brass, light)
  function gate(x: number, y: number, z: number, k: number) {
    const p = (a: number, b: number, c: number): Vec3 => [x + a * k, y + b * k, z + c * k]
    const size = (a: number, b: number, c: number): Vec3 => [a * k, b * k, c * k]
    for (const s of [-1, 1]) {
      const a = s * 2.37
      w.player.box(p(a - 0.39, -0.25, -0.39), p(a + 0.39, 5.67, 0.39))
      stone.add(footing, 0x706e64, p(a, 0, 0), size(1, 1, 1))
      wood.add(shaft, red, p(a, 3.003, 0), size(0.307, 5.55, 0.307))
      for (const [h, rad, len, col] of [
        [0.636, 0.326, 0.52, dark],
        [0.423, 0.359, 0.12, dark],
        [0.933, 0.332, 0.05, gold],
        [5.055, 0.299, 0.082, dark],
        [5.157, 0.338, 0.069, dark],
        [5.11, 0.311, 0.031, gold],
        [4.07, 0.298, 0.1, dark],
        [4.15, 0.302, 0.028, gold],
      ]) {
        brass.add(disk, col, p(a, h, 0), size(rad, len, rad))
      }
      for (const b of [-1, 1]) {
        for (let j = 0; j < 10; j++) {
          const angle = j * 0.6283
          brass.add(
            dome,
            gold,
            p(a + 0.328 * Math.sin(angle), 0.645 + b * 0.14, 0.328 * Math.cos(angle)),
            size(0.027, 0.027, 0.027),
          )
        }
      }
      for (let i = 0; i < 5; i++) {
        const h = 5.22 + i * 0.068
        wood.add(cube, red, p(a, h, 0), size(0.68 + i * 0.148, 0.077, 0.68 + i * 0.022))
      }
    }
    // The paired nuki beams and their locking wedges.
    wood.add(cube, red, p(0, 4.47, 0), size(6.8, 0.272, 0.35))
    wood.add(cube, rail, p(0, 4.309, 0), size(6.82, 0.055, 0.36))
    wood.add(cube, red, p(0, 5.65, 0), size(7.1, 0.263, 0.51))
    for (const s of [-1, 1]) {
      brass.add(cube, dark, p(s * 3.387, 4.441, 0), size(0.076, 0.336, 0.372))
      brass.add(cube, gold, p(s * 3.319, 4.441, 0), size(0.027, 0.338, 0.38))
      for (const t of [-1, 1]) {
        wood.add(
          cube,
          0x8a2a16,
          p(s * 2.37 + t * 0.339, 4.628, 0),
          size(0.31, 0.109, 0.218),
          new T.Euler(0, 0, -0.12 * t),
        )
        brass.add(cube, dark, p(s * 2.37, 4.47, t * 0.269), size(0.199, 0.196, 0.04))
        brass.add(dome, gold, p(s * 2.37, 4.47, t * 0.287), size(0.047, 0.047, 0.031))
      }
    }
    for (const [half, dy, depth, col, thick] of [
      [3.91, -0.174, 0.619, red, 0.211],
      [3.95, -0.081, 0.733, rail, 0.046],
      [3.97, -0.053, 0.768, gold, 0.021],
      [4, 0.049, 0.806, dark, 0.193],
      [4.026, 0.16, 0.876, 0x2d312b, 0.059],
      [4.032, 0.191, 0.887, 0x35382d, 0.023],
    ]) {
      const beam = lintel(half, thick * 0.5, depth * 0.5)
      const batch = col === gold ? brass : wood
      batch.add(beam, col, p(0, 5.91 + dy, 0), size(1, 1, 1))
    }
    // Small gilt caps on the ends of the ridge.
    for (const side of [-1, 1]) {
      const rot = new T.Euler(0, 0, 0.436 * side)
      brass.add(cube, 0x917249, p(side * 3.886, 6.387, 0), size(0.063, 0.212, 0.846), rot)
      for (const f of [-1, 1]) {
        brass.add(dome, gold, p(side * 3.886, 6.387, f * 0.422), size(0.019, 0.019, 0.013))
      }
    }
    for (const side of [-1, 1]) {
      wood.add(cube, 0x24160e, p(0, 5, side * 0.226), size(0.662, 1.26, 0.141))
      for (const b of [-1, 1]) {
        brass.add(cube, gold, p(b * 0.312, 5, side * 0.306), size(0.04, 1.28, 0.03))
        brass.add(cube, gold, p(0, 5 + b * 0.619, side * 0.306), size(0.579, 0.037, 0.031))
      }
      const hoop = new T.TorusGeometry(0.203, 0.018, 6, 32)
      brass.add(hoop, gold, p(0, 5, side * 0.304), size(1, 1, 1))
      brass.add(dome, gold, p(0, 5, side * 0.313), size(0.031, 0.031, 0.028))
      for (let j = 0; j < 5; j++) {
        const a = j * pi * 0.4
        brass.add(
          dome,
          gold,
          p(Math.sin(a) * 0.093, 5 + Math.cos(a) * 0.093, side * 0.318),
          size(0.048, 0.076, 0.025),
          new T.Euler(0, 0, -a),
        )
      }
    }
    // Three continuous laid strands, bound around the columns. Individual
    // paper folds meet along their shared edges rather than crossing.
    const sag = (a: number) => 3.45 + 0.64 * (a / 2.39) ** 2
    const core = new T.TorusGeometry(0.304, 0.051, 7, 28)
    for (const s of [-1, 1]) {
      for (const h of [4.035, 4.123]) {
        wood.add(core, 0xb49760, p(s * 2.37, h, 0), size(1, 1, 1), new T.Euler(pi / 2, 0, 0))
      }
    }
    for (let j = 0; j < 3; j++) {
      const line = Array.from({ length: 164 }, (_, i) => {
        const x = (i / 163 - 0.5) * 4.76
        const turn = x * 21 + (j * 2 * pi) / 3
        return new T.Vector3(x, sag(x) + 0.047 * Math.sin(turn), 0.288 + 0.047 * Math.cos(turn))
      })
      const braid = new T.TubeGeometry(new T.CatmullRomCurve3(line), 196, 0.048, 6)
      wood.add(braid, [0xc39e64, 0xd2b780, 0xa88249][j], p(0, 0, 0), size(1, 1, 1))
    }
    const wrap = new T.TorusGeometry(0.09, 0.014, 5, 14)
    for (let j = -3; j <= 3; j++) {
      const a = j * 0.571,
        h = sag(a)
      for (const offset of [-0.017, 0.009])
        wood.add(wrap, 0xe4c994, p(a + offset, h, 0.288), size(1, 1, 1), new T.Euler(0, pi / 2, 0))
      const bend = 0.024 * Math.sin(j * 11)
      const fold = [
        [0, 0, 0.32],
        [0.006, -0.14, 0.385],
        [0.074, -0.191, 0.368],
        [-0.039, -0.247, 0.331],
        [0.05, -0.321, 0.337],
        [-0.061, -0.39, 0.286],
        [0.03, -0.474, 0.273],
        [-0.074, -0.544, 0.223],
      ]
      for (let i = 1; i < fold.length; i++) {
        const [x0, y0, z0] = fold[i - 1],
          [x1, y1, z1] = fold[i]
        const dy = y1 - y0,
          dx = x1 - x0,
          dz = z1 - z0
        const strip = new T.BoxGeometry(0.101, 1, 0.005)
        const pos = strip.attributes.position
        for (let k = 0; k < pos.count; k++) {
          const t = 0.5 - pos.getY(k)
          const u = pos.getX(k)
          pos.setXYZ(k, u + x0 + t * dx, y0 + t * dy, z0 + t * dz + pos.getZ(k) + u * bend * 9)
        }
        strip.computeVertexNormals()
        wood.add(strip, i % 2 ? 0xf7edcf : 0xefe6d3, p(a, h, 0), size(1, 1, 1))
      }
      if (j % 2 !== 0) continue
      for (const s of [-1, 1]) {
        const u = a + s * 0.176,
          v = sag(u)
        const tassel = new T.CylinderGeometry(0.019, 0.057, 0.19, 11)
        wood.add(tassel, 0xc9a866, p(u, v - 0.161, 0.284), size(1, 1, 1))
        wood.add(disk, 0x635139, p(u, v - 0.104, 0.284), size(0.034, 0.026, 0.034))
      }
    }
  }
  gate(0, 1.055, gateZ, 1)
  gate(0, 1.055, -15, 0.81)
  world.add(
    stone.mesh(surface(w, map, 'rock')),
    wood.mesh(surface(w, map, 'timber')),
    path.mesh(surface(w, map, 'path')),
    brass.mesh(surface(w, map, 'bronze')),
    light.mesh(surface(w, map, 'lit'), false),
  )
}
