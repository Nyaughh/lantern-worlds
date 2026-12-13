import { paintWash } from './wash.js'
import { seeded } from '@nyaughh/lantern'

// Brush masks are made once. Each menu entry inherits the same printed edge,
// so an idle pause menu costs no additional WebGL draws or canvas redraws.
export function ink() {
  const root = document.documentElement
  const rand = seeded(991735)
  function mask(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    draw(c.getContext('2d')!)
    root.style.setProperty(key, 'url("' + c.toDataURL() + '")')
  }
  // The tip of each tuft runs out of pigment at a different distance.
  // Keep the inner part dense enough for small type on a bright sky.
  function daub(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
    c.beginPath()
    c.ellipse(x, y, r * (0.7 + rand()), r, rand() * Math.PI, 0, Math.PI * 2)
    c.fill()
  }
  mask('--brush', 948, 196, (c) => {
    const pi = Math.PI
    c.lineCap = 'round'
    for (let bundle = 0; bundle < 42; bundle++) {
      const f = (bundle + 0.5) / 42
      const left = 83 + 32 * Math.sin(12 * f) + rand() * 30
      const right = 849 - 82 * Math.abs(f - 0.53) + 47 * Math.sin(f * 17) + rand() * 79
      const dry = rand() > 0.87
      for (let i = 0; i < 27; i++) {
        const at = f + (rand() - 0.5) * 0.052
        const y = 27 + 143 * at
        const end = right - 83 * rand() ** 3 + (dry ? 52 : 0)
        const start = left - rand() ** 3 * 44
        c.globalAlpha = 0.36 + 0.62 * rand()
        c.lineWidth = 0.43 + rand() ** 2 * (dry ? 2 : 4.2)
        c.beginPath()
        c.moveTo(start, y + 8 * Math.sin(at * 6) + 10)
        c.bezierCurveTo(306, y - 10, 604, y + 11, end, y - 8 - 9 * Math.sin(at * pi) + 5 * rand())
        c.stroke()
      }
    }
    for (let i = 0; i < 820; i++) {
      const x = rand() > 0.5 ? rand() * 133 : 784 + rand() * 151
      c.globalAlpha = 0.26 + 0.74 * rand()
      daub(c, x, 20 + rand() * 159, 0.35 + rand() ** 6 * 4)
    }
    c.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < 570; i++) {
      const x = rand() > 0.56 ? rand() * 180 : 695 + rand() * 222
      const y = rand() * 190
      c.lineWidth = 0.35 + rand() ** 5 * 2
      c.globalAlpha = rand() * 0.92
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + rand() ** 2 * 92, y - 2 - rand() * 7)
      c.stroke()
    }
    for (let i = 0; i < 1100; i++) {
      c.globalAlpha = rand() * 0.74
      daub(c, rand() * 948, rand() * 196, 0.35 + rand() ** 8 * 2.7)
    }
  })
  mask('--fibres', 570, 333, (c) => {
    c.fillRect(0, 0, 570, 333)
    c.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < 14073; i++) {
      const size = rand() ** 5 * 2.4 + 0.32
      c.globalAlpha = 0.06 + rand() * 0.79
      const x = rand() * 570,
        y = rand() * 333
      c.fillRect(x, y, size * 0.83, rand() * size)
      if (size > 1.45) c.fillRect(x + rand() * 3, y + rand() * 2, size * rand(), size * 0.51)
    }
    for (let j = 0; j < 63; j++) {
      c.globalAlpha = 0.09 + 0.18 * rand()
      c.fillRect(rand() * 570, rand() * 333, 0.28 + rand() * 1.4, rand() * 34)
    }
  })
  mask('--specks', 240, 192, (c) => {
    for (let j = 0; j < 13300; j++) {
      c.globalAlpha = rand()
      c.fillStyle = rand() > 0.5 ? '#fff' : '#000'
      c.fillRect(rand() * 240, rand() * 192, 1, 1)
    }
  })
  paintWash()
}
