import { climate } from '../climate.js'
import { World, Planar, Soundscape, Gait } from '@nyaughh/lantern'
import { Box3, Vector3, MathUtils } from 'three'
import { grid, bed, sun, foot, poolY, structure } from './layout.js'
import { loadFields, loadTextures, finishes } from './material.js'
import { waterfront } from './water.js'
import { addService } from './service.js'
import { addDeck, behindSeawall } from './deck.js'
import { addLab } from './lab.js'
import { addHall } from './hall.js'
import { addPumps } from './pumps.js'
import { addGarden } from './garden.js'
import { addHeadland } from './headland.js'
import { immersion, poolMotion } from './pool.js'

export const start: [number, number, number] = [-5.84, 0, 10.23]
export async function station(canvas: HTMLCanvasElement, externalSound?: Soundscape) {
  const [fields, textures] = await Promise.all([loadFields(), loadTextures()])
  const w = new World({
    canvas,
    start: {
      position: start,
      yaw: -0.479,
      pitch: -0.035,
      ground: bed,
      height: 1.65,
      speed: 2.31,
      jumpSpeed: 4.48,
    },
    fov: 63,
    light: {
      direction: sun,
      color: [3.725, 2.674, 1.569],
      center: [2, 3, -1],
      span: 53,
      shadowSize: matchMedia('(pointer: coarse)').matches ? 2048 : 4096,
      probes: { grid, data: fields.data },
    },
  })
  w.controls.enabled = false
  const mirror = new Planar(w.renderer, poolY * 0.45)
  // Through the glass and open doors, both the water and wet stone remain
  // visible well beyond the building. Cull by the surface bounds.
  for (const { kind, min, max } of structure) {
    if (kind !== 'floor') continue
    mirror.receivers.push(
      new Box3(new Vector3(min[0], max[1], min[2]), new Vector3(...max)).expandByScalar(0.06),
    )
  }
  mirror.receivers.push(
    new Box3(new Vector3(-4.15, poolY, -8.35), new Vector3(4.15, poolY, 8.35)).expandByScalar(0.06),
  )
  const f = finishes(w, mirror, textures, fields.surface)
  const fan = addHall(w, f)
  addLab(w, f.material)
  addPumps(w, f.material)
  addGarden(w, f.material)
  const reefs = addDeck(w, f.material)
  const below = reefs.filter((reef) => reef.geometry.boundingBox!.max.y < mirror.height - 0.12)
  for (const reef of below) mirror.exclude.add(reef)
  addService(w, f.material)
  const beam = addHeadland(w, f.material)
  const pool = poolMotion(w, waterfront(w, mirror, f, textures.floor_nor_gl))
  const sound = externalSound ?? new Soundscape()
  const prefs = {
    movement: true,
    exposure: 1,
    reflections: true,
    crouching: false,
    shafts: true,
    temporal: true,
  }
  const smooth = MathUtils.smoothstep
  let delta = 1 / 60
  w.pipeline.exposure.value = 1.14
  w.pipeline.shafts.value = 1.56
  w.pipeline.optics.value = 1
  w.pipeline.temporal = true
  const gait = new Gait(w, sound, {
    environment(x, z) {
      const outside = Math.max(smooth(x, 7, 9.5), smooth(-z, 11.3, 13.6))
      const water =
        1 - smooth(Math.hypot(Math.max(0, Math.abs(x) - 4.15), Math.max(0, Math.abs(z) - 8.35)), 0, 7)
      const surface = foot(x, z)
      const depth = immersion(x, z)
      return {
        surface,
        indoor: 1 - outside,
        water: Math.max(0.44 * water + 0.56 * depth, outside * 0.58),
        speed: surface === 'water' ? 1.76 - 0.53 * depth : surface === 'grass' ? 2.07 : 2.31,
        machinery: Math.max(
          (1 - smooth(Math.hypot(x, z + 11.7), 0, 12)) * 0.42,
          (1 - smooth(x, -12, -5)) * smooth(z, -13, -10) * (1 - smooth(z, 9, 13)),
        ),
      }
    },
    onContact(x, z, surface, force) {
      if (surface === 'water') pool.contact(x, z, force)
    },
  })
  function simulate(dt: number) {
    fan(w.time.value)
    delta = dt
    gait.update(dt, prefs)
    pool.update(dt, prefs.movement)
  }
  const dtSafe = (current: number, target: number, dt: number) =>
    dt <= 0 ? target : MathUtils.damp(current, target, 3.1, dt)
  w.onFrame = simulate
  w.beforeRender = (r, scene, camera) => {
    const { x, z } = camera.position
    const outside = Math.max(smooth(x, 6.5, 9.2), smooth(-z, 10.2, 14.4))
    const dimmer = Math.max(smooth(-x, 7.4, 10.5), smooth(z, 11, 13.5)) * (1 - outside)
    const brightness = (1.14 + 0.99 * dimmer - 0.49 * outside) * prefs.exposure
    w.pipeline.exposure.value = dtSafe(w.pipeline.exposure.value, brightness, delta)
    camera.getWorldDirection(f.common.direction.value)
    w.pipeline.temporal = prefs.temporal && w.budget.scale > 0.77
    w.pipeline.shafts.value = prefs.shafts ? 1.55 - 0.96 * outside : 0
    w.pipeline.aa.value = !w.pipeline.temporal && w.budget.scale > 0.64
    for (const reef of below) reef.visible = !behindSeawall(camera.position, reef.geometry.boundingBox!)
    beam.visible = climate.cloudCover.value > 0 || climate.lamplight.value > 0.05
    mirror.enabled = prefs.reflections
    const { width, height } = w.stats()
    const ratio = w.budget.scale > 0.77 ? 0.59 : 0.39
    mirror.draw(r, scene, camera, width * ratio, height * ratio)
  }
  w.onDispose = () => {
    if (!externalSound) sound.dispose()
    mirror.dispose()
  }
  return { w, sound, mirror, prefs, lamp: f.common.lamp, simulate, gait }
}
