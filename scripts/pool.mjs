// Exercise the real station colliders and draw selected poses along the walk.
import { strict as assert } from 'node:assert'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { gamePage } from './game-page.mjs'

const url = new URL(
  process.argv.includes('--offline')
    ? pathToFileURL('offline/lantern.html').href
    : process.env.SMOKE_URL || 'http://127.0.0.1:5173/',
)
url.searchParams.set('map', 'hall')
url.searchParams.set('bench', '1')
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await gamePage(browser, { viewport: { width: 960, height: 540 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text().slice(0, 500))
  })
  if (url.protocol === 'file:') await page.context().setOffline(true)
  await page.goto(url.href)
  await page.waitForFunction(() => window.station?.w)
  const result = await page.evaluate(() => {
    const { w, prefs, simulate, mirror, sound } = window.station
    const { player, camera } = w
    w.stop()
    w.controls.enabled = true
    w.onFrame = simulate
    const pool = w.scene.getObjectByName('Tidal basin')
    const gl = w.renderer.getContext()
    const frames = []
    const forward = { forward: 1, right: 0, sprint: false, jump: false }
    function advance(seconds, move = 1) {
      for (let i = 0; i < seconds * 90; i++) {
        forward.forward = move
        player.step(1 / 90, forward)
        player.apply(camera)
        w.time.value += 1 / 90
        simulate(1 / 90)
        if (!player.grounded || camera.position.y <= pool.position.y)
          throw Error('Lost footing or camera went underwater')
      }
    }
    function draw() {
      w.draw(0)
      frames.push({
        x: player.position.x,
        z: player.position.z,
        y: player.position.y,
        eye: camera.position.y,
        speed: player.speed,
        mirror: mirror.uniforms.reflectionOn.value,
      })
    }
    draw()
    const phase = sound.phase
    advance(2)
    draw()
    advance(4)
    draw()
    const moving = sound.phase !== phase
    const wake = pool.material.uniforms.pulses.value.some((hit) => hit.z > w.time.value - 0.45 && hit.w > 0)
    prefs.crouching = true
    advance(0.7, 0)
    draw()
    prefs.crouching = false
    advance(9.7)
    draw()
    // Cross each pair of side rails from the deck and climb out backwards.
    for (const [side, z] of [
      [-1, 3.75],
      [1, -5.95],
      [1, 4.2],
    ]) {
      player.teleport([side * 5.17, 0, z], (side * Math.PI) / 2, -0.28)
      w.draw(0)
      advance(2)
      if (player.position.y > -0.6) throw Error('Blocked entry at ' + z)
      advance(2.9, -1)
      if (player.position.y !== 0) throw Error('Blocked exit at ' + z)
    }
    return { frames, moving, wake, glError: gl.getError() }
  })
  const [start, entry, deep, low, exit] = result.frames
  assert.equal(start.y, 0)
  assert.ok(entry.y < 0 && entry.y > -0.5)
  assert.ok(deep.y < -1.2 && deep.eye < 0.55 && deep.mirror > 0 && deep.speed < entry.speed)
  assert.ok(low.eye > 0 && low.eye < deep.eye)
  assert.ok(exit.z < -8.35 && exit.y === 0)
  assert.ok(result.wake && result.moving)
  assert.equal(result.glError, 0)
  assert.deepEqual(errors, [])
  console.log('Basin entry, wading, reflections and all exits passed', result.frames)
} finally {
  await browser.close()
}
