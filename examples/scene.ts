import { loadGrove, scans } from './grove.js'
import { mountainside } from './mountainside.js'
import { sanctuary } from './sanctuary.js'
import { World } from '@nyaughh/lantern'
import { ground, grid, sun } from './layout.js'
import { addSky, grain } from './surfaces.js'
import { pagoda } from './pagoda.js'
import { addPeaks } from './peaks.js'
import { plant } from './garden.js'
import { buildShrine } from './shrine.js'
import { partition } from './cells.js'

// Keep the loading animation and input responsive between large CPU batches.
const yieldToBrowser = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

export async function pass(canvas: HTMLCanvasElement, beforeCompile?: (world: World) => void) {
  const map = grain()
  const [res] = await Promise.all([fetch(new URL('./pass.bin', import.meta.url)), loadGrove(map)])
  if (!res.ok) throw new Error('Light data is unavailable')
  const data = new Float32Array(await res.arrayBuffer())
  // Decode and flip off the render path. A browser that rejects ImageBitmap
  // options keeps its original image and uses Three's normal upload path.
  const decoding = Promise.allSettled(
    Object.values(scans(map)).map(async (texture) => {
      const { image } = texture
      if (!(image instanceof HTMLImageElement)) return
      if (!window.createImageBitmap) return image.decode()
      const bitmap = await createImageBitmap(image, {
        imageOrientation: 'flipY',
        premultiplyAlpha: 'none',
        colorSpaceConversion: 'none',
      })
      texture.image = bitmap
      texture.flipY = false
      texture.addEventListener('dispose', () => bitmap.close())
    }),
  )
  const w = new World({
    canvas,
    fov: 55,
    light: {
      direction: sun,
      span: 53,
      color: [3.64, 2.645, 1.62],
      shadowSize: matchMedia('(pointer:coarse)').matches ? 2048 : 4096,
      center: [0, 3, 0],
      probes: { data, grid },
    },
    start: { position: [0, 0, 16], pitch: 0.1, ground, jumpSpeed: 4.48 },
  })
  w.pipeline.optics.value = 0.68
  addSky(w, map)
  mountainside(w, map)
  await yieldToBrowser()
  buildShrine(w, map)
  sanctuary(w, map)
  await yieldToBrowser()
  plant(w, map)
  await yieldToBrowser()
  addPeaks(w.scene, 351)
  pagoda(w.scene)
  beforeCompile?.(w)
  const programs = w.pipeline.prepare(w.renderer, w.scene, w.camera, !!beforeCompile)
  partition(w.scene)
  await Promise.all([decoding, programs])
  return w
}
