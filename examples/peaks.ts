import { climate, climateGLSL } from './climate.js'
import * as THREE from 'three'

// Elevation profiles are art directed from the shrine. Each tuple gives a
// bearing from north, rise per metre of radius and half width in degrees.
interface Range {
  radius: number
  steps: number
  rows: number
  trees: number
  crests: [number, number, number][]
}

const ranges: Range[] = [
  {
    radius: 92,
    steps: 1536,
    rows: 17,
    trees: 10800,
    crests: [
      [-166, 0.35, 38],
      [-115, 0.51, 35],
      [-85, 0.26, 38],
      [-63, 0.37, 31],
      [-44, 0.56, 19],
      [-36, 0.32, 14],
      [-27, 0.13, 15],
      [38, 0.29, 15],
      [49, 0.62, 19],
      [64, 0.42, 26],
      [97, 0.28, 53],
      [133, 0.54, 32],
      [155, 0.31, 31],
    ],
  },
  {
    radius: 162,
    steps: 1152,
    rows: 13,
    trees: 5900,
    crests: [
      [-178, 0.37, 52],
      [-138, 0.56, 39],
      [-90, 0.49, 32],
      [-52, 0.59, 32],
      [-33, 0.41, 19],
      [-21, 0.19, 18],
      [-9, 0.08, 16],
      [17, 0.09, 15],
      [33, 0.23, 23],
      [39, 0.46, 18],
      [76, 0.51, 33],
      [110, 0.38, 43],
      [158, 0.28, 42],
    ],
  },
  {
    radius: 265,
    steps: 896,
    rows: 9,
    trees: 1700,
    crests: [
      [-152, 0.54, 45],
      [-108, 0.48, 41],
      [-72, 0.44, 44],
      [-36, 0.47, 34],
      [-20, 0.33, 25],
      [-13, 0.31, 19],
      [9, 0.21, 14],
      [16, 0.16, 20],
      [35, 0.28, 20],
      [63, 0.58, 32],
      [99, 0.49, 32],
      [126, 0.42, 45],
      [175, 0.51, 44],
    ],
  },
  {
    radius: 391,
    steps: 704,
    rows: 7,
    trees: 0,
    crests: [
      [-168, 0.53, 52],
      [-125, 0.49, 39],
      [-80, 0.58, 35],
      [-48, 0.59, 29],
      [-25, 0.45, 28],
      [-5, 0.27, 17],
      [2, 0.21, 21],
      [14, 0.29, 20],
      [29, 0.23, 26],
      [48, 0.43, 29],
      [83, 0.55, 45],
      [119, 0.52, 38],
      [153, 0.49, 40],
    ],
  },
]

// A periodic signal keeps both geometry and shading continuous at the seam.
function ridge(seed: number, t: number, cycles: number) {
  const x = (t - Math.floor(t)) * cycles
  const i = Math.floor(x)
  function value(k: number) {
    let h = Math.imul(k ^ seed, 0x45d9f3b)
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b)
    return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1
  }
  return THREE.MathUtils.lerp(value(i), value((i + 1) % cycles), x - i)
}

function skyline(range: Range, bearing: number) {
  let top = -0.045
  for (const [center, rise, spread] of range.crests) {
    const delta = Math.abs(bearing - center)
    const d = Math.min(delta, 360 - delta) / spread
    if (d < 1) {
      const peak = rise - (rise + 0.045) * Math.pow(d, 1.17)
      // Round the saddle between two cliffs.
      top = Math.max(top, peak) + Math.max(0, 0.04 - Math.abs(top - peak)) ** 2 / 0.16
    }
  }
  return top
}

const vertexShader = /* glsl */ `
  varying vec3 vWorld, vNormal, vTint;
  #ifdef PINES
    attribute vec3 crown;
    varying vec3 vCrown;
  #endif
  void main() {
    vWorld = (modelMatrix * vec4(position, 1.)).xyz;
    vNormal = normal;
    vTint = color;
    #ifdef PINES
      vCrown = crown;
    #endif
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
  }
`

const fragmentShader = /* glsl */ `
  varying vec3 vWorld, vNormal, vTint;
  #ifdef PINES
    varying vec3 vCrown;
  #endif
  float hash(vec2 p) {
    vec3 a = fract(p.xyx * vec3(.1031, .1030, .0973));
    a += dot(a, a.yzx + 33.33);
    return fract((a.x + a.y) * a.z);
  }
  float noise2d(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f*f*(3. - 2.*f);
    return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x),
               mix(hash(i+vec2(0.,1.)), hash(i+1.), f.x), f.y);
  }
  float stone(vec3 p) {
    // Adjacent horizontal slices share values. This keeps the rock grain
    // continuous on cliffs facing every compass direction.
    vec2 shift = vec2(17.,103.);
    vec2 uv = p.xz + floor(p.y)*shift;
    return mix(noise2d(uv),noise2d(uv+shift),smoothstep(0.,1.,fract(p.y)));
  }
  void main() {
    vec3 sun = normalize(vec3(.48, .33, -1.));
    vec3 ray = normalize(vWorld - cameraPosition);
    float facing = max(0., dot(ray, sun));
    float air = pow(facing, 8.);
    float halo = pow(facing, 45.);
    float radius = length(vWorld.xz);
    float elevation = vWorld.y / (6. + radius*.086);
    vec3 floorMist = vec3(.28,.365,.46) + pow(facing,6.)*vec3(.84,.54,.26);
    if (elevation <= -.55) {
      gl_FragColor = vec4(haze(floorMist*skylight, radius), 1.);
      return;
    }
    vec3 pigment = vTint;
    #ifdef PINES
      // A single, irregular cutout per cedar. Keep the trunk below the crown.
      float height = vCrown.y;
      float x = abs(vCrown.x);
      float id = vCrown.z;
      float tier = height * (6. + 5.*id) + .48*x + .25*id*sign(vCrown.x);
      float branch = .38 + .48*fract(1.-tier) + .23*hash(floor(vec2(vCrown.x*8.,tier)+id*30.));
      float width = pow(max(0., 1.-height), .71) * branch * smoothstep(.05, .22, height);
      if (x > max(.06*(1.-height), width)) discard;
      pigment *= .60 + .37*height + .24*branch;
    #else
      // Fine, vertically streaked rock breaks up the longer geometric folds.
      vec3 q = vWorld * vec3(1.,.45,1.);
      float fold = stone(q*.67);
      float fault = stone(q*1.75 + 1.55*fold);
      float grit = stone(q*6.4 + 1.8*fault);
      vec3 face = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
      vec3 n = normalize(mix(vNormal, face, .37));
      float moss = smoothstep(.12, .62, n.y + .45*(fold-.5));
      pigment *= mix(vec3(1.50,1.31,1.28), vec3(.84,.97,.83), moss);
      pigment *= .37 + .61*fold + .42*fault + .32*grit;
      float light = max(0., dot(n, sun) + (grit-.5)*.35 + (fault-.5)*.23);
      pigment += vec3(.325,.185,.082) * light * (.05 + .71*fold + .66*fault);
    #endif

    // Aerial perspective, with a low bank of broken, sunlit valley fog.
    float far = smoothstep(70., 425., radius);
    vec2 p = vWorld.xz*.073 + vec2(.037,.16)*vWorld.y;
    p += .95*noise2d(p*.58 - vWorld.xz*.075);
    float cloud = noise2d(p) + .5*noise2d(p*2.26) + .2*noise2d(p*5.83);
    float bank = 1. - smoothstep(-.75, 1.94, elevation + (cloud-.85)*.72);
    vec3 veil = mix(vec3(.23,.337,.39), vec3(.65,.626,.55), far);
    veil += (air*.24 + halo*.18) * vec3(1.,.55,.23);
    vec3 mist = mix(vec3(.31,.39,.43), vec3(1.14,.96,.73), sqrt(far));
    mist += (air*.43 + halo*.27)*vec3(1.,.62,.25);
    vec3 col = mix(pigment, veil, .025 + .79 * pow(far,.65));
    col += vec3(1.,.55,.23) * (.053*air + .16*halo);
    col = mix(col, mist, bank);
    col = mix(floorMist, col, smoothstep(-.55,.54,elevation));
    col*=skylight;
    col+=horizonTint*(1.-daylight)*(1.-cloudCover)*air*(.23+far*.56);
    gl_FragColor = vec4(haze(col, radius), 1.);
  }
`

/** A closed landscape with parallax between ranges, rendered in two draws. */
export function addPeaks(scene: THREE.Scene, seed: number): void {
  // The lowest row of the inner ring fans into this point below the fog.
  const vertices: number[] = [0, -130, 0],
    colors: number[] = [0, 0, 0],
    faces: number[] = []
  const trees: number[] = [],
    foliage: number[] = [],
    crowns: number[] = [],
    quads: number[] = []
  let state = seed | 0
  function rand() {
    state = (Math.imul(state, 1664525) + 1013904223) | 0
    return (state >>> 0) / 4294967296
  }
  const point = new THREE.Vector3()
  const corner = new THREE.Vector3()
  const across = new THREE.Vector3()
  const along = new THREE.Vector3()
  const sun = new THREE.Vector3(0.48, 0.33, -1).normalize()
  for (const range of ranges) {
    const { radius, steps, rows } = range
    const start = vertices.length / 3
    const key = (seed ^ radius) | 0
    for (let i = 0; i < steps; i++) {
      const t = i / steps - 0.5
      const x = Math.sin(t * Math.PI * 2)
      const z = -Math.cos(t * Math.PI * 2)
      const head = skyline(range, t * 360)
      const wall = ridge(key, t, 16) * 0.061
      const lean = ridge(key + 1, t, 19) * 0.013
      for (let j = 0; j <= rows; j++) {
        const slope = (rows - j) / rows
        const s = t + slope * lean + 0.0018 * Math.sin(j * 0.74 + t * 16 * Math.PI)
        const rib = ridge(key + 2, s, 46)
        const spur = ridge(key + 3, s + slope * 0.003, 103)
        const seam = ridge(key + 4, s - slope * 0.002, 235)
        const crack = ridge(key + 5, s, 471)
        const boulder = ridge(key + 21 + j, t, 97)
        const rough = 0.056 * rib + 0.033 * spur + 0.016 * seam + 0.009 * crack + 0.008 * boulder
        const r = radius * (1 + wall - 0.255 * slope - 0.058 * rib - 0.016 * spur - 0.011 * boulder)
        const h = head + rough - slope * (0.28 + Math.max(0.06, head) * 0.74) - 0.18 * slope * slope
        const shade = 1 + 0.21 * rib + 0.14 * spur + 0.11 * seam + 0.05 * crack
        vertices.push(r * x, j === 0 ? -radius * 1.4 : radius * h, r * z)
        colors.push(0.021 * shade, 0.052 * shade, 0.064 * shade)
        if (j < rows) {
          const a = start + i * (rows + 1) + j
          const b = start + ((i + 1) % steps) * (rows + 1) + j
          faces.push(a, b, a + 1, b, b + 1, a + 1)
          if (!j && range === ranges[0]) faces.push(b, a, 0)
        }
      }
    }

    for (let i = 0; i < range.trees; i++) {
      const section = Math.floor(rand() * steps)
      // Sample a triangle on the actual slope so roots stay anchored, even
      // on the sharp silhouettes. Bias the distribution towards the crest.
      const row = rows - 1 - Math.floor(rand() ** 3.1 * (rows - 1))
      const first = rand() < 0.5
      const a = start + section * (rows + 1) + row
      const b = start + ((section + 1) % steps) * (rows + 1) + row
      const u = rand(),
        v = rand() * (1 - u)
      point.fromArray(vertices, (first ? a : b + 1) * 3).multiplyScalar(u)
      point.addScaledVector(corner.fromArray(vertices, b * 3), v)
      point.addScaledVector(corner.fromArray(vertices, (a + 1) * 3), 1 - u - v)
      if (point.y < -2 || ridge(key + 6, section / steps, 67) + rand() < 0.15) continue
      // Avoid growing trees on bare vertical rock. Carry some of the local
      // slope lighting into the grove to seat it against the exposed cliff.
      corner.fromArray(vertices, a * 3)
      across.fromArray(vertices, b * 3).sub(corner)
      along.fromArray(vertices, (a + 1) * 3).sub(corner)
      const normal = across.cross(along).normalize()
      if (row < rows - 1 && normal.y < 0.39) continue
      const light = Math.max(0, normal.dot(sun))
      const size = (0.83 + rand() ** 2 * 2.06) * (radius > 200 ? 1.19 : 1)
      const width = size * (0.13 + 0.16 * rand())
      const scale = width / Math.hypot(point.x, point.z)
      const id = rand()
      const shade = 0.64 + 0.47 * id
      const index = trees.length / 3
      for (const y of [0, 1]) {
        for (const side of [-1, 1]) {
          trees.push(
            point.x - side * scale * point.z,
            point.y + (y - 0.09) * size,
            point.z + side * scale * point.x,
          )
          foliage.push(
            0.018 * shade + 0.078 * light,
            0.043 * shade + 0.061 * light,
            0.046 * shade + 0.017 * light,
          )
          crowns.push(side, y, id)
        }
      }
      quads.push(index, index + 1, index + 2, index + 1, index + 3, index + 2)
    }
  }
  function batch(name: string, xyz: number[], tint: number[], indices: number[], pine = false) {
    const mesh = new THREE.BufferGeometry()
    mesh.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3))
    mesh.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3))
    mesh.setIndex(indices)
    if (pine) mesh.setAttribute('crown', new THREE.Float32BufferAttribute(crowns, 3))
    else mesh.computeVertexNormals()
    const material = new THREE.ShaderMaterial({
      vertexColors: true,
      vertexShader,
      uniforms: { ...climate },
      fragmentShader: climateGLSL + fragmentShader,
      toneMapped: false,
      side: THREE.DoubleSide,
      defines: pine ? { PINES: 1 } : {},
    })
    const object = new THREE.Mesh(mesh, material)
    object.name = name
    // Let early depth testing skip the mountains behind the shrine.
    object.renderOrder = pine ? 3 : 2
    scene.add(object)
  }
  batch('Mist ridges', vertices, colors, faces)
  batch('Distant cedars', trees, foliage, quads, true)
}
