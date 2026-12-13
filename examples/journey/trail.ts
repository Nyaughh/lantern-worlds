import { CatmullRomCurve3, Vector3 } from 'three'
import { ground } from '../layout.js'
import type { Quality, World } from '@nyaughh/lantern'

// A closed promenade that includes the lateral views, both endpoints,
// tree canopy, carved lanterns, and the new prayer hall.
const keys = [
  [0, 16, 0, 0.1],
  [-0.46, 14, 0.91, -0.09],
  [0, 11.2, 0.38, 0.09],
  [-0.28, 7.9, -0.08, 0.18],
  [0.65, 4, -0.3, 0.04],
  [0.81, 1.5, -0.93, -0.15],
  [0, -3, 0.12, 0.1],
  [-1.1, -8.25, 0.574, 0.148],
  [-0.4, -12, 0.17, 0.055],
  [0, -16.2, 0, 0.08],
  [0.77, -19.87, -0.42, 0.05],
  [1.27, -18.97, -1.48, -0.12],
  [1.36, -16.4, -2.95, 0.11],
  [0.52, -9.5, -3.35, 0.11],
  [-0.64, -2.8, -3.67, 0.24],
  [-0.1, 5.58, -3.07, -0.05],
  [1, 12.5, -3.39, 0.05],
  [0.5, 19.58, -3.11, 0.01],
  [-0.68, 18.8, -4.57, 0.16],
  [0, 16, -Math.PI * 2, 0.1],
]
const path = new CatmullRomCurve3(
  keys.map(([x, z]) => new Vector3(x, 0, z)),
  false,
  'catmullrom',
  0.3,
)
export function attach(game: { w: World; simulate(dt: number): void }) {
  const { w } = game
  let frames = 0,
    t = 0
  Object.assign(window, {
    w,
    trail: game,
    benchmark: {
      ready: true,
      stats: () => ({ ...w.stats(), frames }),
      start: (quality: Quality) => {
        w.setQuality(quality)
        t = 0
        w.onFrame = (dt) => {
          frames++
          t += dt
          const f = (t / 15) % 1,
            s = f * (keys.length - 1),
            i = Math.floor(s),
            v = s - i
          const angle = (j: number) => keys[i][j] + (keys[i + 1][j] - keys[i][j]) * v * v * (3 - 2 * v)
          const p = path.getPoint(f)
          w.player.teleport([p.x, ground(p.x, p.z), p.z], angle(2), angle(3))
          w.player.apply(w.camera)
          game.simulate(dt)
        }
      },
    },
  })
}
