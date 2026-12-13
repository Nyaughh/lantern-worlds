import { CatmullRomCurve3, Vector3 } from 'three'
import type { Quality } from '@nyaughh/lantern'
import type { station } from './place.js'
import { bed } from './layout.js'

type Game = Awaited<ReturnType<typeof station>>
/** A repeatable orbit takes the same route and time regardless of the measured refresh rate.
 * The bench runs this at an accelerated pace to cover all sightlines in fifteen seconds. */
const points = [
  [-5.84, 10.23, -0.513, -0.035],
  [-5.5, 8.9, -0.31, -0.11],
  [-3.27, 8.96, -0.79, -0.23],
  [-1.8, 7.22, -0.89, -0.156],
  [0, 4.11, -0.47, -0.04],
  [1.54, 1.9, -0.77, 0.076],
  [3.62, 1.33, -1.19, -0.064],
  [6.31, 1.45, -1.62, -0.13],
  [9.63, 1.17, -1.31, -0.04],
  [12.23, 0.35, -1.93, -0.155],
  [14.2, 1.74, -2.04, -0.205],
  [12.3, 0.35, -0.28, -0.08],
  [9.35, -0.1, 0.38, 0.072],
  [9.24, -6.25, 0.91, 0.046],
  [9.2, -11.23, 0.43, 0.02],
  [8.7, -15.16, -0.045, 0.03],
  [4.2, -16.74, -0.095, 0.044],
  [0.37, -17.35, -0.143, 0.04],
  [-3, -16.48, 1.59, -0.061],
  [-5.89, -14.26, 3.05, 0.02],
  [-5.84, -10.33, 3.63, -0.05],
  [-6.17, -6.25, 3.84, -0.08],
  [-9.53, -6.09, 2.68, -0.124],
  [-10.34, -2.3, 2.59, -0.14],
  [-10.27, 4.9, 2.66, -0.1],
  [-10.63, 10, 3.18, -0.02],
  [-10.67, 13.2, 3.31, -0.19],
  [-7.4, 13.2, 4.36, -0.124],
  [-4.7, 13.24, 3.99, -0.165],
  [-4.88, 11.15, 5.59, -0.022],
  [-5.84, 10.23, 2 * Math.PI - 0.513, -0.035],
]
const path = new CatmullRomCurve3(
  points.map(([x, z]) => new Vector3(x, 0, z)),
  false,
  'catmullrom',
  0.35,
)
export function sample(t: number) {
  t = Math.max(0, Math.min(t, 1))
  const p = path.getPoint(t)
  const index = t * (points.length - 1),
    i = Math.min(Math.floor(index), points.length - 2),
    u = index - i
  const mix = (k: number) => points[i][k] + (points[i + 1][k] - points[i][k]) * u * u * (3 - 2 * u)
  return { x: p.x, z: p.z, yaw: mix(2), pitch: mix(3) }
}
export function attach(g: Game) {
  const { w } = g
  let frames = 0,
    t = 0
  Object.assign(window, {
    w,
    station: g,
    benchmark: {
      ready: true,
      stats: () => ({ ...w.stats(), frames }),
      start: (quality: Quality) => {
        t = 0
        w.setQuality(quality)
        w.onFrame = (dt) => {
          frames++
          t += dt
          const { x, z, yaw, pitch } = sample((t / 15) % 1)
          w.player.teleport([x, bed(x, z), z], yaw, pitch)
          w.player.apply(w.camera)
          g.simulate(dt)
        }
      },
    },
  })
}
