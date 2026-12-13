import { climate, climateGLSL } from './climate.js'
import { ShaderMaterial } from 'three'
import type { Grid, Vec3, BakeBox } from '@nyaughh/lantern/bake'

export const sun: Vec3 = [0.48, 0.33, -1]
export const grid: Grid = { min: [-16, 0.12, -20], max: [16, 9.12, 22], size: [41, 10, 53] }
export const trees = [
  [-5.6, 10.2, 1.14, 0],
  [6.9, 8.3, 1.09, 1],
  [-13.2, 5.6, 0.9, 2],
  [4.8, -5, 0.86, 0],
  [-4.75, -11, 0.97, 1],
  [9, -13, 1.3, 2],
  [-11, 17, 1.05, 1],
  [10, 16, 1.2, 0],
  [-6.8, 24, 1.2, 2],
  [6.4, 23, 1.2, 1],
  [15, 3, 1.22, 0],
  [-18, -2, 1.1, 0],
  [-16, -15, 0.79, 2],
  [16, 21, 1.23, 2],
  [7.2, -22.4, 1.36, 0],
  [-7.5, -26, 0.89, 1],
  [17, -6, 1.17, 1],
  [-18, 9, 1.13, 0],
]
export const lamps = [13, 7.5, 0, -6, -12, -18]
export const gateZ = 3
const ramp = (d: number) => {
  const u = Math.min(1, Math.max(0, d))
  return u * u * (3 - 2 * u)
}
export const ground = (x: number, z: number) => {
  const edge = Math.max(0, Math.abs(x) - 1.65)
  const hillside = Math.sin(x * 0.63 + z * 0.31) * 0.35 + Math.cos(z * 0.59) * 0.15 + 0.18 + edge * 0.055
  const rise = Math.min(1, Math.max(0, (9 - z) / 4.9)) * 1.05
  if (edge === 0 && Math.abs(z) <= 21) return rise
  // Level terraces for the terminal shrine and the south lookout.
  const north = ramp((-z - 19.5) / 2) * ramp((8.4 - Math.abs(x)) / 2.4)
  const south = ramp((z - 19) / 2) * ramp((7.1 - Math.abs(x)) / 2.4)
  const shelf = rise + Math.min(1, edge * 0.44) * hillside * (1 - north - south)
  const dx = Math.max(0, Math.abs(x) - 25)
  const dz = Math.max(0, Math.abs(z) - 25 - 4 * north)
  if (!dx && !dz) return shelf
  // Fold the plateau into a saddle and a second, wooded foothill. The outer
  // rows run beneath the closed distant ranges, below the cloud layer.
  const d = Math.hypot(dx, dz)
  const fold = Math.sin(x * 0.135 + Math.cos(z * 0.127)) + Math.sin(z * 0.147 - x * 0.057)
  const fall = ramp(d / (17 + 2.3 * fold))
  const shoulder = ramp((d - 14) / 22) * (1 - ramp((d - 39) / 19))
  const spur = 9 + 5.1 * Math.sin(x * 0.12 + z * 0.067) + 5.5 * Math.cos(z * 0.108 - x * 0.053)
  const valley = -17 + 2.7 * fold + shoulder * spur - 0.29 * d + 0.21 * hillside
  return shelf + fall * (valley - shelf)
}

export function proxies() {
  const boxes: BakeBox[] = []
  const stone: Vec3 = [0.29, 0.27, 0.25],
    red: Vec3 = [0.48, 0.045, 0.018]
  function add(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    albedo: Vec3,
    emission?: Vec3,
  ) {
    boxes.push({ min: [x - w / 2, y, z - d / 2], max: [x + w / 2, y + h, z + d / 2], albedo, emission })
  }
  add(0, -3, 0, 44, 3, 56, stone)
  add(0, 0, -10, 42, 1.04, 28, stone)
  for (let i = 0; i < 9; i++) add(0, 0, 4.3 + i * 0.54, 36, 1.05 - i * 0.117, 0.54, stone)
  for (const s of [-1, 1]) {
    add(s * 2.37, 1, 3, 0.53, 5.66, 0.53, red)
    for (const z of lamps) {
      const x = s * 2.32,
        y = ground(x, z)
      add(x, y, z, 0.48, 1.1, 0.48, stone)
      add(x, y + 1.1, z, 0.42, 0.5, 0.42, stone, [5.2, 1.55, 0.22])
      add(x, y + 1.6, z, 0.88, 0.24, 0.88, stone)
    }
  }
  add(0, 5.42, 3, 6.8, 0.24, 0.32, red)
  add(0, 6.6, 3, 7.8, 0.53, 0.58, red)
  // A shaded prayer hall at the upper end of the approach.
  add(0, 0.85, -25.8, 9.5, 3.98, 5.8, [0.21, 0.085, 0.052])
  add(0, 4.78, -25.8, 11.4, 0.52, 8.4, [0.065, 0.066, 0.059])
  for (const s of [-1, 1])
    add(s * 2.65, 2.18, -22.84, 2.1, 1.8, 0.08, [0.36, 0.24, 0.15], [1.8, 0.63, 0.17])
  for (const [x, z, k] of trees) {
    add(x, ground(x, z), z, 0.75 * k, 5 * k, 0.75 * k, [0.11, 0.06, 0.05])
    add(x, ground(x, z) + 4.85 * k, z, 5.8 * k, 2.3 * k, 5 * k, red)
  }
  return boxes
}

export function landmarkMaterial() {
  return new ShaderMaterial({
    uniforms: { ...climate },
    vertexColors: true,
    vertexShader:
      climateGLSL +
      `
      varying vec3 vColor;
      void main(){
        vec3 p = (modelMatrix*vec4(position,1.)).xyz;
        vec3 n = normalize(mat3(modelMatrix)*normal);
        vec3 lit = vec3(.45,.55,.66)*(.75+.35*n.y)
          + vec3(2.2,1.42,.82)*max(0.,dot(n,normalize(vec3(.48,.33,-1.))));
        float veil = clamp(1.-exp(-.006*distance(p,cameraPosition)-max(0.,3.-p.y)*.19),0.,1.);
        vColor = mix(color*lit, mix(vec3(.26,.36,.42),vec3(.28,.365,.46)+pow(max(dot(normalize(p-cameraPosition),normalize(vec3(.48,.33,-1.))),0.),6.)*vec3(.84,.54,.26),smoothstep(2.,19.,3.-p.y)), veil);
        vColor*=skylight;
        if(color.r>0.68 && color.g<color.r*.33) vColor+=color*lamplight*1.33;
        vColor=haze(vColor,distance(p,cameraPosition));
        gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: 'varying vec3 vColor; void main(){ gl_FragColor = vec4(vColor,1.); }',
  })
}
