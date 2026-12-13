// Run against the dev server, set SMOKE_URL for a preview, or use --offline
// after a build. The benchmark hook provides the world and the initial pose.
// All interactions go through the real browser input and application handlers.
import { strict as assert } from 'node:assert'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { gamePage } from './game-page.mjs'

const url = new URL(
  process.argv.includes('--offline')
    ? pathToFileURL('offline/lantern.html').href
    : process.env.SMOKE_URL || 'http://127.0.0.1:5173/',
)
url.searchParams.set('map', 'shrine')
url.searchParams.set('bench', '1')
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu'],
})

async function run(touch) {
  const page = await gamePage(browser, {
    viewport: touch ? { width: 393, height: 852 } : { width: 960, height: 540 },
    isMobile: touch,
    hasTouch: touch,
    reducedMotion: touch ? 'reduce' : 'no-preference',
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 600))
  })
  page.setDefaultTimeout(20000)
  const click = (selector) => (touch ? page.tap(selector) : page.click(selector))
  const press = () => (touch ? page.tap('#action') : page.keyboard.press('e'))
  const ready = () =>
    page.waitForFunction(
      () =>
        document.body.classList.contains('play') &&
        window.w.controls.enabled &&
        !window.trail.offering.active &&
        !document.querySelector('#action').hidden,
    )
  const cdp = touch ? await page.context().newCDPSession(page) : null
  async function walk(backward) {
    if (!touch) return page.keyboard.down(backward ? 's' : 'w')
    const gesture = (type, y) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: [{ id: 1, x: 83, y }],
      })
    await gesture('touchStart', 400)
    await gesture('touchMove', backward ? 485 : 315)
  }
  async function release(backward) {
    if (!touch) return page.keyboard.up(backward ? 's' : 'w')
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  try {
    if (url.protocol === 'file:') await page.context().setOffline(true)
    await page.goto(url.href)
    await page.waitForFunction(() => window.trail?.offering && !document.body.classList.contains('loading'))
    // Bench mode hides the title. A trip through the map restores its real
    // Play button so focus, audio unlock and controls start normally.
    await page.keyboard.press('m')
    await click('#back')
    await click('#enter')
    await page.waitForSelector('body.play', { state: 'attached' })
    assert.equal(await page.locator('#action').isVisible(), false, 'Offering available too far away')
    await page.evaluate(() => {
      const { w, gait } = window.trail
      w.player.teleport([0, 1.05, -19.7], 0, 0)
      gait.reset()
    })
    await ready()
    assert.equal(
      (await page.textContent('#action')).replace(/\s+/g, ' '),
      (touch ? 'Tap' : 'E') + ' · Make an offering',
    )
    assert.equal(await page.locator('#action svg, #action kbd').count(), 0)
    assert.equal(await page.evaluate(() => window.trail.prefs.movement), !touch)

    // Interrupt the first attempt while its props are visible, then return
    // to the same prompt and run another attempt all the way through.
    for (const interrupt of [true, false]) {
      await page.evaluate(() => {
        const { w } = window
        w.stop()
        window.startPose = {
          position: w.player.position.clone(),
          yaw: w.player.yaw,
          pitch: w.player.pitch,
          eye: w.camera.position.clone(),
        }
        window.offeringProps = []
        w.scene.traverse((node) => {
          if (!node.visible) window.offeringProps.push(node)
        })
      })
      await press()
      await page.waitForSelector('body.offering', { state: 'attached' })
      // Block further input immediately and allow the ink to finish fading.
      assert.ok(
        await page
          .locator('#action')
          .evaluate((el) => el.hidden && getComputedStyle(el).pointerEvents === 'none'),
      )
      await page.locator('#action').waitFor({ state: 'hidden', timeout: 1200 })
      // Put the duplicate input well inside the animation. A restart would
      // now lengthen the measured sequence and fail the duration check.
      const advance = interrupt ? 0 : 12
      await page.evaluate((n) => {
        for (let i = 0; i < n; i++) window.w.draw(1 / 20)
      }, advance)
      if (touch) {
        assert.equal(await page.locator('#jump').isVisible(), false)
        assert.equal(await page.locator('#torch').isVisible(), false)
        await page.touchscreen.tap(280, 360)
      } else {
        await page.keyboard.press('e')
        await page.keyboard.press('Space')
        await page.keyboard.down('c')
        await page.keyboard.press('f')
      }
      // Keep the interruption a tap-only sequence. Exercise a held swipe
      // through the entire replay, including the return to normal input.
      if (!interrupt) await walk(false)
      const result = await page.evaluate(
        async ({ interrupt, advance }) => {
          const { w, offering, lamp, prefs } = window.trail
          const { camera, player, controls } = w
          const { position: start, yaw, pitch, eye: initial } = window.startPose
          let cameraOrigin,
            rotation,
            movement = 0,
            turn = 0,
            seen = false
          let frame = advance
          // Exercise the full simulation and render path at a known frame step.
          while (offering.active && frame < 360) {
            if (!controls.frozen || controls.enabled || prefs.crouching || lamp.value)
              throw Error('Controls remained active during the offering')
            w.draw(1 / 20)
            frame++
            if (!player.position.equals(start) || player.yaw !== yaw || player.pitch !== pitch)
              throw Error('The offering moved the player')
            if (!offering.active) break
            if (frame === 28) {
              const focus = w.pipeline.closeUp.value
              if (prefs.movement && w.budget.scale >= 0.78 ? focus < 0.95 : focus !== 0)
                throw Error('Unexpected close focus at coin presentation: ' + focus)
            }
            if (!camera.position.toArray().concat(camera.quaternion.toArray()).every(Number.isFinite))
              throw Error('Invalid offering camera')
            cameraOrigin ??= camera.position.clone()
            rotation ??= camera.quaternion.clone()
            movement = Math.max(movement, camera.position.distanceTo(cameraOrigin))
            turn = Math.max(turn, camera.quaternion.angleTo(rotation))
            seen ||= window.offeringProps.some((node) => node.visible)
            if (interrupt && seen) break
            if (frame % 4 === 0) await new Promise(requestAnimationFrame)
          }
          return {
            seen,
            movement,
            turn,
            active: offering.active,
            seconds: frame / 20,
            restored: camera.position.distanceTo(initial),
            z: start.z,
          }
        },
        { interrupt, advance },
      )
      if (!interrupt) await release(false)
      if (!touch) await page.keyboard.up('c')
      assert.ok(result.seen, 'No first-person props appeared')
      assert.equal(result.active, interrupt)
      if (interrupt) {
        if (touch) await page.tap('#pause')
        else await page.keyboard.press('Escape')
        await page.waitForSelector('#menu[open][data-screen=pause]')
        assert.ok(await page.evaluate(() => !window.trail.offering.active && !window.w.controls.enabled))
        await click('#resume')
      } else {
        assert.ok(Math.abs(result.seconds - 12.85) < 0.15, 'Unexpected duration ' + result.seconds)
        if (touch)
          assert.ok(result.movement < 0.001 && result.turn < 0.001, 'Reduced motion moved the view')
        else assert.ok(result.movement > 0.1 && result.turn > 0.1, 'The animated view stayed still')
        assert.ok(result.restored < 0.1, 'Camera did not return to the player')
        await page.evaluate(() => window.w.start())
      }
      await ready()
      assert.ok(
        await page.evaluate(
          () =>
            !window.w.controls.frozen &&
            window.w.pipeline.closeUp.value === 0 &&
            !document.body.classList.contains('offering') &&
            window.offeringProps.every((node) => !node.visible),
        ),
        'Incomplete cleanup',
      )
      if (!interrupt) {
        if (touch) assert.ok(await page.locator('#jump').isVisible())
        await walk(true)
        await page.waitForFunction((z) => window.w.player.position.z > z + 0.35, result.z)
        await release(true)
      }
    }
    const gl = await page.evaluate(() => {
      const context = window.w.renderer.getContext()
      return [context.isContextLost(), context.getError()]
    })
    assert.deepEqual(gl, [false, 0])
    assert.deepEqual(errors, [])
    console.log(
      touch ? 'Touch with reduced motion' : 'Desktop with E',
      'passed interruption, replay, camera and movement checks',
    )
  } finally {
    if (errors.length) console.error(errors)
    await page.close()
  }
}
try {
  await run(false)
  await run(true)
} finally {
  await browser.close()
}
