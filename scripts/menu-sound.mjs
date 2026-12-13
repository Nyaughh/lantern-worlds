// node scripts/menu-sound.mjs [--offline]   or set SMOKE_URL to a running build.
// Tap each Web Audio output before it reaches the device. No microphone,
// changes to system volume, or application-specific debug hooks are needed.
import { strict as assert } from 'node:assert'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { gamePage } from './game-page.mjs'

const offline = process.argv.includes('--offline')
const url = offline
  ? pathToFileURL('offline/lantern.html').href
  : process.env.SMOKE_URL || 'http://127.0.0.1:5173/'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu'],
})
const page = await gamePage(browser, {
  viewport: { width: 960, height: 600 },
  reducedMotion: 'no-preference',
})
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.setDefaultTimeout(20000)

async function arm() {
  // The analyser retains the last 4096 samples. Wait for the preceding cue
  // and its entire tail to disappear before opening a new measurement window.
  await page.waitForFunction(
    () => {
      const ui = window.meters[1]
      return !ui || performance.now() - ui.last > 140
    },
    undefined,
    { timeout: 4000 },
  )
  await page.evaluate(() => {
    const ui = window.meters[1]
    if (ui) ui.peak = ui.pausedPeak = ui.starts = 0
  })
}

async function cue(label, action, audible = true) {
  await arm()
  await action()
  if (audible) {
    await page
      .waitForFunction(() => window.meters[1]?.pausedPeak > 0.00001, undefined, { timeout: 2400 })
      .catch((e) => {
        throw new Error(label + ' produced no UI audio while the game was suspended', { cause: e })
      })
  }
  // Capture the full brush stroke, particularly the late peak of the reverse sweep.
  await page.waitForTimeout(label === 'Pause' || label === 'Resume' ? 520 : audible ? 110 : 280)
  const [game, ui] = await page.evaluate(() =>
    window.meters.map(({ context, peak, starts }) => ({ state: context.state, peak, starts })),
  )
  if (label !== 'Resume') assert.equal(game.state, 'suspended', label + ' resumed game audio')
  if (!audible) assert.ok(ui.peak < 0.000001, label + ' leaked a cue')
  console.log(label, 'UI peak', ui.peak.toFixed(6))
  return ui
}

try {
  await page.addInitScript(() => {
    const meters = (window.meters = [])
    // A cue plays one rendered buffer. Count starts as well as checking PCM,
    // since two simultaneous attacks can look like one loud attack.
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      const meter = meters.find((m) => m.context === this.context)
      if (meter) meter.starts++
      return start.apply(this, args)
    }
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (...args) {
      const context = this.context
      if (args[0] === context.destination && context instanceof AudioContext) {
        let meter = meters.find((m) => m.context === context)
        if (!meter) {
          const analyser = context.createAnalyser()
          analyser.fftSize = 4096
          const samples = new Float32Array(analyser.fftSize)
          meter = { context, analyser, starts: 0, peak: 0, pausedPeak: 0, last: performance.now() }
          meters.push(meter)
          if (meters.length === 1) {
            meter.earlyResume = false
            context.addEventListener('statechange', () => {
              if (context.state === 'running' && document.querySelector('#menu')?.open)
                meter.earlyResume = true
            })
          }
          setInterval(() => {
            if (context.state !== 'running') return
            analyser.getFloatTimeDomainData(samples)
            let peak = 0
            for (const value of samples) peak = Math.max(peak, Math.abs(value))
            if (peak > 0.000001) meter.last = performance.now()
            meter.peak = Math.max(meter.peak, peak)
            if (meters[0].context.state === 'suspended' && document.querySelector('#menu')?.open)
              meter.pausedPeak = Math.max(meter.pausedPeak, peak)
          }, 12)
        }
        connect.call(this, meter.analyser)
      }
      return connect.apply(this, args)
    }
  })
  if (offline) await page.context().setOffline(true)
  await page.goto(url)
  await page.click('body:not(.loading) #enter:enabled')
  await page.waitForFunction(() => window.meters[0]?.peak > 0.00001)
  const keys = page.keyboard
  const down = () => keys.press('ArrowDown')
  const opening = await cue('Pause', () => keys.down('Escape'))
  assert.equal(opening.starts, 1, 'Escape must play a single opening cue')
  await page.waitForSelector('#menu[open][data-screen=pause]')
  // Holding Escape past the entire sound isolates any extra cue from the first.
  const repeat = await cue(
    'Repeated Escape',
    async () => {
      await keys.down('Escape')
      await keys.down('Escape')
      await keys.up('Escape')
    },
    false,
  )
  assert.equal(repeat.starts, 0, 'Held Escape restarted a cue')
  await page.waitForSelector('#menu[open][data-screen=pause]')
  const normal = await cue('Move at 80%', down)
  assert.ok(opening.peak < normal.peak, 'Pause brush must stay softer than menu navigation')
  await arm()
  await down()
  await page.waitForSelector('#settings-pause.active')
  await page.waitForTimeout(160)
  await cue('Select settings', () => keys.press('Enter'))
  await page.click('#play-tab')
  await page.locator('#volume').fill('12')
  await page.waitForTimeout(200)
  await cue('Back', () => keys.press('Escape'))
  await page.waitForSelector('#menu[open][data-screen=pause]')
  const quiet = await cue('Move at 12%', down)
  assert.ok(quiet.peak < normal.peak * 0.5, 'Lower volume should attenuate the same cue')
  await page.click('#mute')
  assert.equal(await page.inputValue('#volume'), '0')
  await cue('Muted movement', () => keys.press('ArrowUp'), false)
  await page.click('#mute')
  assert.equal(await page.inputValue('#volume'), '12')
  await page.waitForTimeout(180)
  await cue('Unmuted movement', down)
  const resume = await cue('Resume', async () => {
    await keys.down('Escape')
    await keys.down('Escape')
    await keys.up('Escape')
  })
  assert.equal(resume.starts, 1, 'Held Escape must play a single resume cue')
  assert.ok(resume.peak < quiet.peak, 'Resume brush must stay softer than menu navigation')
  await page.waitForFunction(
    () => document.body.classList.contains('play') && window.meters[0].context.state === 'running',
  )
  assert.equal(await page.evaluate(() => window.meters[0].earlyResume), false, 'Game resumed during fade')
  assert.equal(await page.evaluate(() => window.meters.length), 2)
  assert.deepEqual(errors, [])
} catch (error) {
  console.error(
    errors,
    await page
      .evaluate(() =>
        window.meters?.map(({ context, peak, pausedPeak }) => ({ state: context.state, peak, pausedPeak })),
      )
      .catch(() => []),
  )
  throw error
} finally {
  await browser.close()
}
