import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { atlas, bed, foot, isBasin, poolY, proxies, structure } from '../examples/tide/layout.js'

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
      [0, 0, -0.29],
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
    for (const z of [0, s * 7.8, s * 9.1]) {
      const surfaces = structure.filter(
        (p) => !p.solid && p.min[0] <= 0 && p.max[0] >= 0 && p.min[2] <= z && p.max[2] >= z,
      )
      const top = Math.max(...surfaces.map((p) => p.max[1]))
      assert.ok(Math.abs(top - bed(0, z)) < 1e-6)
    }
  }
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
