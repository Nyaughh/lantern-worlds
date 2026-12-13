// Check camera culling against full geometry at the ten shrine test viewpoints.
// Start the dev server or set BENCH_URL to a production preview.
import { chromium } from 'playwright'
import { gamePage } from './game-page.mjs'
import assert from 'node:assert/strict'
const url = new URL(process.env.BENCH_URL || 'http://127.0.0.1:5173/')
url.searchParams.set('map', 'pass')
url.searchParams.set('bench', '1')
const b = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu'],
})
try {
  const p = await gamePage(b, { viewport: { width: 1280, height: 720 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(url.href)
  await p.waitForFunction(() => !!window.w && window.benchmark?.ready)
  const result = await p.evaluate(() => {
    const { w } = window
    // Freeze time and disable temporal history so both passes sample exactly the same world.
    window.trail.prefs.temporal = false
    w.time.value = 5
    w.stop()
    const gl = w.renderer.getContext()
    const a = new Uint8Array(1280 * 720 * 4),
      b = new Uint8Array(a.length)
    const targets = w.scene.children.filter((m) => m.geometry && Object.hasOwn(m, 'onBeforeRender'))
    const pairs = targets.map((m) => [m, m.onBeforeRender])
    const records = []
    const visit = (x, z, yaw, pitch) => {
      w.player.teleport([x, -20, z], yaw, pitch)
      w.draw(0)
      gl.readPixels(0, 0, 1280, 720, gl.RGBA, gl.UNSIGNED_BYTE, a)
      const before = w.stats().triangles
      for (const [m] of pairs) {
        m.onBeforeRender = () => {}
        m.geometry.setDrawRange(0, Infinity)
      }
      w.draw(0)
      gl.readPixels(0, 0, 1280, 720, gl.RGBA, gl.UNSIGNED_BYTE, b)
      const full = w.stats().triangles
      let diff = 0
      for (let i = 0; i < a.length; i++) diff += Math.abs(a[i] - b[i])
      for (const [m, f] of pairs) m.onBeforeRender = f
      records.push({ x, z, before, full, diff })
    }
    for (const data of [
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
    ])
      visit(...data)
    return { batches: targets.length, records, gl: gl.getError(), lost: gl.isContextLost() }
  })
  assert.deepEqual(errors, [])
  assert.equal(result.gl, 0)
  assert.ok(!result.lost && result.batches > 0)
  let full = 0,
    culled = 0
  for (const frame of result.records) {
    assert.ok(frame.before > 0 && frame.before <= frame.full, JSON.stringify(frame))
    // A few boundary pixels can differ across drivers. Allow a mean absolute
    // error of one hundredth of an 8-bit level per RGB channel at each view.
    assert.ok(frame.diff / (1280 * 720 * 3) < 0.01, JSON.stringify(frame))
    full += frame.full
    culled += frame.before
  }
  assert.ok(culled < full, 'No geometry was culled')
  console.log(JSON.stringify({ ...result, full, culled, savedPercent: 100 * (1 - culled / full) }, null, 2))
} finally {
  await b.close()
}
