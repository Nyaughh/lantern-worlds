import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { Box3, Vector3 } from 'three'
import { behindSeawall } from '../examples/tide/deck.js'

test('seawall hides a submerged reef from the hall but leaves the view from the railing intact', () => {
  const reef = new Box3(new Vector3(-4, -4.3, -23), new Vector3(-1, -2, -20))
  assert.ok(behindSeawall(new Vector3(0, 1.65, 0), reef))
  assert.equal(behindSeawall(new Vector3(-2, 1.65, -19.3), reef), false)
  assert.equal(behindSeawall(new Vector3(-2, 4, -17), reef), false)
  assert.equal(behindSeawall(new Vector3(0, 1.65, 0), new Box3(reef.min, new Vector3(0, 0, -20))), false)
})

test('the four seawall faces and an outside camera never cull a nearby visible rock', () => {
  const eye = new Vector3()
  const half = new Vector3(1, 0.5, 1)
  for (const [x, z] of [
    [-14.5, 0],
    [20.3, 0],
    [0, -19.3],
    [0, 17.4],
  ]) {
    eye.set(x, 1.64, z)
    const rock = new Vector3(x * 1.19, -2.1, z * 1.19)
    const bounds = new Box3().setFromCenterAndSize(rock, half)
    assert.equal(behindSeawall(eye, bounds), false)
    assert.equal(behindSeawall(eye.multiplyScalar(2), bounds), false)
  }
})
