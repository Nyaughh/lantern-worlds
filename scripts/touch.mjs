import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { gamePage } from './game-page.mjs'

const url = new URL(process.env.SMOKE_URL || 'http://127.0.0.1:5173/')
url.searchParams.set('bench', '1')
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--mute-audio'] })
try {
  for (const [map, width, height] of [
    ['hall', 393, 852],
    ['shrine', 844, 390],
  ]) {
    const page = await gamePage(browser, {
      viewport: { width, height },
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
    })
    page.setDefaultTimeout(15000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.addInitScript(() => {
      window.switches = []
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        const b = this.buffer
        if (b?.numberOfChannels === 1 && Math.abs(b.duration - 0.089) < 0.0001) {
          const samples = b.getChannelData(0)
          window.switches.push(Math.max(...samples.map(Math.abs)))
        }
        return start.apply(this, args)
      }
    })
    url.searchParams.set('map', map)
    await page.goto(url.href)
    await page.waitForFunction(
      () => window.benchmark?.ready && !document.body.classList.contains('loading'),
    )
    await page.keyboard.press('m')
    await page.tap('#back')
    await page.tap('#enter')
    await page.waitForSelector('#jump')
    const station = map === 'hall'
    assert.equal(await page.isVisible('#torch'), station)
    const cdp = await page.context().newCDPSession(page)
    const points = []
    const dispatch = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points })
    const down = async (x, y) => {
      points.push({ id: points.length + 1, x, y })
      await dispatch('touchStart')
    }
    const press = async (id) => {
      const rect = await page.locator(id).boundingBox()
      await down(rect.x + rect.width / 2, rect.y + rect.height / 2)
    }
    const z = await page.evaluate(() => window.w.player.position.z)
    await down(80, height * 0.68)
    points[0].y -= 80
    await dispatch('touchMove')
    await page.waitForFunction((start) => window.w.player.position.z < start - 0.06, z)
    const yaw = await page.evaluate(() => window.w.player.yaw)
    await down(width * 0.66, height * 0.34)
    points[1].x += 24
    await dispatch('touchMove')
    await page.waitForFunction((start) => Math.abs(window.w.player.yaw - start) > 0.005, yaw)
    await press('#jump')
    await page.waitForFunction(() => !window.w.player.grounded && window.w.player.position.y > 0.08, null, {
      timeout: 2000,
    })
    if (station) {
      await press('#torch')
      assert.equal(await page.evaluate(() => window.station.lamp.value), 1)
    }
    const moving = await page.evaluate(() => window.w.player.position.z)
    await page.waitForFunction((start) => window.w.player.position.z < start - 0.15, moving)
    points.length = 0
    await dispatch('touchEnd')
    await page.waitForFunction(() => !document.querySelector('#hud .held'))
    if (station) {
      assert.equal(await page.getAttribute('#torch', 'aria-pressed'), 'true')
      await page.tap('#torch')
      assert.equal(await page.evaluate(() => window.station.lamp.value), 0)
      await page.keyboard.press('f')
      assert.equal(await page.getAttribute('#torch', 'aria-pressed'), 'true')
      const levels = await page.evaluate(() => window.switches)
      assert.equal(levels.length, 3)
      assert.notEqual(levels[0], levels[1])
      assert.ok(levels.every((x) => x > 0 && x < 0.3))
      await page.tap('#pause')
      await page.tap('#mute')
      await page.tap('#resume')
      await page.tap('#torch')
      assert.equal(await page.evaluate(() => window.switches.length), 3)
      assert.equal(await page.evaluate(() => window.station.lamp.value), 0)
    } else {
      await page.keyboard.press('f')
      assert.equal(await page.evaluate(() => window.trail.lamp.value), 0)
      assert.equal(await page.evaluate(() => window.switches.length), 0)
      assert.doesNotMatch(await page.locator('#bindings').textContent(), /torch|flashlight/i)
    }
    assert.deepEqual(errors, [])
    console.log(map, 'multitouch movement, look, jump and torch checks passed')
    await page.close()
  }
} finally {
  await browser.close()
}
