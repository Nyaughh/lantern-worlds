import { writeFileSync } from 'node:fs'
import { bake } from '@nyaughh/lantern/bake'
import { grid, sun, proxies } from './layout.js'
const boxes = proxies()
console.time('Bake')
const result = bake(grid, boxes, {
  sunDir: sun,
  sunColor: [7.6, 4.94, 2.75],
  sky: [0.38, 0.48, 0.63],
  samples: 192,
  bounces: 3,
  seed: 351,
})
writeFileSync(new URL('./pass.bin', import.meta.url), new Uint8Array(result.buffer))
console.timeEnd('Bake')
console.log(boxes.length, 'proxy boxes,', result.length / 3, 'irradiance samples')
