import { strict as assert } from 'node:assert'
import { chromium } from 'playwright'
import { gamePage } from './game-page.mjs'

// Run against the dev server or a built preview with node scripts/visibility.mjs.
// The bench query exposes the station. This test never starts its timed route.
const url = new URL(process.env.SMOKE_URL || 'http://127.0.0.1:5173/')
url.searchParams.set('map', 'hall')
url.searchParams.set('bench', '1')
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu'],
})
const errors = []
try {
  const page = await gamePage(browser, { viewport: { width: 768, height: 432 }, deviceScaleFactor: 1 })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text().slice(0, 550))
  })
  await page.goto(url.href, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.w && window.station?.mirror, null, { timeout: 45_000 })
  const result = await page.evaluate(() => {
    const { w, station } = window
    const { prefs, mirror, simulate } = station
    w.stop()
    w.controls.enabled = false
    w.onFrame = simulate
    w.setQuality('high')
    w.time.value = 2
    prefs.movement = false
    prefs.temporal = false
    const gl = w.renderer.getContext()
    const width = gl.drawingBufferWidth
    const height = gl.drawingBufferHeight
    function read(x, y, w, h) {
      const pixels = new Uint8Array(w * h * 4)
      gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      return pixels
    }
    // Mean RGB change in 8-bit output levels and fraction changing by over 16.
    function compare(a, b) {
      let total = 0,
        changed = 0
      for (let i = 0; i < a.length; i += 4) {
        const difference =
          (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3
        total += difference
        if (difference > 16) changed++
      }
      return { mean: (total * 4) / a.length, fraction: (changed * 4) / a.length }
    }

    // Each pair straddles an old camera-coordinate cutoff by 2 cm. Aim at
    // the same point on the water, through a real opening or a glass panel.
    const views = [
      ['East door', [0, 1.6], [9.58, 1.6], [9.62, 1.6]],
      ['Pump gallery', [0, 2], [-9.48, 2], [-9.52, 2]],
      ['North door', [-1, 0], [-5.82, -13.78], [-5.82, -13.82]],
      ['Lab aisle', [-1.4, 0], [-5.4, 12.98], [-5.4, 13.02]],
      ['Garden through glass', [0, -2.46], [15, -2.46]],
      ['Sea deck through doorway', [-3.2, 0], [-6.3, -16.9]],
    ]
    const rows = []
    const basin = () => read(width / 2 - 48, height / 2 - 14, 96, 28)
    for (const [name, [tx, tz], ...positions] of views) {
      let prior
      for (const [x, z] of positions) {
        const pitch = Math.atan2(-0.048 - w.player.height, Math.hypot(x - tx, z - tz))
        w.player.teleport([x, 0, z], Math.atan2(x - tx, z - tz), pitch)
        prefs.reflections = true
        w.draw(0)
        const reflected = basin()
        const on = mirror.uniforms.reflectionOn.value
        prefs.reflections = false
        w.draw(0)
        const off = mirror.uniforms.reflectionOn.value
        const signal = compare(reflected, basin())
        const crossing = prior ? compare(prior, reflected).mean : null
        rows.push({ name: name + ' (' + x + ', ' + z + ')', on, off, signal, crossing })
        prior = reflected
      }
    }
    // Negative control. With the sea ahead, every receiver is behind the camera.
    prefs.reflections = true
    w.draw(0)
    w.player.teleport([1, 0, -17.5], 0, 0)
    w.draw(0)
    const facingSea = mirror.uniforms.reflectionOn.value

    // Draw the exact same frame with the seawall test on and bypassed.
    // An incorrect occluder would erase real rocks when seen from above.
    const reefs = w.scene.children.filter((o) => o.name.startsWith('Sea deck / reef'))
    const draw = w.beforeRender
    let bypass = false
    w.beforeRender = (...args) => {
      draw(...args)
      if (bypass) for (const reef of reefs) reef.visible = true
    }
    const shore = []
    for (const [x, z, yaw, pitch] of [
      [-5.84, 10.23, -0.48, -0.06],
      [9, 0, -1.57, -0.19],
      [-9, -14.1, -0.2, -0.28],
      [-9.88, -19.47, -0.252, -0.72],
      [15.86, -19.46, -0.984, -0.156],
      [20.44, -10.27, -0.73, -0.59],
      [19.64, 10, -1.68, -0.52],
      [-1, -17, 0, -0.64],
    ]) {
      w.player.teleport([x, 0, z], yaw, pitch)
      bypass = false
      w.draw(0)
      const a = read(0, 0, width, height)
      const skip = reefs.filter((r) => !r.visible).length
      bypass = true
      w.draw(0)
      shore.push({ x, z, skip, ...compare(a, read(0, 0, width, height)) })
    }
    w.beforeRender = draw
    // Observe the north cornice with no simulation time advancing. Allow
    // history to settle, then compare consecutive frames over all eight phases.
    prefs.temporal = true
    w.player.teleport([4, 0, -18.3], 2.72, 0.48)
    for (let i = 0; i < 24; i++) w.draw(0)
    const cornice = () => read(width / 4, Math.floor(height * 0.58), width / 2, Math.floor(height * 0.18))
    let previous = cornice()
    const changes = []
    for (let i = 0; i < 8; i++) {
      w.draw(0)
      const frame = cornice()
      changes.push(compare(previous, frame))
      previous = frame
    }
    const temporal = w.pipeline.temporal && w.pipeline.linearHDR
    const error = gl.getError()
    const lost = gl.isContextLost()
    w.dispose()
    return { rows, facingSea, changes, temporal, error, lost, shore }
  })

  assert.deepEqual(errors, [])
  assert.ok(
    result.shore.some((v) => v.skip > 0),
    'Seawall did not cull hidden reefs',
  )
  for (const v of result.shore)
    assert.ok(v.mean < 0.01 && v.fraction < 0.0001, 'Seawall hid a visible rock ' + JSON.stringify(v))
  console.log(
    'Seawall visibility verified at',
    result.shore.length,
    'viewpoints, worst RGB delta',
    Math.max(...result.shore.map((v) => v.mean)),
  )
  assert.equal(result.lost, false, 'WebGL context lost')
  assert.equal(result.error, 0, 'WebGL reported an error')
  for (const { name, on, off, signal, crossing } of result.rows) {
    assert.equal(on, 1, name + ' culled a visible reflection')
    assert.equal(off, 0, name + ' ignored the reflection toggle')
    assert.ok(
      signal.mean > 4 && signal.fraction > 0.05,
      name + ' lost the reflected image ' + JSON.stringify(signal),
    )
    if (crossing !== null) {
      assert.ok(crossing < signal.mean * 0.55, name + ' popped at the old boundary, RGB delta ' + crossing)
    }
  }
  assert.equal(result.facingSea, 0, 'Reflection pass still active with all receivers out of view')
  const mean = Math.max(...result.changes.map((d) => d.mean))
  const fraction = Math.max(...result.changes.map((d) => d.fraction))
  assert.ok(mean < 3 && fraction < 0.01, 'Frozen cornice flickered ' + JSON.stringify({ mean, fraction }))
  console.log(
    'Visible reflections passed at',
    result.rows.length,
    'viewpoints, including four boundary crossings',
  )
  console.log('Facing sea culled the mirror. Frozen cornice', {
    temporal: result.temporal,
    worstMeanRGB: mean.toFixed(3),
    over16Percent: (fraction * 100).toFixed(3),
  })
} finally {
  await browser.close()
}
