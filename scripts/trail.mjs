import { strict as assert } from 'node:assert'
import { chromium } from 'playwright'
import { gamePage } from './game-page.mjs'
import { pathToFileURL } from 'node:url'

const url = new URL(
  process.argv.includes('--offline')
    ? pathToFileURL('offline/lantern.html').href
    : process.env.SMOKE_URL || 'http://127.0.0.1:5173/',
)
url.searchParams.set('map', 'pass')
url.searchParams.set('bench', '1')
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu'],
})
const errors = []
try {
  const p = await gamePage(browser, { viewport: { width: 1280, height: 720 } })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 780))
  })
  if (url.protocol === 'file:') await p.context().setOffline(true)
  await p.goto(url.href)
  await p.waitForFunction(() => window.trail && window.benchmark?.ready)
  const result = await p.evaluate(() => {
    const { w } = window.trail
    w.stop()
    const required = [
      'Forest floor and ravine',
      'Weathered retaining ledges',
      'Maple wood',
      'Maple foliage',
      'Blades',
      'Japanese cedars',
      'Prayer hall / lit',
      'Five-storey pagoda',
    ]
    for (const name of required) if (!w.scene.getObjectByName(name)) throw Error('Missing mesh ' + name)
    const soil = w.scene.getObjectByName(required[0]).geometry
    soil.computeBoundingBox()
    const gl = w.renderer.getContext()
    const a = new Uint8Array(4)
    const frames = []
    // The last two trees once sat beyond a visible cliff at the end of the path.
    for (const [x, z, yaw, pitch] of [
      [0, 16, 0, 0.1],
      [-1.1, -8.25, 0.574, 0.148],
      [-0.94, 14, 0.92, -0.12],
      [0, -19.45, 0, 0.15],
      [0, 20.2, Math.PI, -0.25],
      [-15.37, -16.12, 1.55, -0.37],
      [15, 13, -1.65, -0.22],
      [-4, 18, 2.94, -0.44],
      [3, -20, -0.9, -0.1],
      [0, 9.1, 0.04, -0.42],
    ]) {
      w.player.teleport([x, -10, z], yaw, pitch)
      for (let i = 0; i < 4; i++) w.draw(0)
      gl.readPixels(640, 360, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, a)
      frames.push({ x, z, y: w.player.position.y, rgb: Array.from(a).slice(0, 3), calls: w.stats().draws })
    }
    const extent = soil.boundingBox
    const drawError = gl.getError()
    const finite = w.scene.children.every(
      (o) => !o.geometry || o.geometry.attributes.position.array.every(Number.isFinite),
    )
    const lights = w.scene.children
      .filter((o) => o.material?.defines?.LIT && !o.name.startsWith('Prayer hall'))
      .reduce((n, m) => n + m.geometry.attributes.position.count / 4, 0)
    return { frames, finite, drawError, lights, extent: [extent.min.toArray(), extent.max.toArray()] }
  })
  assert.equal(result.drawError, 0)
  assert.ok(result.finite)
  assert.ok(result.lights >= 72)
  assert.ok(
    result.extent[0][0] < -65 &&
      result.extent[1][0] > 65 &&
      result.extent[0][2] < -65 &&
      result.extent[1][2] > 65,
  )
  assert.ok(
    result.frames.every((f) => f.y >= -0.5 && f.y < 5 && f.calls > 10 && f.rgb.some((c) => c > 0)),
    JSON.stringify(result.frames),
  )
  assert.deepEqual(errors, [])
  console.log(
    'Akane Shrine rendered',
    result.frames.length,
    'views with',
    result.lights,
    'lantern panels and continuous terrain bounds',
    result.extent,
  )
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
