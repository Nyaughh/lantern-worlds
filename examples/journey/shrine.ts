import { ShaderMaterial, Mesh } from 'three'
import { Gait, type Soundscape } from '@nyaughh/lantern'
import { pass } from '../scene.js'
import { createOffering } from './offering.js'

export async function shrine(canvas: HTMLCanvasElement, sound: Soundscape) {
  const lamp = { value: 0 }
  const prefs = {
    movement: true,
    exposure: 1,
    reflections: false,
    crouching: false,
    shafts: true,
    temporal: true,
  }
  // Prepare the otherwise invisible hands with the map. Avoid compiling
  // their first-person shaders in the middle of the coin toss.
  let offering!: ReturnType<typeof createOffering>
  const w = await pass(canvas, (world) => {
    offering = createOffering(world, sound, prefs)
  })
  w.controls.enabled = false
  const gait = new Gait(w, sound, {
    baseFov: 55,
    portraitFov: 69,
    environment: (x) => ({
      surface: Math.abs(x) < 1.79 ? 'stone' : Math.abs(x) < 2.14 ? 'gravel' : 'grass',
      speed: Math.abs(x) < 2 ? 2.31 : 2.05,
      water: 0,
      indoor: 0,
      machinery: 0,
    }),
  })
  w.scene.traverse((node) => {
    if (
      node instanceof Mesh &&
      node.material instanceof ShaderMaterial &&
      node.material.uniforms.torchPower
    ) {
      node.material.uniforms.torchPower = lamp
    }
  })
  function simulate(dt: number) {
    gait.update(dt, prefs)
    offering.update(dt)
  }
  w.onFrame = simulate
  w.beforeRender = () => {
    w.pipeline.exposure.value = 0.92 * prefs.exposure
    w.pipeline.shafts.value = prefs.shafts ? 1.35 : 0
    w.pipeline.temporal = prefs.temporal && w.budget.scale > 0.77
    w.pipeline.aa.value = !w.pipeline.temporal && w.budget.scale > 0.64
  }
  return { w, prefs, simulate, lamp, sound, gait, offering }
}
