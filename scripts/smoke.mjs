import { strict as assert } from 'node:assert'
import { chromium } from 'playwright'
import { gamePage } from './game-page.mjs'
import { pathToFileURL } from 'node:url'

const offline = process.argv.includes('--offline')
const base = offline
  ? pathToFileURL('offline/lantern.html').href
  : process.env.SMOKE_URL || 'http://127.0.0.1:5173/'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu'],
})
const errors = []
const pages = []
async function visit(touch = false, bench = false) {
  const p = await gamePage(browser, {
    viewport: touch ? { width: 393, height: 852 } : { width: 1280, height: 720 },
    isMobile: touch,
    hasTouch: touch,
  })
  pages.push(p)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 550))
  })
  p.setDefaultTimeout(16000)
  await p.addInitScript(() => {
    // Observe the actual output of the game's mixer without using the microphone.
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (...args) {
      if (args[0] === this.context.destination && !window.meter) {
        const m = (window.meter = this.context.createAnalyser())
        connect.call(this, m)
        window.peak = 0
        const values = new Float32Array(m.fftSize)
        setInterval(() => {
          m.getFloatTimeDomainData(values)
          for (let x of values) window.peak = Math.max(window.peak, Math.abs(x))
        }, 20)
      }
      return connect.apply(this, args)
    }
  })
  if (offline) await p.context().setOffline(true)
  const entry = new URL(base)
  entry.searchParams.set('map', 'hall')
  if (bench) entry.searchParams.set('bench', '1')
  await p.goto(entry.href)
  assert.equal(
    await p.evaluate(() => typeof HTMLCanvasElement.prototype.requestPointerLock),
    'undefined',
    'Automated pages must not capture the system pointer',
  )
  if (!bench)
    await p.waitForFunction(() => document.querySelector('#enter span')?.textContent.includes('to walk'))
  else await p.waitForFunction(() => window.benchmark?.ready)
  return p
}
try {
  const p = await visit()
  await p.click('#enter')
  await p.waitForSelector('body.play', { state: 'attached' })
  await p.keyboard.down('w')
  await p.waitForTimeout(765)
  await p.keyboard.press('Space')
  await p.waitForTimeout(620)
  await p.keyboard.up('w')
  await p.waitForFunction(() => window.peak > 0.005)
  console.log('Walk, jump and audio peak', await p.evaluate(() => window.peak))
  await p.keyboard.press('f')
  assert.equal(await p.evaluate(() => document.pointerLockElement), null)
  await p.keyboard.press('Escape')
  await p.waitForSelector('dialog[open]')
  await p.waitForFunction(() => window.meter.context.state === 'suspended')
  await p.waitForFunction(() =>
    getComputedStyle(document.querySelector('#viewport')).filter.includes('grayscale(1)'),
  )
  await p.click('#settings-pause')
  await p.selectOption('#quality', 'balanced')
  await p.check('#perf')
  await p.uncheck('#reflection')
  await p.click('#play-tab')
  await p.uncheck('#motion')
  await p.click('#back')
  await p.click('#resume')
  await p.waitForFunction(() => document.querySelector('#stats').textContent.includes('1024×576'))
  await p.waitForFunction(() => window.meter.context.state === 'running')
  await p.waitForFunction(() => getComputedStyle(document.querySelector('#viewport')).filter === 'none')
  const arrive = async (page, region) => {
    await page.waitForSelector('body.play[data-region=' + region + ']', { state: 'attached' })
    await page.waitForSelector('#shutter', { state: 'hidden' })
    assert.equal(await page.locator('#viewport canvas:not(#extended)').count(), 1)
    await page.waitForFunction(() => window.meter.context.state === 'running')
  }
  await p.keyboard.press('m')
  await p.waitForSelector('#atlas')
  assert.equal(await p.locator('#point-name').textContent(), 'Shrine approach')
  await p.keyboard.press('ArrowUp')
  assert.equal(await p.locator('#point-name').textContent(), 'Pagoda overlook')
  await p.keyboard.press('Enter')
  await arrive(p, 'pass')
  const firstCanvas = await p.locator('#view').elementHandle()
  await p.keyboard.press('m')
  await p.click('#pin-shrine')
  await p.click('#go')
  await arrive(p, 'pass')
  assert.ok(await firstCanvas.evaluate((c) => c.isConnected), 'Same-map travel should reuse the context')
  await p.keyboard.press('p')
  await p.hover('#map-pause')
  await p.keyboard.press('Escape')
  await p.waitForSelector('body.play', { state: 'attached' })
  await p.keyboard.press('p')
  await p.waitForTimeout(460)
  assert.ok(
    await p.locator('#resume').evaluate((e) => e.classList.contains('active')),
    'A stationary pointer moved the selection',
  )
  await p.keyboard.press('ArrowDown')
  await p.keyboard.press('Enter')
  await p.click('#pin-deck')
  await p.click('#go')
  await arrive(p, 'coast')
  assert.equal(await firstCanvas.evaluate((c) => c.isConnected), false)
  await p.keyboard.press('p')
  await p.click('#settings-pause')
  assert.equal(await p.inputValue('#quality'), 'balanced')
  assert.equal(await p.isChecked('#reflection'), false)
  await p.keyboard.press('Escape')
  await p.waitForSelector('#list')
  await p.keyboard.press('Escape')
  await p.waitForSelector('body.play', { state: 'attached' })
  await p.keyboard.press('m')
  await p.click('#go')
  await p.evaluate(() => window.dispatchEvent(new Event('blur')))
  await p.waitForSelector('body[data-region=pass]')
  await p.waitForSelector('#shutter', { state: 'hidden' })
  await p.waitForSelector('dialog[open][data-screen=pause]')
  await p.waitForFunction(() => window.meter.context.state === 'suspended')
  console.log('Travel interrupted by focus loss landed paused')
  await p.close()
  console.log('Monochrome pause, atlas, keyboard, map swaps, in-map travel and preferences passed')
  console.log('Pause, resize, reflection, motion, sound resume passed')
  const m = await visit(true)
  await m.tap('#enter')
  const cdp = await m.context().newCDPSession(m)
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  await touch('touchStart', [{ x: 85, y: 673, id: 1 }])
  await touch('touchMove', [{ x: 87, y: 550, id: 1 }])
  await m.waitForTimeout(1200)
  await touch('touchEnd', [])
  await m.tap('#jump')
  await m.waitForFunction(() => window.peak > 0.005)
  await m.tap('#torch')
  await m.tap('#pause')
  await m.waitForSelector('dialog[open]')
  await m.tap('#reset')
  await arrive(m, 'coast')
  await m.tap('#map-hud')
  await m.tap('#go')
  await arrive(m, 'pass')
  await m.tap('#pause')
  await m.tap('#controls-pause')
  await m.tap('#back')
  await m.tap('#home')
  await m.tap('#map-title')
  await m.tap('#go')
  await arrive(m, 'coast')
  await m.close()
  console.log('Touch walking, jump, torch, pause and reset passed')
  const q = await visit(false, true)
  const out = await q.evaluate(async () => {
    const { w, simulate } = window.station
    w.stop()
    w.controls.enabled = true
    const at = (x, z, yaw = -0.02) => {
      w.player.teleport([x, -1, z], yaw, 0)
      w.draw(0.015)
      return w.player.position.y
    }
    const samples = [at(-5.5, 8), at(-1, 8), at(-1, 7), at(3, 7), at(5, 7)]
    at(0, -17.52, -0.165)
    const ready = w.focus?.label
    w.focus?.use()
    w.draw(0.01)
    const zoom = w.camera.fov
    document.querySelector('#action').click()
    const gl = w.renderer.getContext()
    const err = gl.getError()
    w.onFrame = simulate
    w.dispose()
    return { samples, ready, zoom, err }
  })
  assert.deepEqual(out.samples, [0, -0.146, -0.29, -0.29, 0])
  assert.equal(out.ready, 'Look through viewer')
  assert.equal(out.zoom, 14)
  assert.equal(out.err, 0)
  console.log('Water depth, viewing scope, WebGL and disposal passed')
  await q.close()
  assert.deepEqual(errors, [])
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
