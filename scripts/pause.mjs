// Run with the dev server active, or set SMOKE_URL to another build of the journey.
//   node scripts/pause.mjs
// All pointer lock events are simulated by default. To exercise Chrome's
// native exit in the final case, opt in with --native-lock. This can move
// the system cursor even if the browser is headless.
import { strict as assert } from 'node:assert'
import { chromium } from 'playwright'
import { gamePage } from './game-page.mjs'

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--ignore-gpu-blocklist'],
})
const url = process.env.SMOKE_URL || 'http://127.0.0.1:5173/'
const errors = []
let page

async function enter({ reducedMotion = 'no-preference', nativeLock = false } = {}) {
  page = await gamePage(browser, { viewport: { width: 960, height: 600 }, reducedMotion, nativeLock })
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(20000)
  await page.goto(url)
  await page.waitForSelector('body:not(.loading) #enter:enabled')
  await page.evaluate((mock) => {
    const menu = document.querySelector('#menu')
    const log = (window.pauseLog = [])
    const mark = (name) => log.push({ name, time: Math.round(performance.now()) })
    // Observe every change, including a close followed by a reopen in one task.
    new MutationObserver((changes) => {
      for (const change of changes) mark(change.oldValue == null ? 'open' : 'close')
    }).observe(menu, { attributes: true, attributeOldValue: true, attributeFilter: ['open'] })
    menu.addEventListener('cancel', () => mark('cancel'), true)
    let held = false
    for (const type of ['keydown', 'keyup'])
      window.addEventListener(
        type,
        (e) => {
          if (e.code !== 'Escape') return
          held = type === 'keydown'
          mark(e.repeat ? 'repeat' : type)
        },
        true,
      )
    document.addEventListener('pointerlockchange', () =>
      mark(document.pointerLockElement ? 'lock' : 'loss'),
    )

    if (!mock) return
    const canvas = document.querySelector('#view')
    let lock = null
    Object.defineProperty(document, 'pointerLockElement', { get: () => lock })
    const notify = () => document.dispatchEvent(new Event('pointerlockchange'))
    document.exitPointerLock = () => {
      if (!lock) return
      lock = null
      notify()
    }
    // Start in drag mode. Later, emulate a browser that immediately releases
    // any newly acquired pointer lock if Escape is still held.
    canvas.requestPointerLock = undefined
    window.allowLock = () => {
      canvas.requestPointerLock = async () => {
        lock = canvas
        notify()
        if (held) setTimeout(() => document.exitPointerLock(), 0)
      }
    }
  }, !nativeLock)
  await page.click('#enter')
  await page.waitForSelector('body.play', { state: 'attached' })
}

async function paused(screen = 'pause') {
  const state = await page.evaluate(() => {
    const menu = document.querySelector('#menu')
    return [menu.open, menu.dataset.screen, document.body.classList.contains('play')]
  })
  assert.deepEqual(state, [true, screen, false], 'Expected a stable ' + screen + ' menu')
}

async function resumed(label, timing) {
  await page.waitForFunction(
    () =>
      document.body.classList.contains('play') &&
      !document.querySelector('#menu').open &&
      getComputedStyle(document.querySelector('#viewport')).filter === 'none',
    undefined,
    { timeout: 4000 },
  )
  // Allow late lock-change and dialog events to run before accepting a resume.
  await page.waitForTimeout(120)
  const log = await page.evaluate(() => window.pauseLog.splice(0))
  const changes = log.map((e) => e.name).filter((s) => s === 'open' || s === 'close')
  assert.deepEqual(changes, ['open', 'close'], label + ' ' + JSON.stringify(log))
  if (timing) {
    const start = log.findLast((e) => e.name === 'keydown')
    const elapsed = log.find((e) => e.name === 'close').time - start.time
    assert.ok(timing === 'instant' ? elapsed < 250 : elapsed >= 250, label + ' ' + elapsed + ' ms')
    label += ' (' + elapsed + ' ms)'
  }
  console.log('Passed', label)
  return log
}

async function holdEscape() {
  await page.keyboard.down('Escape')
  await page.keyboard.down('Escape') // Playwright sets KeyboardEvent.repeat on subsequent downs.
  await page.keyboard.up('Escape')
}

async function settledPause() {
  await page.waitForFunction(() =>
    getComputedStyle(document.querySelector('#viewport')).filter.includes('grayscale(1)'),
  )
}

// A cut-off stroke shows as a vertical stripe over a bright scene. The paint
// must run out at different positions and leave clear space before each edge.
async function checkInk() {
  const bounds = await page.evaluate(() =>
    ['wash', 'bristles'].map((id) => {
      const canvas = document.getElementById(id)
      const { width, height } = canvas
      const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data
      const tips = []
      for (let y = 0; y < height; y += 4) {
        let x = width - 1
        while (x > 0 && pixels[(y * width + x) * 4 + 3] < 24) x--
        if (x) tips.push(x)
      }
      return { id, width, min: Math.min(...tips), max: Math.max(...tips), rows: tips.length }
    }),
  )
  for (const { id, width, min, max, rows } of bounds) {
    assert.ok(rows > 25, id + ' layer is empty')
    assert.ok(max < width * 0.99, id + ' is cut off')
    assert.ok(max - min > width * 0.1, id + ' has a straight edge')
  }
  console.log('Passed transparent, irregular ink edges')
}

async function lockCanvas() {
  if (!(await page.evaluate(() => !!document.pointerLockElement))) await page.click('#view')
  assert.ok(await page.evaluate(() => document.pointerLockElement === document.querySelector('#view')))
}

try {
  await enter()
  await page.keyboard.down('Escape')
  await paused()
  await page.keyboard.down('Escape')
  await page.keyboard.up('Escape')
  await paused()
  await settledPause()
  await checkInk()
  await holdEscape()
  const first = await resumed('Unlocked Escape and auto-repeat in both directions', 'animated')
  assert.equal(first.filter((e) => e.name === 'repeat').length, 2)

  await page.keyboard.press('p')
  await page.click('#settings-pause')
  await paused('settings')
  await holdEscape()
  await paused()
  await page.click('#resume')
  await resumed('Settings Back consumes one Escape, pointer Resume')

  await page.keyboard.press('p')
  await paused()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await resumed('Rapid second press during the closing animation')

  await page.evaluate(() => window.allowLock())
  await lockCanvas()
  await page.keyboard.down('Escape')
  await page.evaluate(() => document.exitPointerLock())
  await page.keyboard.down('Escape')
  await page.keyboard.up('Escape')
  await paused()
  await page.keyboard.down('Escape')
  await page.waitForSelector('body.play', { state: 'attached', timeout: 3000 })
  assert.equal(await page.evaluate(() => !!document.pointerLockElement), false, 'Escape must defer lock')
  await page.keyboard.down('Escape')
  await page.keyboard.up('Escape')
  await resumed('Keydown before unlock, held Escape through resume and lock cutoff')

  await page.keyboard.press('w')
  assert.ok(
    await page.evaluate(() => !!document.pointerLockElement),
    'First movement should reacquire lock',
  )
  await page.evaluate(() => {
    document.exitPointerLock()
    document.dispatchEvent(new Event('pointerlockchange'))
    // Some browsers forward a cancellation for the very Escape that unlocked.
    document.querySelector('#menu').dispatchEvent(new Event('cancel', { cancelable: true }))
  })
  await page.keyboard.up('Escape')
  await paused()
  await settledPause()
  await page.keyboard.press('Escape')
  await resumed('Unlock before keyup, duplicate loss and same-turn dialog cancel')

  await page.keyboard.press('p')
  await paused()
  await settledPause()
  const native = await page.evaluate(() => {
    const menu = document.querySelector('#menu')
    if (menu.requestClose) menu.requestClose()
    else menu.dispatchEvent(new Event('cancel', { cancelable: true }))
    return !!menu.requestClose
  })
  const cancel = await resumed(native ? 'Native dialog requestClose' : 'Dialog cancel fallback')
  assert.ok(cancel.some((e) => e.name === 'cancel'))
  await page.close()

  const nativeLock = process.argv.includes('--native-lock')
  await enter({ reducedMotion: 'reduce', nativeLock })
  if (!nativeLock) {
    await page.evaluate(() => window.allowLock())
    await lockCanvas()
  }
  // The element can be assigned before pointerlockchange runs. Wait for the
  // actual acquisition event before asking Chrome to release the pointer.
  const locked = await page
    .waitForFunction(
      () => !!document.pointerLockElement && window.pauseLog.some((e) => e.name === 'lock'),
      undefined,
      { timeout: 2000 },
    )
    .then(
      () => true,
      () => false,
    )
  if (locked) {
    await page.evaluate(() => document.exitPointerLock())
    await page.waitForSelector('#menu[open]')
  } else {
    assert.ok(nativeLock, 'Simulated pointer lock should always succeed')
    console.warn('Native lock unavailable. Using drag mode for reduced motion.')
    await page.keyboard.press('Escape')
  }
  await paused()
  await holdEscape()
  const mode = nativeLock ? 'Real' : 'Simulated'
  await resumed(locked ? mode + ' pointer lock loss, reduced motion' : 'Reduced motion', 'instant')
  assert.deepEqual(errors, [])
} catch (error) {
  if (page && !page.isClosed()) console.error(await page.evaluate(() => window.pauseLog).catch(() => []))
  if (errors.length) console.error(errors)
  throw error
} finally {
  await browser.close()
}
