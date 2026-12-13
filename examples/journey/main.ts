import { Vector3 } from 'three'
import {
  MapDirector,
  PauseEffect,
  Soundscape,
  MenuSound,
  type MenuCue,
  type Quality,
} from '@nyaughh/lantern'
import { advance, climate, lighting, phases, readConditions, skies } from '../climate.js'
import { precipitation, shelter } from './rain.js'
import { FieldSound } from './field-sound.js'
import { ink } from './ink.js'
import { Atlas, regions, sites, type Region, type Landmark } from './atlas.js'
import type { station } from '../tide/place.js'
import type { shrine } from './shrine.js'

type Station = Awaited<ReturnType<typeof station>>
type Scene = Station | Awaited<ReturnType<typeof shrine>>
type Panel = 'pause' | 'atlas' | 'settings' | 'controls'
const find = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const button = (id: string) => find<HTMLButtonElement>(id)
const input = (id: string) => find<HTMLInputElement>(id)
const title = find('title'),
  enter = button('enter'),
  action = button('action'),
  tip = find('tips')
const viewport = find('viewport'),
  menu = find<HTMLDialogElement>('menu'),
  output = find<HTMLCanvasElement>('extended')
const body = document.body,
  classes = body.classList
const touch = matchMedia('(pointer: coarse)').matches
const display = matchMedia('(dynamic-range: high)')
const query = new URLSearchParams(location.search)
const bench = query.has('bench')
const conditions = readConditions(query)
const fieldSound = new FieldSound()

// Observe unloaded animation frames in parallel with fetching the first map.
// A solid 60 FPS on a 60 Hz panel should keep full resolution. A 120+ Hz
// panel can benefit from reserving headroom for a fast turn instead.
let highRefresh = false
function measureDisplay() {
  let last = 0,
    hits = 0,
    samples = 0
  function measure(now: number) {
    if (last && now > last && now - last < 11.8) hits++
    last = now
    if (hits >= 5) highRefresh = true
    else if (++samples < 20) requestAnimationFrame(measure)
  }
  requestAnimationFrame(measure)
}
const opts = {
  volume: 0.8,
  reflections: true,
  exposure: 1,
  movement: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  temporal: true,
  shafts: true,
  sensitivity: 1,
  hdr: false,
  animate: !matchMedia('(prefers-reduced-motion: reduce)').matches,
}
let playing = false,
  started = false,
  transitioning = false,
  scope = false,
  ready = false,
  menuFromTitle = false
let hdrChange: Promise<void> | undefined
let pauseRequested = false
let audioStarted = false
let leaving: Animation | undefined
let cancelBlockedUntil = 0
let lockOnNextInput = false
const heldDuringFade = new Set<string>()
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
let panel: Panel = 'pause',
  timer = 0,
  arrivalTimer = 0,
  selected = 0,
  previousVolume = 0.8
const list = Array.from(find('list').querySelectorAll('button'))
const audio = new Soundscape()
const menuSound = new MenuSound()
menuSound.volume = opts.volume
function cue(name: MenuCue) {
  if (document.hidden || !document.hasFocus() || !opts.volume) return
  menuSound.unlock()
  menuSound.play(name)
}
const director = new MapDirector<Region, Scene>(viewport)
director.register('coast', async (canvas) => (await import('../tide/place.js')).station(canvas, audio))
director.register('pass', async (canvas) => (await import('./shrine.js')).shrine(canvas, audio))
const effect = new PauseEffect(viewport)
const atlas = new Atlas(
  (point) => void travel(point),
  () => cue('move'),
)
const get = () => director.active!
const current = () => director.id ?? 'pass'
const offering = () => {
  const game = director.active
  return game && 'offering' in game ? game.offering : undefined
}
const beginning = () => sites[current() === 'coast' ? 0 : 2]
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
const pauseHint = touch
  ? 'Drag on the left to walk and on the right to look.'
  : 'WASD   Walk     ·     Space   Jump     ·     T   World     ·     M   Fast travel     ·     Esc   Pause'
function hint(text: string, ms = 4400) {
  window.clearTimeout(timer)
  tip.textContent = text
  tip.classList.remove('fade')
  timer = window.setTimeout(() => tip.classList.add('fade'), ms)
}
function hideArrival() {
  clearTimeout(arrivalTimer)
  find('arrival').hidden = true
}
function announce(point: Landmark) {
  hideArrival()
  const banner = find('arrival')
  banner.querySelector('.print')!.textContent = regions[point.region].name
  banner.hidden = false
  arrivalTimer = window.setTimeout(hideArrival, 3100)
}
function identity() {
  const region = current(),
    meta = regions[region]
  body.dataset.region = region
  button('torch').hidden = region !== 'coast'
  button('torch').setAttribute('aria-pressed', String(get().lamp.value > 0))
  bindings()
  document.title = meta.name
  find('title').querySelector('.map-name')!.textContent = meta.name
  find('mirror-row').hidden = region === 'pass'
  director.canvas!.id = 'view'
  director.canvas!.setAttribute('aria-label', meta.name)
  director.canvas!.onclick = () => {
    if (!started && ready && !transitioning) play()
    else if (playing && !scope && !touch && !document.pointerLockElement) get().w.controls.lock()
  }
}
const setPrefs = (scene: Scene) => {
  const { w, prefs } = scene
  Object.assign(prefs, {
    exposure: opts.exposure,
    movement: opts.movement,
    reflections: opts.reflections,
    temporal: opts.temporal,
    shafts: opts.shafts,
  })
  w.controls.sensitivity = opts.sensitivity
}

function useScope(value: boolean) {
  if (current() !== 'coast') return
  const { w } = get()
  scope = value
  find('sight').hidden = !scope
  if (scope) {
    w.controls.enabled = false
    w.camera.fov = 14
    w.camera.updateProjectionMatrix()
    action.textContent = touch ? 'Tap to step back' : 'E   ·   Step back'
    action.hidden = false
  } else {
    w.controls.enabled = playing
    w.camera.fov = touch ? 74 : 63
    w.camera.updateProjectionMatrix()
    action.hidden = true
    if (playing) {
      director.canvas!.focus()
      w.controls.lock()
    }
  }
}
function install(game: Scene, region: Region) {
  const { w } = game
  w.budget.highRefresh = highRefresh
  setPrefs(game)
  if (region === 'coast')
    w.interact({
      position: new Vector3(0, 1.48, -19),
      distance: 2.22,
      label: 'Look through viewer',
      use: () => useScope(true),
    })
  if ('offering' in game) {
    game.offering.onChange = (active) => {
      w.controls.frozen = active
      game.prefs.crouching = false
      action.hidden = true
      classes.toggle('offering', active)
      if (active) {
        tip.textContent = ''
        hideArrival()
      } else if (playing) {
        director.canvas?.focus({ preventScroll: true })
        w.onFocus?.(w.focus)
      }
    }
  }
  w.onFocus = (target) => {
    if (scope || !playing || w.controls.frozen) return
    action.hidden = !target
    if (target) action.textContent = (touch ? 'Tap' : 'E') + '   ·   ' + target.label
  }
  const light = lighting(w)
  const coast = region === 'coast'
  const rain = precipitation(w, coast)
  if ('mirror' in game) game.mirror.exclude.add(rain)
  const render = w.beforeRender!
  w.beforeRender = (renderer, scene, camera) => {
    rain.visible = conditions.weather === 'rain'
    rain.geometry.instanceCount = w.budget.scale < 0.78 ? 4900 : 9200
    // Apply colors before the mirror is rendered. The map sets its own shaft power.
    light(conditions)
    render(renderer, scene, camera)
    w.pipeline.shafts.value *= 1 - 0.93 * climate.cloudCover.value
  }
  w.onPause = () => pause()
  const intervals: number[] = []
  const stats = find('stats')
  let adapter: string | undefined
  let frameCount = 0,
    firstFrames = 0,
    epoch = 0
  w.onFrame = (dt) => {
    if (playing) {
      advance(conditions, dt)
      if (conditions.weather === 'rain')
        fieldSound.mix(opts.volume, shelter(coast, w.player.position.x, w.player.position.z))
    }
    if (scope && region === 'coast') {
      w.camera.position.set(0.078, 1.79, -19.46)
      w.camera.rotation.set(0.182, -0.164, 0, 'YXZ')
    } else game.simulate(dt)
    // Let Adaptive observe a settled scene before freezing the title.
    if (!started && !bench && ++firstFrames > 24) w.stop()
    if (dt === 0) {
      epoch = performance.now()
      frameCount = 0
      intervals.length = 0
    } else {
      frameCount++
      if (!stats.hidden && playing) intervals.push(dt * 1000)
    }
    const span = performance.now() - epoch
    if (span > 600) {
      if (intervals.length && !stats.hidden && playing) {
        const s = w.stats()
        // Query the adapter only when the player enables diagnostics.
        if (adapter === undefined) {
          const gl = w.renderer.getContext()
          const ext = gl.getExtension('WEBGL_debug_renderer_info')
          const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''
          adapter = name.replace(/^ANGLE\s*\([^,]*,\s*/i, '').split(/\s*\(0x| Direct3D|, /i)[0]
        }
        intervals.sort((a, b) => a - b)
        const p95 = intervals[Math.ceil(intervals.length * 0.95) - 1]
        stats.textContent =
          Math.round((frameCount * 1000) / span) +
          ' fps · ' +
          p95.toFixed(1) +
          ' ms p95 · ' +
          s.width +
          '×' +
          s.height +
          ' · ' +
          s.draws +
          ' calls · ' +
          (w.pipeline.hdrActive ? 'HDR' : 'SDR') +
          (adapter ? '\n' + adapter : '')
      }
      intervals.length = 0
      frameCount = 0
      epoch = performance.now()
    }
  }
}
async function load(point: Landmark) {
  if (hdrChange) await hdrChange
  const same = director.id === point.region
  const game = await director.travel(point.region, point, (g) => {
    g.lamp.value = 0
    g.gait.reset()
    if (!same) install(g, point.region)
  })
  identity()
  if (opts.hdr && !game.w.pipeline.hdrActive) await changeHDR(true)
  if (bench && point.region === 'coast') (await import('../tide/route.js')).attach(game as Station)
  else if (bench) (await import('./trail.js')).attach(game)
  hdrUI()
  return game
}
// Run the reverse effect on the frozen viewport. Keep the modal alive until
// its ink has faded so the same key press cannot reach the walker.
async function resume(fromEscape = false) {
  if (leaving || transitioning || !menu.open || !ready) return
  cue('resume')
  const animated = opts.animate && !reducedMotion.matches
  effect.set(false, !animated)
  if (animated) {
    menu.classList.add('leaving')
    const exit = menu.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 510,
      easing: 'cubic-bezier(.42,0,.24,1)',
      fill: 'forwards',
    })
    leaving = exit
    try {
      await exit.finished
    } catch {
      return
    }
    if (leaving !== exit) return
    leaving = undefined
    menu.close()
    menu.classList.remove('leaving')
    exit.cancel()
  }
  play(fromEscape && !heldDuringFade.size, true)
  get().w.controls.restoreMovement(heldDuringFade)
  heldDuringFade.clear()
}
function play(deferLock = false, returning = false) {
  if (playing || !ready || director.busy) return
  if (menu.open) menu.close()
  const first = !started
  title.hidden = true
  started = playing = true
  classes.add('play')
  if (!returning) effect.set(false, !opts.animate)
  if (first && !transitioning) hint(pauseHint)
  if (conditions.weather === 'rain' && opts.volume) fieldSound.startRain()
  audioStarted = true
  audio.unlock().catch(() => hint('Sound unavailable on this device'))
  // Keep audio device setup off the first playable frame. A menu action
  // can still unlock its context immediately if it happens sooner.
  if (first) requestAnimationFrame(() => window.setTimeout(() => menuSound.unlock(), 150))
  // Escape is the browser's unlock gesture. Re-requesting lock inside that
  // keystroke can cause an immediate second unlock. A movement key or click
  // is a new user gesture. Drag-to-look remains available in the meantime.
  lockOnNextInput = deferLock && !touch
  director.resume(!touch && !deferLock)
  const { w } = get()
  w.onFocus?.(w.focus)
}
function pause(next: Panel = 'pause', silent = false) {
  if (leaving) {
    heldDuringFade.clear()
    leaving.cancel()
    leaving = undefined
    menu.classList.remove('leaving')
    effect.set(true, true)
    return
  }
  if (transitioning) pauseRequested = true
  if (!playing || !director.active) return
  playing = false
  fieldSound.stop()
  offering()?.cancel()
  if (scope) useScope(false)
  get().prefs.crouching = false
  director.pause()
  classes.remove('play')
  tip.textContent = ''
  action.hidden = true
  hideArrival()
  menuFromTitle = false
  effect.set(true, !opts.animate)
  present(next)
  if (!silent) cue('open')
}
function titlePanel(next: Panel) {
  if (!ready || transitioning) return
  director.pause()
  menuFromTitle = true
  title.hidden = true
  effect.set(true, !opts.animate)
  present(next)
  cue('select')
}
function toTitle() {
  cue('back')
  started = false
  playing = false
  if (menu.open) menu.close()
  effect.set(false, !opts.animate)
  title.hidden = false
  enter.focus({ preventScroll: true })
}
function focusChoice(i: number, focus = true, silent = false) {
  const before = selected
  selected = (i + list.length) % list.length
  list.forEach((b, n) => b.classList.toggle('active', n === selected))
  if (!silent && before !== selected) cue('move')
  if (focus) list[selected].focus({ preventScroll: true })
}
type Tab = 'display' | 'play' | 'world'
function worldButtons() {
  const times = find('time-picks').querySelectorAll('button')
  times.forEach((b, i) => {
    b.setAttribute('aria-pressed', String(i === Math.round(conditions.phase) % phases.length))
  })
  find('weather-picks')
    .querySelectorAll('button')
    .forEach((b) => {
      b.setAttribute('aria-pressed', String(b.value === conditions.weather))
      if (b.value === 'sunny') b.textContent = Math.round(conditions.phase) === 3 ? 'Clear' : 'Sunny'
    })
  input('cycle').checked = conditions.cycle
}
function settingsTab(tab: Tab) {
  for (const name of ['display', 'play', 'world']) {
    find(name + '-options').hidden = name !== tab
    button(name + '-tab').setAttribute('aria-pressed', String(tab === name))
  }
  if (tab === 'world') worldButtons()
  menu.classList.toggle('preview', tab === 'world')
  effect.set(tab !== 'world', !opts.animate)
}
function openWorld() {
  if (playing) pause('settings')
  else if (!menu.open) titlePanel('settings')
  else if (panel !== 'settings') present('settings')
  settingsTab('world')
  button('world-tab').focus()
}
let presenting = false
function present(mode: Panel) {
  presenting = true
  const from = menu.open ? panel : 'pause'
  if (menu.open && mode !== panel) cue(mode === 'pause' ? 'back' : 'select')
  if (menu.classList.contains('preview')) {
    menu.classList.remove('preview')
    effect.set(true, !opts.animate)
  }
  panel = mode
  menu.dataset.screen = mode
  find('heading').textContent =
    mode === 'pause'
      ? regions[current()].name
      : mode === 'settings'
        ? 'Settings'
        : mode === 'controls'
          ? 'Controls'
          : 'Fast travel'
  button('back').querySelector('span')!.textContent = panel === 'pause' ? 'Resume' : 'Back'
  find('keyhint').innerHTML =
    mode === 'atlas'
      ? '<kbd>←</kbd><kbd>→</kbd> Region　 <kbd>↑</kbd><kbd>↓</kbd> Location　 <kbd>Enter</kbd> Travel'
      : mode === 'pause'
        ? '<kbd>↑</kbd><kbd>↓</kbd> Navigate　 <kbd>Enter</kbd> Select'
        : ''
  if (!menu.open) {
    // Ignore the native cancel occasionally dispatched by the Escape which
    // just released the mouse. A fresh keydown is always handled separately.
    cancelBlockedUntil = performance.now() + 180
    menu.showModal()
  }
  if (mode === 'pause')
    focusChoice(from === 'settings' ? 2 : from === 'atlas' ? 1 : from === 'controls' ? 3 : 0, true, true)
  else if (mode === 'settings') {
    settingsTab('display')
    hdrUI()
    button('display-tab').focus()
  } else if (mode === 'controls') button('back').focus()
  else {
    const p = get().w.player.position
    atlas.open(current(), p.x, p.z)
    button('go').focus({ preventScroll: true })
  }
  presenting = false
}
function back(fromEscape = false) {
  if (transitioning || leaving) return
  if (menuFromTitle) toTitle()
  else if (panel === 'pause') void resume(fromEscape)
  else present('pause')
}
async function travel(point: Landmark) {
  if (transitioning || !ready) return
  cue(point.region === current() ? 'select' : 'travel')
  transitioning = true
  pauseRequested = false
  const shutter = find('shutter')
  shutter.querySelector('span')!.textContent = regions[point.region].name
  // Cover the dialog itself before closing it, keeping the old scene hidden.
  if (menu.open) menu.append(shutter)
  shutter.hidden = false
  classes.add('travelling')
  const animate = opts.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches
  try {
    if (!audioStarted) {
      audioStarted = true
      void audio.unlock().catch(() => {})
      audio.suspend()
    }
    if (animate) await shutter.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 245 }).finished
    body.append(shutter)
    if (menu.open) menu.close()
    title.hidden = true
    effect.set(false, true)
    const [g] = await Promise.all([load(point), sleep(animate ? 390 : 0)])
    // Let temporal history converge under the veil. Do not simulate player input.
    if (g.w.pipeline.temporal) {
      for (let i = 0; i < 4; i++) {
        g.w.draw(0)
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      }
    }
    if (document.hidden || pauseRequested) {
      started = true
      menuFromTitle = false
      effect.set(true, true)
      present('pause')
    } else {
      play()
      announce(point)
    }
    if (animate)
      await shutter.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 490, easing: 'ease-out' })
        .finished
  } catch (e) {
    console.error(e)
    body.append(shutter)
    shutter.querySelector('span')!.textContent = 'Could not open this location'
    await sleep(1200)
    menuFromTitle ? toTitle() : present('pause')
  } finally {
    transitioning = false
    classes.remove('travelling')
    shutter.hidden = true
    if (playing && (document.hidden || pauseRequested)) pause()
  }
}

function hdrUI() {
  const ok = !!(get().w.pipeline.linearHDR && display.matches && navigator.gpu && isSecureContext)
  input('hdr').checked = get().w.pipeline.hdrActive
  input('hdr').disabled = !ok || !!hdrChange
  find('hdrLabel').textContent = input('hdr').checked
    ? 'Extended'
    : ok
      ? 'Optional'
      : display.matches
        ? 'SDR fallback'
        : 'SDR detected'
}
async function changeHDR(checked: boolean) {
  const { w } = get()
  input('hdr').disabled = true
  const enabled = await w.pipeline.setHDR(director.canvas!, output, checked, () => {
    if (director.active?.w !== w) return
    opts.hdr = false
    hdrUI()
    if (!playing) w.draw()
  })
  if (director.active?.w !== w) return
  w.draw()
  opts.hdr = enabled && w.pipeline.hdrActive
  hdrUI()
  if (checked && !opts.hdr) find('hdrLabel').textContent = 'SDR fallback'
}

function adjustVolume(v: number) {
  if (opts.volume > 0 && v === 0) previousVolume = opts.volume
  opts.volume = v
  if (playing && v && conditions.weather === 'rain') fieldSound.startRain()
  if (!v) fieldSound.stop()
  audio.volume = v
  menuSound.volume = v
  input('volume').value = String(Math.round(v * 100))
  find('vol').textContent = input('volume').value + '%'
  const b = button('mute')
  b.querySelector('use')!.setAttribute('href', v > 0 ? '#i-sound' : '#i-silent')
  b.title = v > 0 ? 'Mute audio' : 'Unmute audio'
  b.setAttribute('aria-label', b.title)
}
function settings() {
  display.addEventListener('change', () => {
    if (ready) hdrUI()
  })
  input('hdr').onchange = () => {
    if (hdrChange) return
    hdrChange = changeHDR(input('hdr').checked).finally(() => {
      hdrChange = undefined
      if (ready)
        input('hdr').disabled = !(
          get().w.pipeline.linearHDR &&
          display.matches &&
          navigator.gpu &&
          isSecureContext
        )
    })
  }
  input('volume').oninput = () => adjustVolume(Number(input('volume').value) / 100)
  button('mute').onclick = () => {
    adjustVolume(opts.volume > 0 ? 0 : previousVolume)
    if (opts.volume) cue('toggle')
  }
  menu.addEventListener('change', (e) => {
    const target = e.target
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) cue('toggle')
  })
  input('sensitivity').oninput = () => {
    opts.sensitivity = Number(input('sensitivity').value) / 100
    find('sensitivity-value').textContent = input('sensitivity').value + '%'
    setPrefs(get())
  }
  input('exposure').oninput = () => {
    const ev = +input('exposure').value
    find('ev').textContent = (ev > 0 ? '+' : '') + ev + ' EV'
    opts.exposure = 2 ** ev
    setPrefs(get())
    get().w.draw()
  }
  for (const [id, key] of [
    ['motion', 'movement'],
    ['reflection', 'reflections'],
    ['shafts', 'shafts'],
    ['taa', 'temporal'],
    ['animate', 'animate'],
  ] as const) {
    input(id).checked = opts[key]
    input(id).onchange = () => {
      opts[key] = input(id).checked
      classes.toggle('no-motion', !opts.animate)
      setPrefs(get())
      if (key !== 'animate') get().w.draw()
    }
  }
  input('perf').onchange = () => {
    find('stats').hidden = !input('perf').checked
  }
  find('quality').onchange = () => {
    director.setQuality(find<HTMLSelectElement>('quality').value as Quality)
    get().w.draw()
  }
  if (!document.fullscreenEnabled) button('full').hidden = true
  button('full').onclick = async () => {
    cue('toggle')
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
      const b = button('full')
      b.title = document.fullscreenElement ? 'Exit full screen' : 'Full screen'
      b.setAttribute('aria-label', b.title)
    } catch {
      button('full').hidden = true
    }
  }
  for (const tab of ['play', 'display', 'world'] as const) {
    button(tab + '-tab').onclick = () => {
      if (!find(tab + '-options').hidden) return
      cue('select')
      settingsTab(tab)
    }
  }
  function preview() {
    worldButtons()
    cue('select')
    // Drop the previous lighting history without advancing the simulation.
    const game = get()
    const temporal = game.prefs.temporal
    game.prefs.temporal = false
    game.w.draw()
    game.prefs.temporal = temporal
    game.w.draw()
  }
  find('time-picks')
    .querySelectorAll('button')
    .forEach(
      (b) =>
        (b.onclick = () => {
          conditions.phase = phases.findIndex((phase) => phase === b.value)
          conditions.cycle = false
          preview()
        }),
    )
  find('weather-picks')
    .querySelectorAll('button')
    .forEach(
      (b) =>
        (b.onclick = () => {
          conditions.weather = skies.find((s) => s === b.value)!
          preview()
        }),
    )
  input('cycle').onchange = () => {
    conditions.cycle = input('cycle').checked
    cue('toggle')
  }
}
function bindings() {
  const rows = touch
    ? [
        ['Walk', 'Drag left side'],
        ['Look', 'Swipe right side'],
        ['Jump', 'i-jump'],
        ['Torch', 'i-torch'],
        ['Interact', 'Tap'],
        ['Fast travel', 'Map icon'],
        ['Pause', 'Pause icon'],
      ]
    : [
        ['Walk', 'W A S D'],
        ['Look', 'Mouse or drag'],
        ['Run', 'Shift'],
        ['Jump', 'Space'],
        ['Lower view', 'C'],
        ['Torch', 'F'],
        ['Interact', 'E'],
        ['Time and weather', 'T'],
        ['Fast travel', 'M'],
        ['Pause', 'Esc'],
      ]
  find('bindings').innerHTML = rows
    .filter(([label]) => label !== 'Torch' || current() === 'coast')
    .map(
      ([label, key]) =>
        '<div class="binding">' +
        label +
        '<span>' +
        (key.startsWith('i-')
          ? '<svg aria-hidden="true"><use href="#' + key + '"/></svg>'
          : (key === 'W A S D' ? key.split(' ') : [key]).map((k) => '<kbd>' + k + '</kbd>').join('')) +
        '</span></div>',
    )
    .join('')
}
// A second touch doesn't reliably synthesize a click while the first finger
// owns the movement stick. Each button handles its own pointer immediately.
function hudAction(id: string, activate: () => void) {
  const control = button(id)
  control.onpointerdown = (e) => {
    if (e.button !== 0 || !playing || control.hidden) return
    e.preventDefault()
    control.setPointerCapture(e.pointerId)
    control.classList.add('held')
    activate()
  }
  control.onlostpointercapture = () => control.classList.remove('held')
  control.oncontextmenu = (e) => e.preventDefault()
  // Keyboard and assistive technology can activate without a pointer.
  control.onclick = (e) => {
    if (e.detail === 0 && playing && !control.hidden) activate()
  }
}
function controls() {
  enter.onclick = () => play()
  action.onclick = () => {
    if (offering()?.active) return
    if (scope) useScope(false)
    else get().w.focus?.use()
  }
  hudAction('jump', () => get().w.controls.requestJump())
  const torch = () => {
    if (current() !== 'coast') return
    const { lamp } = get()
    lamp.value = 1 - lamp.value
    button('torch').setAttribute('aria-pressed', String(!!lamp.value))
    fieldSound.switchTorch(!!lamp.value, opts.volume)
  }
  hudAction('torch', torch)
  button('map-title').onclick = () => titlePanel('atlas')
  button('settings-title').onclick = () => titlePanel('settings')
  button('map-pause').onclick = () => present('atlas')
  button('settings-pause').onclick = () => present('settings')
  button('controls-pause').onclick = () => present('controls')
  button('map-hud').onclick = () => pause('atlas')
  button('home').onclick = toTitle
  button('reset').onclick = () => void travel(beginning())
  button('back').onclick = () => back()
  button('pause').onclick = () => pause()
  button('resume').onclick = () => void resume()
  menu.oncancel = (e) => {
    e.preventDefault()
    if (performance.now() >= cancelBlockedUntil) back(true)
  }
  // Capture first. A held key must never reach both dialog cancellation
  // and the game controls, even with menu animation disabled.
  document.addEventListener(
    'keydown',
    (e) => {
      if (!ready) return
      if (e.key === 'Escape' || e.code === 'Escape') {
        if (!playing && !menu.open && !transitioning) return
        e.stopImmediatePropagation()
        e.preventDefault()
        cancelBlockedUntil = performance.now() + 180
        if (e.repeat || leaving) return
        if (transitioning) pause()
        else if (menu.open) back(true)
        else if (scope) useScope(false)
        else if (playing) pause()
        return
      }
      if (leaving) {
        if (!e.repeat && /^(Key[WASD]|Arrow(Up|Down|Left|Right)|ShiftLeft|ShiftRight)$/.test(e.code))
          heldDuringFade.add(e.code)
        e.preventDefault()
        e.stopImmediatePropagation()
        return
      }
      if (
        playing &&
        lockOnNextInput &&
        !scope &&
        /^(Key[WASD]|Arrow(Up|Down|Left|Right)|Space)$/.test(e.code)
      ) {
        lockOnNextInput = false
        get().w.controls.lock()
      }
    },
    true,
  )
  list.forEach((b, i) => {
    b.onfocus = () => {
      if (!menu.open || leaving || transitioning) return
      focusChoice(i, false, !b.matches(':focus-visible') || presenting)
    }
    // Releasing pointer lock can put a stationary cursor on top of a menu
    // item. Keep keyboard focus on Resume until the mouse actually moves.
    b.onpointermove = (e) => {
      if (i !== selected && e.pointerType !== 'touch' && (e.movementX || e.movementY)) focusChoice(i, false)
    }
  })
  document.addEventListener('keydown', (e) => {
    if (transitioning) {
      if (e.code === 'KeyP') pause()
      return
    }
    if (!ready || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.code === 'KeyT' && !leaving && !offering()?.active) {
      e.preventDefault()
      if (!e.repeat) {
        if (menu.open && menu.classList.contains('preview')) {
          if (menuFromTitle) toTitle()
          else void resume()
        } else openWorld()
      }
      return
    }
    if (menu.open) {
      if (panel === 'atlas' && atlas.key(e.code)) {
        e.preventDefault()
        button('go').focus({ preventScroll: true })
        return
      }
      if (e.code === 'KeyM' && !e.repeat) {
        e.preventDefault()
        if (panel === 'atlas') back()
        else present('atlas')
        return
      }
      if (panel === 'pause') {
        if (['ArrowUp', 'KeyW', 'ArrowDown', 'KeyS'].includes(e.code)) {
          e.preventDefault()
          focusChoice(selected + (['ArrowUp', 'KeyW'].includes(e.code) ? -1 : 1))
        } else if (
          ['Space', 'Enter'].includes(e.code) &&
          list.includes(document.activeElement as HTMLButtonElement)
        ) {
          e.preventDefault()
          if (!e.repeat) list[selected].click()
        }
      }
      return
    }
    if (e.repeat) return
    if (e.code === 'KeyM') {
      e.preventDefault()
      if (playing) pause('atlas')
      else titlePanel('atlas')
      return
    }
    if (
      !started &&
      ['Enter', 'Space', 'KeyW', 'ArrowUp'].includes(e.code) &&
      !(e.target instanceof HTMLButtonElement)
    ) {
      e.preventDefault()
      if (e.code === 'Space') e.stopPropagation()
      play()
      if (e.code === 'KeyW' || e.code === 'ArrowUp') get().w.controls.restoreMovement([e.code])
      return
    }
    if (!playing) return
    if (offering()?.active && e.code !== 'KeyP') return
    if ((scope || e.target === action) && e.code === 'KeyE') {
      e.preventDefault()
      e.stopPropagation()
      action.click()
      return
    }
    if (e.code === 'KeyF') torch()
    if (e.code === 'KeyC') get().prefs.crouching = true
    if (e.code === 'KeyP') pause()
  })
  document.addEventListener('keyup', (e) => {
    heldDuringFade.delete(e.code)
    if (ready && e.code === 'KeyC') get().prefs.crouching = false
  })
  const loseFocus = () => {
    menuSound.silence()
    if (ready) get().prefs.crouching = false
    pause('pause', true)
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) loseFocus()
  })
  window.addEventListener('blur', loseFocus)
  window.addEventListener('pagehide', (e) => {
    if (!e.persisted) {
      playing = ready = false
      effect.dispose()
      director.dispose()
      menuSound.dispose()
      fieldSound.dispose()
      audio.dispose()
    }
  })
}
async function boot() {
  measureDisplay()
  ink()
  if (touch) classes.add('touch')
  if (!opts.animate) classes.add('no-motion')
  settings()
  controls()
  const id = query.get('map')
  const origin = sites.find((p) => p.id === id) ?? sites[id === 'coast' ? 0 : 2]
  body.dataset.region = origin.region
  document.title = title.querySelector('.map-name')!.textContent = regions[origin.region].name
  const game = await load(origin)
  game.w.start()
  if (bench) {
    title.hidden = true
    started = true
  }
  ready = true
  classes.remove('loading')
  enter.disabled = false
  enter.querySelector('span')!.textContent = touch ? 'Tap to walk' : 'Click to walk'
}
boot().catch((e) => {
  console.error(e)
  enter.disabled = false
  enter.querySelector('span')!.textContent = 'Retry'
  enter.onclick = () => location.reload()
})
