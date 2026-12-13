import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import type { World } from '@nyaughh/lantern'
import { readConditions, advance, climate, lighting, phases, skies } from '../examples/climate.js'
import { shelter } from '../examples/journey/rain.js'

const options = (s = '') => readConditions(new URLSearchParams(s))

test('default, invalid and shared world links select safe conditions', () => {
  assert.deepEqual(options('time=oops&weather=bad'), { phase: 1, weather: 'sunny', cycle: false })
  assert.deepEqual(options('map=deck&time=night&weather=rainy&cycle=1'), {
    phase: 3,
    weather: 'rain',
    cycle: true,
  })
})

test('only the running clock advances and night rolls into dawn', () => {
  const c = options('time=night')
  advance(c, 30)
  assert.equal(c.phase, 3)
  c.cycle = true
  advance(c, 120)
  assert.equal(c.phase, 0)
  advance(c, 480)
  assert.equal(c.phase, 0)
})

test('all light keys restore the original sun and optics on return to clear day', () => {
  const base = new Vector3(3.64, 2.645, 1.62)
  const direct = base.clone()
  const optics = { value: 0.68 }
  const apply = lighting({
    light: { uniforms: { sunlight: { value: direct } } },
    pipeline: { optics },
  } as unknown as World)
  for (const weather of skies)
    for (let phase = 0; phase < phases.length; phase += 0.25) {
      apply({ phase, weather, cycle: false })
      assert.equal(climate.rainfall.value, Number(weather === 'rain'))
      for (const v of [direct, climate.skylight.value, climate.zenithTint.value])
        assert.ok(v.toArray().every((x) => x > 0 && Number.isFinite(x)))
    }
  apply(options())
  assert.deepEqual(direct, base)
  assert.equal(optics.value, 0.68)
  assert.equal(climate.mistDensity.value, 0)
})

test('rain is muffled in the hall and under the shrine roof', () => {
  assert.equal(shelter(true, -5, 6), 1)
  assert.equal(shelter(true, 0, -17), 0)
  assert.equal(shelter(true, 13, 2), 0)
  assert.equal(shelter(false, 0, -23), 1)
  assert.equal(shelter(false, 0, 16), 0)
})
