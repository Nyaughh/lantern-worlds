// Run against the dev server or set SMOKE_URL to the production build.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { gamePage } from './game-page.mjs'

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--mute-audio'] })
const base = process.env.SMOKE_URL || 'http://127.0.0.1:5173/'
try {
  for (const mobile of [false, true]) {
    const page = await gamePage(browser, {
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 },
      hasTouch: mobile,
      reducedMotion: mobile ? 'reduce' : 'no-preference',
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    const active = (group) => page.getAttribute('#' + group + '-picks [aria-pressed=true]', 'value')
    await page.goto(new URL('?time=dusk&weather=cloudy', base).href)
    await page.waitForSelector('body:not(.loading) #enter:enabled')
    await page.click('#settings-title')
    await page.click('#world-tab')
    assert.equal(await active('time'), 'dusk')
    assert.equal(await active('weather'), 'cloudy')
    await page.click('button[value=night]')
    await page.click('button[value=rain]')
    await page.check('#cycle')
    await page.click('#back')
    await page.click('#enter')
    await page.keyboard.press('t')
    await page.waitForSelector('#world-options')
    assert.ok(await page.isChecked('#cycle'))
    await page.click('button[value=dawn]')
    assert.equal(await page.isChecked('#cycle'), false)
    await page.keyboard.press('t')
    await page.waitForSelector('body.play')
    await page.keyboard.press('m')
    await page.click('[data-side=coast]')
    await page.click('#pin-hall')
    await page.click('#go')
    await page.waitForSelector('body.play[data-region=coast]:not(.travelling)')
    await page.keyboard.press('t')
    await page.waitForSelector('#world-options')
    assert.equal(await active('time'), 'dawn')
    assert.equal(await active('weather'), 'rain')
    await page.click('#play-tab')
    await page.click('#display-tab')
    await page.click('#back')
    await page.click('#resume')
    await page.waitForSelector('body.play')
    assert.deepEqual(errors, [])
    console.log('World settings and fast travel passed', mobile ? 'touch' : 'desktop')
    await page.close()
  }
} finally {
  await browser.close()
}
