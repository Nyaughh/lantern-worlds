import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { Mesh, PerspectiveCamera, Raycaster, Vector3 } from 'three'
import { Walker } from '@nyaughh/lantern'
import {
  atlas,
  basinProxy,
  bed,
  foot,
  isBasin,
  poolY,
  proxies,
  structure,
} from '../examples/tide/layout.js'
import { access, channel, immersion, poolMotion, poolRails, railOffset } from '../examples/tide/pool.js'

test('station lightmap charts stay in bounds, never overlap and refer to the original geometry', () => {
  const { width, height, faces } = atlas
  const boxes = proxies()
  assert.deepEqual(boxes.slice(0, structure.length), structure)
  const used = new Uint8Array(width * height)
  const ids = new Set<string>()
  assert.ok(faces.length > structure.length)
  for (const chart of faces) {
    const { box, face, x, y, width: dx, height: dy } = chart
    const id = `box ${box}, face ${face}`
    assert.ok(box in structure && face >= 0 && face < 6, id)
    assert.ok(!ids.has(id), id)
    ids.add(id)
    assert.ok([box, face, x, y, dx, dy].every(Number.isInteger), id)
    assert.ok(dx >= 2 && dy >= 2 && x >= 0 && x + dx <= width && y >= 0 && y + dy <= height, id)
    for (let row = y; row < y + dy; row++) {
      const start = row * width + x
      const strip = used.subarray(start, start + dx)
      assert.ok(!strip.includes(1), `Overlap at ${id} on row ${row}`)
      strip.fill(1)
    }
  }
})

test('physical water depth and steps match the rendered basin and surrounding floor', () => {
  for (const s of [-1, 1]) {
    for (const [x, z, expected] of [
      [0, 0, -1.248],
      [2.2, 0, -1.05],
      [0, 5.8, -0.86],
      [0, 6.2, -0.67],
      [0, 6.6, -0.48],
      [0, 7, -0.29],
      [4.14, 7.39, -0.29],
      [0, 7.4, -0.29],
      [0, 7.41, -0.146],
      [3, 8.34, -0.146],
      [0, 8.35, 0],
      [4.15, 0, 0],
      [5, 8, 0],
    ]) {
      const point = [s * x, s * z] as const
      assert.equal(bed(...point), expected)
      assert.equal(isBasin(...point), expected < poolY)
      assert.equal(foot(...point), expected < poolY ? 'water' : 'stone')
    }
    for (const z of [s * 7.8, s * 9.1]) {
      const surfaces = structure.filter(
        (p) => !p.solid && p.min[0] <= 0 && p.max[0] >= 0 && p.min[2] <= z && p.max[2] >= z,
      )
      const top = Math.max(...surfaces.map((p) => p.max[1]))
      assert.ok(Math.abs(top - bed(0, z)) < 1e-6)
    }
  }
})

test('the submerged tile geometry agrees with the floor through all five drops', () => {
  const mesh = new Mesh(channel())
  const down = new Raycaster(new Vector3(), new Vector3(0, -1, 0))
  assert.ok(atlas.faces.some((f) => f.box === structure.indexOf(basinProxy) && f.face === 2))
  for (let z = -7.37; z < 7.4; z += 0.197)
    for (let x = -4.12; x < 4.15; x += 0.173) {
      down.ray.origin.set(x, 2, z)
      const hit = down.intersectObject(mesh)[0]
      assert.ok(hit, `Missing tread at ${x}, ${z}`)
      // At side entrances a raised landing covers the underlying shelf.
      if (bed(x, z) !== -0.146) assert.ok(Math.abs(hit.point.y - bed(x, z)) < 1e-6)
    }
  assert.equal(immersion(0, 0), 1)
  assert.equal(immersion(0, 9), 0)
})

function walk(x: number, z: number, yaw: number, seconds: number, sprint = false) {
  const player = new Walker({ position: [x, bed(x, z), z], yaw, ground: bed })
  for (const { solid, min, max } of structure) if (solid) player.box(min, max)
  poolRails(player)
  let lowest = player.position.y
  for (let i = 0; i < seconds * 90; i++) {
    player.speed = isBasin(player.position.x, player.position.z)
      ? 1.76 - 0.53 * immersion(player.position.x, player.position.z)
      : 2.31
    player.step(1 / 90, { forward: 1, right: 0, jump: false, sprint })
    lowest = Math.min(lowest, player.position.y)
    assert.ok(player.grounded)
  }
  return { lowest, end: player.position }
}

test('holding forward from spawn clears the west rail and crosses the pool without jumping', () => {
  const { lowest, end } = walk(-5.84, 10.23, -0.479, 15)
  assert.equal(lowest, -1.248)
  assert.ok(end.z < -8.35 && end.y === 0)
})

test('all stairways allow a round trip and the handrails remain solid', () => {
  for (const [side, z] of access) {
    for (const offset of [-0.24, 0, 0.24]) {
      const enter = walk(side * 5.1, z + offset, (side * Math.PI) / 2, 2)
      assert.ok(enter.end.y <= -0.67 && Math.abs(enter.end.x) < 3.15)
      const exit = walk(side * 1.7, z + offset, (-side * Math.PI) / 2, 2.5)
      assert.ok(exit.end.y === 0 && side * exit.end.x > 4.75)
    }
    const stop = walk(side * 5.6, z + railOffset, (side * Math.PI) / 2, 1)
    assert.ok(side * stop.end.x >= 5)
  }
})

test('every edge is climbable at walking and sprinting speeds', () => {
  for (const sprint of [false, true])
    for (let i = 0; i < 4; i++) {
      const { end } = walk(0, 0, (i * Math.PI) / 2, 7, sprint)
      assert.equal(end.y, 0)
      assert.ok(!isBasin(end.x, end.z))
    }
})

test('the 29 cm side lip is climbable between stairways, including diagonal approaches', () => {
  for (const side of [-1, 1]) {
    for (const z of [-3.6, 0, 1.42]) {
      const x = side * 3.76
      assert.equal(bed(x, z), -0.29)
      for (const angle of [-0.68, 0, 0.68]) {
        for (const sprint of [false, true]) {
          const { end } = walk(x, z, (-side * Math.PI) / 2 + angle, 0.52, sprint)
          assert.ok(side * end.x > 4.15)
          assert.equal(end.y, 0)
        }
      }
    }
  }
})

test('crossings and movement disturb water, resting, pausing and teleporting do not', () => {
  const player = new Walker({ ground: bed })
  const camera = new PerspectiveCamera(),
    time = { value: 0 },
    controls = { enabled: true }
  const hits: number[] = []
  const motion = poolMotion({ player, camera, time, controls }, (_x, _z, force) => hits.push(force))
  function frame(z: number, dt = 0.1) {
    player.teleport([0, bed(0, z), z])
    player.apply(camera)
    camera.position.y -= 0.59
    time.value += dt
    motion.update(dt, false)
    assert.ok(camera.position.y >= poolY + 0.2)
  }
  frame(8.45, 0)
  frame(8.24)
  assert.equal(hits.length, 1)
  for (let i = 0; i < 5; i++) frame(8.24)
  assert.equal(hits.length, 1)
  frame(8.49)
  assert.equal(hits.length, 2)
  frame(0)
  frame(0.2)
  frame(0.4)
  assert.equal(hits.length, 3)
  controls.enabled = false
  for (let i = 0; i < 6; i++) frame(0.5 + i * 0.12)
  assert.equal(hits.length, 3)
})

test('footstep materials switch between hall, timber decks, courtyard and gravel drain', () => {
  const locations = [
    [-11, 2, 'stone'],
    [5.7, -11.9, 'stone'],
    [0, -19, 'wood'],
    [15, -14, 'wood'],
    [2, 14, 'wood'],
    [9.2, 14, 'stone'],
    [15, -11, 'stone'],
    [15, 16, 'stone'],
    [12, 5, 'grass'],
    [18, -4, 'grass'],
    [10.5, 0, 'gravel'],
    [15, -1.16, 'gravel'],
    [15, 1.18, 'grass'],
    [20, 0, 'stone'],
  ] as const
  for (const [x, z, expected] of locations) {
    assert.equal(foot(x, z), expected, `surface at (${x}, ${z})`)
    assert.equal(bed(x, z), 0)
  }
})
