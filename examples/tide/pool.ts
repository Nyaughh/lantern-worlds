import { BufferGeometry, Float32BufferAttribute, MathUtils } from 'three'
import type { Walker, World } from '@nyaughh/lantern'

export const poolY = -0.048
export const rim = { x: 4.15, z: 8.35 }
export const access = [
  [-1, 3.75],
  [1, -5.95],
  [1, 4.2],
] as const
export const railOffset = 0.68
export const entryX = 3.83
export const landingY = -0.146
export const isBasin = (x: number, z: number) => Math.abs(x) < rim.x && Math.abs(z) < rim.z

// Tiled ledges run continuously around the channel. A walker can climb out in
// any direction even at the corners and never needs to find a ladder or jump.
const terraces = [
  { x: rim.x, z: 7.4, y: -0.29 },
  { x: 3.55, z: 6.8, y: -0.48 },
  { x: 3.15, z: 6.4, y: -0.67 },
  { x: 2.75, z: 6.0, y: -0.86 },
  { x: 2.35, z: 5.6, y: -1.05 },
  { x: 1.95, z: 5.2, y: poolY - 1.2 },
]

export function bed(x: number, z: number) {
  if (!isBasin(x, z)) return 0
  const u = Math.abs(x),
    v = Math.abs(z)
  if (v > terraces[0].z) return landingY
  if (u > entryX) {
    for (const [side, mid] of access) if (side * x > 0 && Math.abs(z - mid) < railOffset) return landingY
  }
  for (let i = 1; i < terraces.length; i++) {
    if (u >= terraces[i].x || v >= terraces[i].z) return terraces[i - 1].y
  }
  return terraces[terraces.length - 1].y
}

/** Keep the whole passage between the paired handrails clear. */
export function poolRails(player: Walker) {
  for (const [side, mid] of access) {
    for (const z of [mid - railOffset, mid + railOffset]) {
      player.box(
        [Math.min(side * 3.43, side * 4.68) - 0.04, -0.48, z - 0.04],
        [Math.max(side * 3.43, side * 4.68) + 0.04, 0.95, z + 0.04],
      )
    }
  }
}

/** The dry hall bake uses a single slab to approximate the pool's indirect
 * light. Project that same chart onto the actual submerged treads and risers. */
export function channel() {
  const position: number[] = [],
    indices: number[] = []
  type Corner = [number, number]
  const corners = ({ x, z }: (typeof terraces)[number]): Corner[] => [
    [-x, -z],
    [-x, z],
    [x, z],
    [x, -z],
  ]
  function quad(a: Corner, b: Corner, c: Corner, d: Corner, top: number, bottom = top) {
    const k = position.length / 3
    position.push(a[0], top, a[1], b[0], top, b[1], c[0], bottom, c[1], d[0], bottom, d[1])
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  let outer = corners(terraces[0])
  for (let i = 1; i < terraces.length; i++) {
    const y = terraces[i - 1].y,
      inner = corners(terraces[i])
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4
      quad(outer[j], outer[k], inner[k], inner[j], y)
      quad(inner[j], inner[k], inner[k], inner[j], y, terraces[i].y)
    }
    outer = inner
  }
  quad(outer[0], outer[1], outer[2], outer[3], terraces[terraces.length - 1].y)
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(position, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export function immersion(x: number, z: number) {
  return MathUtils.smoothstep(poolY - bed(x, z), 0, 1.2)
}

/** Step sounds stay on Gait's physical clock. A separate crossing pulse makes
 * the water respond even if the leading foot stops just inside the pool. */
export function poolMotion(
  w: Pick<World, 'player' | 'time' | 'camera'> & { controls: { enabled: boolean } },
  splash: (x: number, z: number, force: number) => void,
) {
  let lastX = Infinity,
    lastZ = Infinity,
    lastWet = false,
    lastHit = -Infinity
  function contact(x: number, z: number, force: number) {
    lastHit = w.time.value
    splash(x, z, force * (1 - 0.29 * immersion(x, z)))
  }
  function update(dt: number, motion: boolean) {
    const { player, camera } = w
    const { x, y, z } = player.position
    const wet = isBasin(x, z) && y < poolY
    const deep = MathUtils.smoothstep(poolY - y, 0.25, 1.2)
    if (deep > 0) {
      // Keep the viewpoint on the air side even when crouching or landing.
      camera.position.y = Math.max(poolY + 0.2, camera.position.y)
      if (motion && player.grounded) camera.position.y += 0.014 * deep * Math.sin(w.time.value * 2.26)
    }
    const d = Math.hypot(x - lastX, z - lastZ)
    if (w.controls.enabled && dt > 0 && dt < 0.3 && d < 0.75) {
      const since = w.time.value - lastHit
      if (wet !== lastWet && since > 0.1) contact(wet ? x : lastX, wet ? z : lastZ, wet ? 1.25 : 0.74)
      else if (wet && deep > 0.25 && d > dt * 0.2 && since > 0.24)
        contact(x + (0.29 * (x - lastX)) / d, z + (0.29 * (z - lastZ)) / d, 0.69)
    }
    lastWet = wet
    lastX = x
    lastZ = z
  }
  return { contact, update }
}
