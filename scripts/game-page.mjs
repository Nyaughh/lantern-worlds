// Playwright uses virtual mouse input, but requesting pointer lock can still
// capture the system cursor. Use drag mode for all game pages by default.
// The pause test can install its own deterministic lock on a single canvas.
function isolatePointer() {
  Element.prototype.requestPointerLock = undefined
  Document.prototype.exitPointerLock = () => {}
}

export async function gamePage(browser, { nativeLock = false, ...options } = {}) {
  if (nativeLock && !process.argv.includes('--native-lock'))
    throw new Error('Native pointer lock requires --native-lock')
  const page = await browser.newPage(options)
  if (!nativeLock) {
    // Cover future navigations, popups and child frames before application
    // code runs, plus scripts that draw directly in the initial blank page.
    await page.context().addInitScript(isolatePointer)
    await page.evaluate(isolatePointer)
  }
  return page
}
