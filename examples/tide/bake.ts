import { bake, surfaceTracer, type Vec3 } from '@nyaughh/lantern/bake'
import { writeFileSync } from 'node:fs'
import { atlas, structure, proxies, sun, grid } from './layout.js'

const options = {
  sunDir: sun,
  sunColor: [11.7, 8.4, 4.93] as Vec3,
  sky: [0.35, 0.486, 0.7] as Vec3,
  bounces: 4,
  samples: Number(process.env.SPP) || 192,
  seed: 147,
}
const boxes = proxies()
console.time('Probes and lightmaps')
const probes = bake(grid, boxes, options)
const sample = surfaceTracer(boxes, options)
const rgb = new Float32Array(atlas.width * atlas.height * 3)
let total = 0
for (const { box, face, x, y, width, height } of atlas.faces) {
  const b = structure[box],
    a = face >> 1,
    u = (a + 1) % 3,
    v = (a + 2) % 3
  const p: Vec3 = [0, 0, 0]
  p[a] = face % 2 === 0 ? b.max[a] + 0.024 : b.min[a] - 0.024
  const values = new Float32Array(width * height * 3)
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      p[u] = b.min[u] + ((i + 0.5) * b.size[u]) / width
      p[v] = b.min[v] + ((j + 0.5) * b.size[v]) / height
      values.set(sample(p, face, total++), 3 * (j * width + i))
    }
  // Filter each face separately to prevent colored halos at chart boundaries.
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const idx = 3 * ((j + y) * atlas.width + i + x)
      let mass = 0
      for (let t = Math.max(j - 1, 0); t <= Math.min(height - 1, j + 1); t++)
        for (let s = Math.max(i - 1, 0); s <= Math.min(width - 1, i + 1); s++) {
          const weight = (s === i ? 2 : 1) * (t === j ? 2 : 1)
          mass += weight
          for (let c = 0; c < 3; c++) rgb[idx + c] += weight * values[3 * (t * width + s) + c]
        }
      for (let c = 0; c < 3; c++) rgb[idx + c] /= mass
    }
}
// A square-root encoding retains more precision in dimly lit rooms.
const packed = Uint8Array.from(rgb, (x) => Math.round(255 * Math.sqrt(Math.min(1, x / 2.5))))
writeFileSync(
  new URL('./assets/lighting.bin', import.meta.url),
  Buffer.concat([new Uint8Array(probes.buffer), packed]),
)
console.log({
  width: atlas.width,
  height: atlas.height,
  texels: total,
  probes: probes.length / 3,
  boxes: boxes.length,
  spp: options.samples,
})
console.timeEnd('Probes and lightmaps')
