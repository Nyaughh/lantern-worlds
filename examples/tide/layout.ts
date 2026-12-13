import type { BakeBox, Grid, Vec3 } from '@nyaughh/lantern/bake'
import { charts } from '@nyaughh/lantern'

export const sun: Vec3 = [1, 0.296, -0.65]
export const grid: Grid = { min: [-14.8, 0.09, -12], max: [8.5, 7.3, 17.9], size: [37, 11, 47] }
export const poolY = -0.048
export const isBasin = (x: number, z: number) => Math.abs(x) < 4.15 && Math.abs(z) < 8.35
export function bed(x: number, z: number) {
  if (!isBasin(x, z)) return 0
  return Math.abs(z) > 7.4 ? -0.146 : -0.29
}
export function foot(x: number, z: number) {
  if (isBasin(x, z)) return 'water' as const
  if (z < -12.1 || (z > 12 && x < 8)) return 'wood' as const
  if (x > 10.4 && x < 19.6 && z > -10 && z < 15)
    return Math.abs(z) < 1.17 ? ('gravel' as const) : ('grass' as const)
  return 'stone' as const
}
export type Finish =
  | 'floor'
  | 'wall'
  | 'tile'
  | 'concrete'
  | 'wood'
  | 'paint'
  | 'metal'
  | 'rubber'
  | 'brass'
  | 'rock'
  | 'grass'
  | 'gravel'
export interface Part extends BakeBox {
  center: Vec3
  size: Vec3
  color: number
  kind: Finish
  solid: boolean
}
const reflectance: Record<Finish, Vec3> = {
  floor: [0.28, 0.28, 0.27],
  wall: [0.49, 0.47, 0.4],
  tile: [0.11, 0.29, 0.27],
  concrete: [0.36, 0.35, 0.31],
  wood: [0.3, 0.19, 0.115],
  paint: [0.18, 0.23, 0.25],
  metal: [0.13, 0.15, 0.16],
  brass: [0.45, 0.21, 0.09],
  rubber: [0.05, 0.06, 0.07],
  rock: [0.15, 0.16, 0.14],
  grass: [0.23, 0.24, 0.09],
  gravel: [0.32, 0.3, 0.2],
}
const parts: Part[] = []
function part(
  kind: Finish,
  color: number,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  solid = true,
) {
  parts.push({
    center: [x, y, z],
    size: [sx, sy, sz],
    kind,
    color,
    solid,
    albedo: reflectance[kind],
    min: [x - sx / 2, y - sy / 2, z - sz / 2],
    max: [x + sx / 2, y + sy / 2, z + sz / 2],
  })
}
const pale = 0xede8da,
  stone = 0xc6c3b6,
  teal = 0x548587
// Perimeter and walk-in tidal tank. A continuous path surrounds all four sides.
part('floor', pale, -9.65, -0.19, 0, 11, 0.38, 24, false)
part('floor', pale, 6.075, -0.19, 0, 3.85, 0.38, 24, false)
for (const s of [-1, 1]) {
  part('floor', pale, 0, -0.19, s * 10.175, 8.3, 0.38, 3.65, false)
  part('tile', teal, 0, -0.218, s * 7.875, 8.3, 0.144, 0.95, false)
}
part('tile', 0x65999a, 0, -0.44, 0, 8.3, 0.3, 16.7, false)
// North elevations and two exterior exits.
for (const s of [-1, 1]) {
  part('wall', pale, s * 7.59, 3.75, -12, 0.98, 7.5, 0.36)
  part('wall', pale, s * 5.85, 5.28, -12, 2.5, 4.44, 0.36)
}
part('wall', pale, 0, 3.75, -12, 9.2, 7.5, 0.36)
part('concrete', stone, 0, 3.68, -11.73, 16, 0.34, 0.56)
part('wall', stone, -11.57, 2.24, -11.17, 7.16, 4.48, 0.34)
part('wall', stone, -15.15, 2.24, 3.43, 0.3, 4.48, 29.42)
part('concrete', stone, -11.55, 4.35, 0.375, 7.25, 0.3, 23.15)
// High clerestory on the west side, deep service openings at walking height.
part('wall', pale, -8, 5.705, 0, 0.36, 3.73, 24)
for (const z of [-10, -2, 6]) part('wall', stone, -8, 1.92, z, 0.36, 3.84, 3.93)
for (const x of [-7.85, 7.85]) {
  for (let i = 0; i <= 6; i++) {
    const z = i * 4 - 12
    part('concrete', stone, x, 3.69, z, 0.56, 7.38, 0.52)
  }
}
part('wall', pale, 7.99, 6.9, 0, 0.38, 1.26, 24)
for (let i = 0; i < 6; i++) if (i !== 3) part('wall', pale, 7.99, 0.36, 4 * i - 10, 0.38, 0.72, 3.7)
// Concrete roof plates, long skylights between them and transverse ribs.
for (const x of [-5.65, 0, 5.65]) part('concrete', 0xa8a69c, x, 7.63, 0, x === 0 ? 4 : 4.85, 0.26, 24.64)
// Project the two end lintels beyond the plaster. A flush face would fight
// the wall for the same depth across its full width, especially from the pier.
for (let i = 0; i <= 6; i++) {
  if (i === 0 || i === 6) part('concrete', stone, 0, 7.16, 4 * i - 12, 16.14, 0.76, 0.48)
  else part('concrete', stone, 0, 7.14, 4 * i - 12, 16.14, 0.72, 0.36)
}
// South side. A connected, low, timber-floored lab and changing area.
for (const [x, d] of [
  [-13.77, 2.76],
  [-8.1, 3.4],
  [0, 8.15],
  [7.35, 1.4],
])
  part('wall', pale, x, 1.78, 12, d, 3.56, 0.32)
part('wall', pale, 0, 5.42, 12, 16.05, 4.18, 0.37)
part('wood', pale, -3.58, -0.19, 15, 23.16, 0.38, 6, false)
part('concrete', stone, -3.52, 3.73, 15, 23.34, 0.42, 6.26)
part('wall', pale, -3.56, 1.78, 18, 23.35, 3.56, 0.3)
part('wall', stone, 8, 1.77, 16.21, 0.34, 3.54, 3.6)
part('wall', pale, -7.71, 1.77, 16, 0.29, 3.54, 4)
// Exterior sea deck and a courtyard broken up by a gravel drain.
part('wood', pale, 2.88, -0.23, -16, 36.16, 0.46, 8, false)
part('floor', pale, 9.2, -0.23, 3, 2.4, 0.46, 30, false)
part('floor', pale, 20.28, -0.23, 3, 1.36, 0.46, 30, false)
part('floor', pale, 15, -0.23, -11, 9.2, 0.46, 2, false)
part('floor', pale, 15, -0.23, 16.5, 9.2, 0.46, 3, false)
part('grass', pale, 15, -0.25, 2.5, 9.2, 0.48, 25, false)
part('gravel', stone, 15, -0.105, 0, 9.2, 0.21, 2.35, false)
export const structure = parts
export const atlas = charts(parts, 4)
export function proxies(): BakeBox[] {
  const boxes: BakeBox[] = [...parts]
  for (const z of [-7.4, -2.8, 1.8, 6.4])
    boxes.push({ min: [-15, 0, z - 1.1], max: [-12, 1.5, z + 1.1], albedo: [0.13, 0.22, 0.19] })
  for (const z of [-9, -4.5, 0, 4.5, 9])
    boxes.push({
      min: [-12.48, 3.88, z - 0.24],
      max: [-11.17, 3.99, z + 0.24],
      albedo: [0.8, 0.8, 0.8],
      emission: [3.5, 4.7, 4.2],
    })
  for (const x of [-12, -5, 1, 6])
    boxes.push({
      min: [x - 0.95, 3.1, 14.7],
      max: [x + 0.95, 3.21, 15.2],
      albedo: [0.8, 0.8, 0.8],
      emission: [4.2, 3.7, 2.4],
    })
  return boxes
}
