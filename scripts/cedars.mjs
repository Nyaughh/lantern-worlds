// Rebuild the deterministic cedar cutout with the original canvas brushes.
// Run node scripts/cedars.mjs from the project root. No server or network needed.
import { chromium } from 'playwright'
import { gamePage } from './game-page.mjs'
import { writeFile } from 'node:fs/promises'

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await gamePage(browser)
  const png = await page.evaluate(() => {
    function seeded(seed) {
      return () => {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
        return seed / 4294967296
      }
    }
    const canvas = document.createElement('canvas')
    canvas.width = 1536
    canvas.height = 1024
    const c = canvas.getContext('2d'),
      r = seeded(5917)
    function ink(l) {
      c.fillStyle = 'rgb(' + l + ',' + l + ',' + l + ')'
    }
    function spray(x, y, dx, dy, spread, light) {
      const length = Math.hypot(dx, dy)
      const nx = -dy / length,
        nz = dx / length
      ink(light * 0.6)
      c.beginPath()
      c.moveTo(x - nx * spread * 0.09, y - nz * spread * 0.09)
      c.lineTo(x + nx * spread * 0.09, y + nz * spread * 0.09)
      c.lineTo(x + dx, y + dy)
      c.fill()
      for (let j = 0; j < 23; j++) {
        const k = 0.04 + 0.89 * r(),
          s = j % 2 === 0 ? -1 : 1
        const f = spread * (0.55 + 0.74 * r()) * (1 - 0.72 * k)
        const u = x + dx * k,
          v = y + dy * k
        const a = u + nx * s * f + dx * 0.11,
          b = v + nz * s * f + dy * 0.11
        const glow = light * (0.56 + 0.55 * r())
        ink(glow)
        c.beginPath()
        c.moveTo(u - dx * 0.035, v - dy * 0.035)
        c.lineTo(a, b)
        c.lineTo(u + dx * 0.17, v + dy * 0.17)
        c.fill()
        for (let t = 0; t < 4; t++) {
          c.beginPath()
          c.moveTo(u, v)
          c.lineTo(a + dx * (r() - 0.36) * 0.21, b + dy * (r() - 0.36) * 0.21 + f * (r() - 0.5) * 0.54)
          c.lineTo(u + dx * 0.036, v + dy * 0.036)
          c.fill()
        }
      }
    }
    for (let variant = 0; variant < 3; variant++) {
      const start = 384 * variant
      c.save()
      c.beginPath()
      c.rect(start + 3, 2, 378, 1018)
      c.clip()
      const bend = (r() - 0.5) * 36
      c.fillStyle = '#45352a'
      c.beginPath()
      c.moveTo(start + 185, 1020)
      c.lineTo(start + 199, 1020)
      c.lineTo(start + 192 + bend, 5)
      c.fill()
      const depth = [0.83, 0.65, 0.93][variant]
      const levels = Array.from({ length: 146 }, () => r()).sort((a, b) => b - a)
      for (const t of levels) {
        const side = r() < 0.5 ? -1 : 1
        const x = start + 192 + bend * (1 - t * depth),
          y = 13 + depth * 990 * t
        const skirt = variant === 1 ? 1 - 0.41 * t ** 5 : 1
        const dx = side * (4 + 143 * t ** (0.59 + variant * 0.08)) * (0.32 + 0.79 * r()) * skirt
        const lift = 0.12 - 0.48 * t + 0.45 * r() + 0.13 * variant
        const light = 133 + 61 * (1 - t) + 71 * r()
        for (let k = 0; k < 7; k++) {
          const u = 0.06 + k * 0.132
          const droop = (lift + 0.38 * (1 - u)) * Math.abs(dx) * u
          spray(
            x + u * dx,
            y + droop,
            0.23 * dx,
            -2 - Math.abs(dx) * (0.031 + 0.18 * r()),
            4 + 11 * t,
            light,
          )
        }
        spray(x, y, dx, lift * Math.abs(dx), 5 + 16 * t, light * 0.87)
      }
      c.restore()
    }
    // Upright axis of the last panel runs from the twig's base to its tip.
    for (let i = 0; i < 39; i++) {
      const t = i / 39,
        side = i % 2 ? 1 : -1
      spray(
        1344,
        1003 - 932 * t,
        side * (1 - 0.77 * t) * (90 + 54 * r()),
        -82 - 77 * r(),
        19 + 24 * (1 - t),
        155 + 87 * r(),
      )
    }
    spray(1344, 1013, 0, -981, 28, 148)

    return canvas.toDataURL('image/png').split(',')[1]
  })
  await writeFile(new URL('../examples/grove/cedars.png', import.meta.url), Buffer.from(png, 'base64'))
} finally {
  await browser.close()
}
