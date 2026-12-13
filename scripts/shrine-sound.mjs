// Run with the dev server up, or pass --offline after building the standalone demo.
import { strict as assert } from 'node:assert'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { gamePage } from './game-page.mjs'

const url = new URL(
  process.argv.includes('--offline')
    ? pathToFileURL('offline/lantern.html').href
    : process.env.SMOKE_URL || 'http://127.0.0.1:5173/',
)
url.searchParams.set('map', 'ridge')
url.searchParams.set('bench', '1')
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await gamePage(browser, { viewport: { width: 640, height: 400 } })
  if (url.protocol === 'file:') await page.context().setOffline(true)
  await page.goto(url.href)
  await page.waitForFunction(() => window.trail?.offering)
  const result = await page.evaluate(async () => {
    const { w, sound, offering } = window.trail
    // Advance the actual animation by hand, leaving enough time between
    // contacts to measure its output independently of the browser frame rate.
    w.stop()
    w.player.teleport([0, 1.05, -19.7], 0, 0)
    w.draw(0)
    if (!w.focus) throw Error('No interaction by the offering box')
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
    const connect = AudioNode.prototype.connect
    let meter
    AudioNode.prototype.connect = function (...args) {
      if (args[0] === this.context.destination) {
        meter = this.context.createAnalyser()
        meter.fftSize = 4096
        connect.call(this, meter)
      }
      return connect.apply(this, args)
    }
    await sound.unlock()
    AudioNode.prototype.connect = connect
    const samples = new Float32Array(meter.fftSize)
    const peak = () => {
      meter.getFloatTimeDomainData(samples)
      return Math.max(...samples.map(Math.abs))
    }
    const events = []
    const contact = sound.shrine.bind(sound)
    sound.shrine = (cue) => {
      events.push(cue)
      contact(cue)
    }
    const peaks = []
    w.focus.use()
    const nextContact = () => {
      const count = events.length
      for (let frame = 0; frame < 60 * 20 && offering.active; frame++) {
        offering.update(1 / 60)
        if (events.length > count) return true
      }
      return false
    }
    while (nextContact()) {
      let level = 0
      for (let j = 0; j < 15; j++) {
        await wait(14)
        level = Math.max(level, peak())
      }
      peaks.push(level)
      await wait(events.at(-1) === 'shake' ? 1000 : 340)
    }
    offering.cancel()
    sound.volume = 0
    await wait(440)
    w.focus.use()
    nextContact()
    await wait(80)
    const muted = peak()
    offering.cancel()
    sound.dispose()
    return { events, peaks, muted }
  })
  assert.deepEqual(result.events, ['coin', 'shake', 'bow', 'bow', 'clap', 'clap', 'bow', 'coin'])
  for (const [i, peak] of result.peaks.entries()) {
    assert.ok(
      peak > (result.events[i] === 'bow' ? 0.021 : 0.05) && peak < 1,
      result.events[i] + ' output peak ' + peak,
    )
  }
  assert.ok(result.muted < 0.000001, 'A muted offering leaked sound')
  console.log(
    'Offering output peaks',
    result.peaks.map((n) => n.toFixed(3)),
    'muted',
    result.muted,
  )
} finally {
  await browser.close()
}
