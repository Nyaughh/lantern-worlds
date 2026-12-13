import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { sites } from '../examples/journey/atlas.js'
import { ground, grid as shrine } from '../examples/layout.js'
import { atlas, bed, grid as coast } from '../examples/tide/layout.js'

test('every travel destination places the player on its map’s walking surface', () => {
  for (const site of sites) {
    const [x, y, z] = site.position
    const floor = site.region === 'pass' ? ground : bed
    assert.equal(y, floor(x, z), site.name)
  }
})

test('both baked light fields match the current map dimensions', async () => {
  const [pass, station] = await Promise.all([
    readFile(new URL('../examples/pass.bin', import.meta.url)),
    readFile(new URL('../examples/tide/assets/lighting.bin', import.meta.url)),
  ])
  const probeBytes = ({ size }: typeof shrine) =>
    size[0] * size[1] * size[2] * 3 * Float32Array.BYTES_PER_ELEMENT
  assert.equal(pass.length, probeBytes(shrine))
  assert.equal(station.length, probeBytes(coast) + atlas.width * atlas.height * 3)
})
