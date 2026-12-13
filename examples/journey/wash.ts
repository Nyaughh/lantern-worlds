import { seeded } from '@nyaughh/lantern'

// Draw real translucent ink into the two canvases. Their rightmost pixels
// are always clear, including while the compositor is sliding the layers.
export function paintWash() {
  const random = seeded(46283)
  const size = 1200
  function layer(id: string) {
    const canvas = document.getElementById(id) as HTMLCanvasElement
    canvas.width = canvas.height = matchMedia('(max-width: 600px)').matches ? 960 : 1536
    const c = canvas.getContext('2d')!
    c.scale(canvas.width / size, canvas.height / size)
    c.lineCap = 'round'
    c.lineJoin = 'round'
    return c
  }
  const ground = layer('wash')
  const ink = layer('bristles')

  function drop(c: CanvasRenderingContext2D, x: number, y: number, r: number, amount: number) {
    c.globalAlpha = amount
    c.beginPath()
    c.ellipse(
      x,
      y,
      r * (0.89 + random() * 0.5),
      r * (0.64 + random() * 0.45),
      -0.4 + random() * 0.44,
      0,
      2 * Math.PI,
    )
    c.fill()
  }
  const fade = ground.createLinearGradient(0, 0, 825, 0)
  fade.addColorStop(0, '#090907f8')
  fade.addColorStop(0.49, '#0c0c09d6')
  fade.addColorStop(0.78, '#06060451')
  fade.addColorStop(1, '#08070500')
  ground.fillStyle = fade
  ground.fillRect(0, 0, size, size)
  // End position, height of the tip, width, lift and curvature of each pass.
  // A staggered set of long and short strokes leaves channels of clear paper.
  const marks = [
    [803, -88, 201, 248, 30],
    [935, 38, 105, 322, -17],
    [751, 95, 242, 226, 36],
    [881, 222, 153, 205, 63],
    [1013, 269, 62, 271, -33],
    [856, 352, 213, 334, -37],
    [721, 466, 270, 174, 42],
    [963, 566, 147, 267, -22],
    [825, 649, 76, 184, 25],
    [775, 704, 233, 205, -48],
    [914, 816, 124, 267, 13],
    [747, 954, 282, 193, -22],
    [683, 1096, 208, 239, -11],
    [846, 1181, 149, 218, 52],
    [703, 1300, 293, 134, -13],
  ]
  for (const [index, [length, y, width, lift, bow]] of marks.entries()) {
    const c = width < 159 ? ink : ground
    const density = width > 160 ? 0.85 : 0.73
    const phase = random() * 9
    const tufts = Math.ceil(width / 5.6)
    const reach = (t: number) =>
      length - t * t * 310 + 26 * Math.sin(13 * t + phase) + 22 * Math.sin(42 * t + index)
    const height = (x: number, t: number) => {
      const u = 1 - x / length
      return y + lift * u + (1 + u * 0.33) * t * width + bow * 4 * u * (1 - u)
    }
    function hair(x0: number, x1: number, t: number, d: number, opacity: number) {
      c.lineWidth = d
      c.globalAlpha = opacity
      const end = Math.min(1136, x1),
        mid = (x0 + end) * 0.5
      c.beginPath()
      c.moveTo(x0, height(x0, t))
      c.quadraticCurveTo(
        mid,
        2 * height(mid, t) - 0.5 * (height(x0, t) + height(end, t)),
        end,
        height(end, t),
      )
      c.stroke()
    }
    c.strokeStyle = index % 3 === 0 ? '#0f0e0b' : '#090906'
    c.fillStyle = '#0c0b09'
    for (let i = 0; i < tufts; i++) {
      const t = (i + 0.5) / tufts - 0.5
      const r = reach(t) + random() * 55 - 22
      const pressure = (1 - Math.pow(2 * t, 4)) * (0.32 + random() * 0.68)
      const split = random() < 0.21
      if (!split) hair(-28, r - 58, t, (width / tufts) * 1.88, density * pressure)
      for (let j = 0; j < 18; j++) {
        const v = t + ((random() - 0.5) * 1.53) / tufts
        const x = r - 45 * random() + random() ** 7 * 94
        hair(-25, x, v, 0.46 + random() ** 2 * (split ? 1.65 : 4.2), (0.09 + 0.88 * random()) * pressure)
        if (j % 3 === 0) {
          const px = x + random() ** 3 * 42
          drop(c, px, height(px, v) + random() * 8 - 4, 0.4 + random() ** 5 * 3, random() * 0.76)
        }
      }
    }
    // Broken, parallel lines where the dry bristles separate.
    c.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < width * 1.12; i++) {
      const t = random() - 0.5
      const x = reach(t) - random() * 176
      hair(
        x - 130 * random(),
        x + 101,
        t,
        0.38 + random() ** 6 * 3.4,
        (0.09 + 0.82 * random()) * (x > 640 ? 1 : 0.39),
      )
      drop(c, x, height(x, t), 0.36 + random() ** 6 * 2.65, random() * 0.72)
    }
    c.globalCompositeOperation = 'source-over'
    // A few connected splash clusters beyond the longest bristles.
    for (let i = 0; i < 5; i++) {
      const t = random() - 0.5
      const x = Math.min(1110, reach(t) + random() * 130)
      const h = height(x, t)
      const radius = 0.9 + random() ** 3 * 7.4
      drop(ink, x, h, radius, 0.55 + 0.41 * random())
      for (let j = 0; j < 12; j++) {
        const dx = (random() - 0.54) * 74
        drop(
          ink,
          x + dx,
          h - dx * 0.4 + (random() - 0.5) * 41,
          0.35 + random() ** 4 * 1.9,
          0.25 + random() * 0.68,
        )
      }
    }
  }
  for (const c of [ground, ink]) {
    c.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < 11500; i++) {
      const x = 320 + random() * 792
      drop(c, x, random() * size, 0.27 + random() ** 8 * 2.1, random() ** 2 * (x > 540 ? 0.93 : 0.16))
    }
    c.globalCompositeOperation = 'source-over'
  }
}
