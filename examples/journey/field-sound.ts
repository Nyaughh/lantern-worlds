import { seeded } from '@nyaughh/lantern'

// The switch and rain share one context. A sunny walk needs no rain buffer.
export class FieldSound {
  private ctx?: AudioContext
  private layer?: ReturnType<typeof makeLayer>
  private idle?: number
  private level = -1
  private cover = -1
  private clicks = new Map<boolean, AudioBuffer>()
  private voice?: AudioBufferSourceNode

  private unlock() {
    clearTimeout(this.idle)
    if (typeof AudioContext === 'undefined') return
    try {
      const ctx = (this.ctx ??= new AudioContext({ latencyHint: 'interactive' }))
      if (ctx.state !== 'running') void ctx.resume().catch(() => {})
      return ctx
    } catch {
      /* The game can run without audio. */
    }
  }
  startRain() {
    const ctx = this.unlock()
    if (ctx) this.layer ??= makeLayer(ctx)
  }
  switchTorch(on: boolean, volume: number) {
    if (!volume) return
    const ctx = this.unlock()
    if (!ctx) return
    let buffer = this.clicks.get(on)
    if (!buffer) {
      buffer = switchNoise(ctx, on)
      this.clicks.set(on, buffer)
    }
    this.voice?.stop()
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    gain.gain.value = volume
    source.buffer = buffer
    source.connect(gain).connect(ctx.destination)
    source.onended = () => {
      source.disconnect()
      gain.disconnect()
      if (this.voice === source) this.voice = undefined
    }
    this.voice = source
    source.start()
    if (this.level <= 0) this.sleep()
  }
  private sleep() {
    clearTimeout(this.idle)
    if (this.ctx) this.idle = window.setTimeout(() => void this.ctx?.suspend(), 180)
  }
  mix(volume: number, covered: number) {
    if (!this.layer || (this.level === volume && Math.abs(this.cover - covered) < 0.025)) return
    this.cover = covered
    this.level = volume
    const { ctx, gain, filter } = this.layer
    gain.gain.setTargetAtTime(volume * 0.082 * (1 - 0.47 * covered), ctx.currentTime, volume ? 0.15 : 0.025)
    filter.frequency.setTargetAtTime(5700 - 4450 * covered, ctx.currentTime, 0.18)
  }

  stop() {
    this.voice?.stop()
    this.mix(0, 0)
    this.sleep()
  }
  dispose() {
    clearTimeout(this.idle)
    void this.ctx?.close()
    this.layer = undefined
    this.clicks.clear()
    this.ctx = undefined
  }
}

// A small plastic button travels, then its spring latches. Releasing it
// reverses the order and leaves a softer, lower second contact.
function switchNoise(ctx: AudioContext, on: boolean) {
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(1, Math.ceil(0.089 * rate), rate)
  const data = buffer.getChannelData(0)
  const rand = seeded(on ? 57 : 58)
  function contact(at: number, decay: number, brightness: number, level: number) {
    let body = 0
    const start = Math.round(at * rate)
    for (let i = start; i < data.length; i++) {
      const age = (i - start) / rate
      body += brightness * (rand() * 2 - 1 - body)
      data[i] += body * level * Math.min(1, age * 2600) * Math.exp(-age / decay)
    }
  }
  contact(0, 0.006, on ? 0.34 : 0.74, on ? 0.14 : 0.17)
  contact(on ? 0.026 : 0.038, 0.004, on ? 0.81 : 0.45, on ? 0.18 : 0.115)
  contact(on ? 0.028 : 0.039, 0.011, 0.18, 0.11)
  return buffer
}

function makeLayer(ctx: AudioContext) {
  const filter = ctx.createBiquadFilter(),
    gain = ctx.createGain()
  const source = ctx.createBufferSource(),
    rand = seeded(71)
  const buffer = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 5.71), ctx.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    let wet = 0
    for (let i = 0; i < data.length; i++) {
      wet = wet * 0.75 + (rand() - 0.5) * 0.34
      data[i] = wet + 0.23 * (rand() - 0.5)
    }
    for (let j = 0; j < 760; j++) {
      const start = Math.floor(rand() * (data.length - 740))
      const strength = rand() ** 3 * 0.66
      for (let i = 0; i < 740; i++) data[start + i] += strength * (rand() - 0.5) * Math.exp(-i / 132)
    }
  }
  source.buffer = buffer
  source.loop = true
  gain.gain.value = 0
  filter.type = 'lowpass'
  source.connect(filter).connect(gain).connect(ctx.destination)
  source.start()
  return { ctx, gain, filter }
}
