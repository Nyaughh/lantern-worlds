import { climate, climateGLSL } from '../climate.js'
import * as T from 'three'
import { Batch, seeded, type World } from '@nyaughh/lantern'

type Finish = 'metal' | 'paint' | 'concrete' | 'brass' | 'wood' | 'rubber' | 'rock'
type Point = [number, number, number]

// A sloping foot, a sharp break in the face and a chipped upper edge.
// Each block has its own plan but shares the dip of the bedrock.
export function crag(random: () => number, cut = false) {
  const points: number[] = []
  const sides = 7
  const ring = Array.from({ length: sides }, (_, i) => {
    const a = ((i + random() * 0.37) * Math.PI * 2) / sides,
      d = 0.75 + 0.38 * random()
    return [Math.cos(a) * d, Math.sin(a) * d, random()]
  })
  const triangle = (a: Point, b: Point, c: Point) => points.push(...a, ...b, ...c)
  const bottom: Point[] = [],
    undercut: Point[] = [],
    lip: Point[] = [],
    rim: Point[] = [],
    top: Point[] = []
  for (const [x, z, n] of ring) {
    bottom.push([x * 1.19 - 0.21, -0.09 * n, z * 1.16])
    rim.push([x, 0.73 + n * 0.23, z])
    top.push([x * (0.48 + n * 0.43) + 0.08, 0.99 + n * 0.055 + x * 0.066, z * (0.8 - n * 0.16)])
    if (cut) {
      const seam = 0.52 + 0.168 * x - 0.086 * z + 0.059 * n
      undercut.push([x * (0.88 + 0.14 * n) - 0.089, seam - 0.054, z * (0.935 + 0.076 * n)])
      lip.push([x * (0.99 + 0.18 * n) - 0.067, seam, z * (1.03 + 0.133 * n)])
    }
  }
  const rows = cut ? [bottom, undercut, lip, rim, top] : [bottom, rim, top]
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides
    for (let row = 1; row < rows.length; row++) {
      const low = rows[row - 1],
        high = rows[row]
      triangle(low[i], high[i], high[j])
      triangle(low[i], high[j], low[j])
    }
    triangle(top[j], top[i], [0.02, 1.05, 0])
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.computeVertexNormals()
  return geo
}

// Dark intertidal staining, brown iron oxides on exposed edges and yellow-green
// lichen on upper ledges. Mark the mesh for the ocean's shoreline rasterizer.
export function weatherRock(mesh: T.Mesh) {
  mesh.userData.shore = true
  const { position, normal, color } = mesh.geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i)
    const grain = Math.sin(x * 3.7 + z * 2.6) + 0.52 * Math.sin(y * 4.12 + x * 6.83 - z * 7.02)
    const dry = T.MathUtils.smoothstep(y + 0.21 * grain, -3, -1.52)
    const lichen =
      dry * T.MathUtils.smoothstep(normal.getY(i), 0.34, 0.89) * T.MathUtils.smoothstep(grain, -0.43, 0.89)
    const seam = Math.sin(2.3 * y - 0.9 * x - 0.26 * z + 0.024 * grain)
    const light = (0.27 + 0.73 * dry) * (0.93 + 0.12 * grain + 0.13 * seam) * (0.89 + 0.22 * normal.getY(i))
    color.setXYZ(
      i,
      color.getX(i) * light * (0.94 + 0.21 * lichen),
      color.getY(i) * light * (1 + 0.38 * lichen),
      color.getZ(i) * light * (1.06 - 0.49 * lichen),
    )
  }
}

export function addHeadland(w: World, material: (kind: Finish) => T.Material) {
  const random = seeded(635)
  const rock = new Batch(),
    stone = new Batch(),
    paint = new Batch(),
    metal = new Batch()
  const glass = new Batch(),
    steps = new Batch()
  const white = 0xe8e4d7,
    red = 0xa4453b,
    dark = 0x293638,
    black = 0x172226
  const grey = 0xa5a090,
    iron = 0x52605a,
    copper = 0x774e38,
    cream = 0xbdb8a8
  const cube = new T.BoxGeometry(),
    pole = new T.CylinderGeometry(1, 1, 1, 6, 1, true)
  const turn = (i: number, n: number) => (Math.PI * 2 * i) / n
  const pos = (x: number, y: number, z: number): Point => [14 + x, y, -103 + z]
  const radial = (a: number, r: number, y: number): Point => pos(r * Math.sin(a), y, r * Math.cos(a))
  const bar = (a: Point, b: Point, r = 0.034, color = dark) => metal.segment(pole, color, a, b, r)
  const trim = (b: Batch, c: number, levels: [number, number][], sides = 32) =>
    b.add(
      new T.LatheGeometry(
        levels.map(([h, r]) => new T.Vector2(r, h)),
        sides,
      ),
      c,
      pos(0, 0, 0),
    )
  function rail(h: number, r: number, count: number, color: number, thickness: number) {
    for (let i = 0; i < count; i++)
      bar(radial(turn(i, count), r, h), radial(turn(i + 1, count), r, h), thickness, color)
  }

  // One high central shelf, then fractured ribs falling away to submerged skerries.
  const shards = Array.from({ length: 11 }, () => crag(random, true))
  const small = Array.from({ length: 9 }, (_, i) => crag(seeded(1000 + i)))
  function block(x: number, z: number, top: number, rx: number, rz: number, tilt: number, yaw: number) {
    const c = [0xb9babe, 0xc7c5c0, 0xd1cec6, 0xc6c4bd, 0xb9b8b3][Math.floor(random() * 5)]
    const height = top + 5.2
    const models = height > 5.55 ? shards : small
    rock.add(
      models[Math.floor(random() * models.length)],
      c,
      pos(x, -5.2, z),
      [rx, height, rz],
      new T.Euler((random() - 0.5) * 0.073, yaw, tilt),
    )
  }
  block(-0.25, -0.38, 3.95, 6.24, 4.97, 0, 0.07)
  block(-3.5, -0.84, 3.68, 4.79, 4.3, 0.05, -0.29)
  for (let i = 0; i < 39; i++) {
    const a = turn(i, 39),
      d = 0.61 + random() * 0.48
    const x = 10 * Math.cos(a) * d,
      z = 5.4 * Math.sin(a) * d
    const crest = 4.6 - d * (1.8 + random() * 3.6) + Math.max(0, x * 0.082)
    block(x, z, crest, 1.14 + random() * 2.9, 0.81 + random() * 1.65, -0.14, -0.28 + random() * 0.44)
  }
  for (let i = 0; i < 40; i++) {
    const side = i % 2 ? -1 : 1,
      dx = random() * 9
    block(
      side * (9 + dx),
      random() * 5 - 3,
      1.28 - dx * 0.45 - random() * 2,
      1.4 + random() * 2.2,
      1.3 + random(),
      -0.27,
      -0.28,
    )
  }
  for (let i = 0; i < 68; i++) {
    const a = random() * Math.PI * 2,
      d = 0.66 + random() * 0.6
    block(
      21 * Math.cos(a) * d,
      8.3 * Math.sin(a) * d,
      -2.94 + random() * 1.18,
      0.46 + random() * 2.18,
      0.42 + random() * 1.19,
      -0.18,
      -0.25,
    )
  }
  // Split slabs and low tide pools break up the silhouette at the waterline.
  for (let i = 0; i < 126; i++) {
    const a = random() * Math.PI * 2
    const x = (10.5 + random() * 6.4) * Math.cos(a)
    const z = (5.55 + random() * 1.86) * Math.sin(a)
    if (x < -6 && z > 3.2) continue
    const high = 1.6 - 2.72 * Math.abs(x / 16) - 0.8 * Math.abs(z / 6) - random() * 2.1
    block(x, z, high, 0.28 + random() * 1.7, 0.28 + random() * 0.85, -0.28 + random() * 0.12, -0.3)
  }
  for (let i = 0; i < 47; i++) {
    const a = random() * Math.PI * 2
    if (Math.cos(a) < 0 && Math.sin(a) > 0.04) continue
    const d = 5.8 + random() * 4.2
    block(
      Math.cos(a) * d,
      Math.sin(a) * d * 0.48,
      4.1 - (d - 5.8) * 0.27 - random() * 0.78,
      0.7 + random() * 1.31,
      0.44 + random(),
      -0.15,
      -0.26,
    )
  }
  // Fallen blocks on the seaward side, smaller and more closely packed at the toe.
  for (let i = 0; i < 59; i++) {
    const x = -5.6 + random() * 17.6,
      z = 6.84 + random() * 2.17
    const h = 1.26 - (z - 6.84) * 1.39 - 0.087 * Math.abs(x) - 1.84 * random()
    block(x, z, h, 0.39 + random() * 1.16, 0.53 + random() * 0.72, -0.21, -0.44)
  }
  for (let i = 0; i < 22; i++) {
    const x = 9.16 + random() * 5.1,
      z = random() * 4.8 - 1.62
    const h = 2.66 - (x - 9.16) * 0.47 + random() * 1.35
    block(x, z, h, 0.53 + random() * 0.74, 0.72 + random() * 0.52, -0.24, -0.43)
  }

  // Tapered masonry in three bands. A stepped cornice carries the gallery.
  trim(stone, grey, [
    [1.2, 3.92],
    [4.29, 3.81],
    [4.5, 3.67],
    [4.5, 0],
  ])
  // Leave the stair landing open in the perimeter handrail.
  for (let i = 0; i <= 17; i++) {
    const a = turn(i, 19)
    bar(radial(a, 3.53, 4.44), radial(a, 3.53, 5.39), 0.039, iron)
    if (i > 0)
      for (const h of [4.91, 5.39]) bar(radial(turn(i - 1, 19), 3.53, h), radial(a, 3.53, h), 0.036, iron)
  }
  trim(stone, 0xb3ad9f, [
    [4.5, 2.94],
    [4.85, 2.94],
    [5.14, 2.7],
    [5.2, 2.7],
  ])
  trim(paint, white, [
    [5.2, 2.7],
    [9.58, 2.374],
  ])
  trim(paint, red, [
    [9.58, 2.374],
    [13.42, 2.09],
  ])
  trim(paint, white, [
    [13.42, 2.09],
    [16.12, 1.89],
    [16.14, 1.99],
    [16.23, 1.99],
    [16.68, 2.48],
    [16.73, 2.65],
    [16.86, 2.65],
  ])
  trim(metal, dark, [
    [16.86, 2.5],
    [16.86, 2.81],
    [17.09, 2.81],
    [17.09, 0],
  ])
  for (let i = 0; i < 16; i++) {
    const a = turn(i, 16)
    bar(radial(a, 1.915, 16.03), radial(a, 2.71, 16.91), 0.085, iron)
    bar(radial(a, 2.7, 17.02), radial(a, 2.7, 18.04), 0.043, black)
  }
  for (const h of [17.52, 18.04]) rail(h, 2.7, 16, black, 0.04)
  function opening(a: number, y: number, r: number, width: number, h: number) {
    const rotation = new T.Euler(0, a, 0)
    stone.add(cube, grey, radial(a, r - 0.043, y), [width + 0.25, h + 0.22, 0.21], rotation)
    paint.add(cube, black, radial(a, r + 0.076, y), [width, h, 0.069], rotation)
    stone.add(cube, white, radial(a, r + 0.116, y - h * 0.5), [width + 0.24, 0.105, 0.28], rotation)
    if (h < 2) {
      paint.add(cube, cream, radial(a, r + 0.121, y), [width, 0.064, 0.032], rotation)
      paint.add(cube, cream, radial(a, r + 0.121, y), [0.046, h, 0.032], rotation)
      stone.add(cube, white, radial(a, r + 0.105, y + h * 0.5), [width + 0.24, 0.087, 0.16], rotation)
    } else {
      paint.add(cube, 0x374d4c, radial(a, r + 0.118, y), [width - 0.14, h - 0.13, 0.046], rotation)
      paint.add(cube, black, radial(a, r + 0.146, y + 0.42), [width - 0.36, 0.55, 0.028], rotation)
      paint.add(cube, iron, radial(a, r + 0.17, y + 0.42), [0.041, 0.55, 0.035], rotation)
      paint.add(cube, iron, radial(a, r + 0.17, y + 0.42), [width - 0.32, 0.044, 0.035], rotation)
      glass.add(cube, 0xbd9463, radial(a + 0.134, r + 0.16, y - 0.14), [0.061, 0.18, 0.058], rotation)
    }
  }
  opening(-0.31, 5.62, 2.748, 1.12, 2.18)
  opening(-0.31, 8.28, 2.486, 0.47, 0.88)
  opening(0.91, 11.37, 2.25, 0.47, 0.88)
  opening(-0.31, 14.99, 1.978, 0.47, 0.88)
  opening(-1.42, 11.37, 2.25, 0.47, 0.88)
  // Iron stair from the landing to the keeper's door.
  const landing = (i: number, z = 0, up = 0) =>
    pos(-1.05 - 0.362 * i + z * 0.324, 4.45 - 0.207 * i + up, 3.45 + 0.124 * i + z * 0.946)
  for (let i = 0; i <= 23; i++) {
    steps.add(cube, 0x756351, landing(i), [0.44, 0.128, 1.54], new T.Euler(0, 0.33, 0))
    if (i % 4 === 0 || i === 23)
      for (const s of [-0.73, 0.73]) bar(landing(i, s, -0.11), landing(i, s, 0.95), 0.041, iron)
    if (i % 5 === 2) bar(landing(i), landing(i, 0, -5.36), 0.14, iron)
  }
  for (const s of [-0.73, 0.73]) {
    bar(landing(0, s, 0.95), landing(23, s, 0.95), 0.045, iron)
    bar(landing(0, s, -0.125), landing(23, s, -0.125), 0.118, iron)
  }
  for (let i = 0; i < 12; i++)
    steps.add(cube, i % 3 ? 0x675b48 : 0x76684f, pos(-10, -0.29, 5.45 + i * 0.198), [2.34, 0.175, 0.19])
  for (const s of [-1, 1]) {
    bar(pos(-10 + s * 0.92, -0.43, 5.42), pos(-10 + s * 0.92, -0.43, 7.64), 0.15, iron)
    bar(pos(-10 + s * 0.92, -0.52, 5.69), pos(-10 - s * 0.92, -2.86, 5.69), 0.08, iron)
  }
  for (const x of [-10.92, -9.08])
    for (const z of [5.59, 7.47]) bar(pos(x, -4.75, z), pos(x, -0.11, z), 0.146, iron)
  for (const x of [-10.48, -9.72]) bar(pos(x, -3.22, 7.76), pos(x, 0.61, 7.76), 0.051, iron)
  for (let i = 0; i < 9; i++)
    bar(pos(-10.48, -0.4 - i * 0.312, 7.76), pos(-9.72, -0.4 - i * 0.312, 7.76), 0.048, iron)

  // Lantern room, ribs, copper ventilator and a single lightning conductor.
  trim(
    metal,
    dark,
    [
      [17.09, 1.65],
      [17.31, 1.65],
      [17.39, 1.55],
      [18, 1.55],
      [18.11, 1.64],
      [18.17, 1.64],
      [18.17, 0],
    ],
    16,
  )
  for (let i = 0; i < 12; i++) {
    const a = turn(i, 12)
    bar(radial(a, 1.477, 18.12), radial(a, 1.477, 20.02), 0.052, black)
    if (i % 2 === 0) bar(radial(a, 1.477, 18.12), radial(turn(i + 1, 12), 1.477, 20.02), 0.022, iron)
  }
  rail(19.77, 1.477, 12, black, 0.031)
  trim(
    metal,
    dark,
    [
      [19.94, 0],
      [19.94, 1.71],
      [20.13, 1.71],
      [20.37, 1.41],
      [20.8, 0.84],
      [21, 0.34],
    ],
    24,
  )
  for (let i = 0; i < 12; i++) {
    const a = turn(i, 12)
    bar(radial(a, 1.71, 20.11), radial(a, 0.84, 20.8), 0.037, iron)
  }
  trim(
    metal,
    copper,
    [
      [20.93, 0.32],
      [21.17, 0.32],
      [21.2, 0.45],
      [21.25, 0.45],
      [21.44, 0.06],
      [21.44, 0],
    ],
    16,
  )
  bar(pos(0, 21.42, 0), pos(0, 22.4, 0), 0.044, black)
  bar(pos(-2.54, 17.04, 0.58), pos(-2.54, 20.88, 0.58), 0.032, black)
  bar(pos(-2.54, 20.82, 0.58), pos(-2.95, 20.82, 0.58), 0.022, black)
  bar(pos(-2.54, 19.69, 0.58), pos(-1.53, 19.69, 0.23), 0.035, iron)
  // A stepped optic behind the cage catches the glancing illumination.
  for (let i = -5; i <= 5; i++) {
    const h = 19 + 0.137 * i,
      r = 0.755 - i * i * 0.007
    trim(
      glass,
      0xe4c48a,
      [
        [h - 0.069, r - 0.09],
        [h - 0.022, r],
        [h + 0.069, r - 0.054],
      ],
      20,
    )
  }
  for (const [batch, kind] of [
    [rock, 'rock'],
    [stone, 'concrete'],
    [paint, 'paint'],
    [metal, 'metal'],
    [steps, 'wood'],
    [glass, 'brass'],
  ] as const) {
    const mesh = batch.mesh(material(kind), false)
    if (kind === 'rock') weatherRock(mesh)
    mesh.name = 'Headland / ' + kind
    w.scene.add(mesh)
  }
  const glow = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { clock: w.time },
    vertexShader: `
      varying vec2 p;
      void main(){
        p=uv*2.-1.;
        vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
        eye.xy+=position.xy;
        eye.z+=3.2;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying vec2 p;
      uniform float clock;
      void main(){
        float r=dot(p,p);
        float flash=pow(max(0.,cos(.85*clock)),30.);
        float core=exp(-r*76.)*(2.9+flash*13.);
        float halo=exp(-r*7.)*(.22+1.18*flash);
        float streak=exp(-abs(p.y)*92.-abs(p.x)*3.)*flash;
        gl_FragColor=vec4(vec3(1.,.55,.18)*(core+halo+streak),1.);
      }`,
  })
  const glint = new T.Mesh(new T.PlaneGeometry(9, 9), glow)
  glint.name = 'Lantern flash'
  glint.position.set(...pos(0, 19, 0))
  w.scene.add(glint)

  // Project the beam across the line of sight so the cone never turns
  // edge-on as it rotates. Its sweep matches the lantern flash.
  const beam = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      uniforms: { ...climate, clock: w.time },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      blending: T.AdditiveBlending,
      vertexShader: `
      uniform float clock;
      varying vec2 beamUV;
      varying float facing;
      void main(){
        float a=.85*clock-.165;
        vec3 axis=vec3(sin(a),-.043,cos(a));
        vec3 origin=modelMatrix[3].xyz;
        vec3 eye=normalize(cameraPosition-origin);
        facing=dot(axis,eye);
        float t=uv.x;
        vec3 p=origin+axis*(1.5+66.*t);
        p+=normalize(cross(axis,eye))*position.y*(1.9+10.*t);
        beamUV=vec2(t,position.y*2.);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
      fragmentShader:
        climateGLSL +
        `
      varying vec2 beamUV;
      varying float facing;
      void main(){
        float t=beamUV.x;
        float focus=exp(-5.4*beamUV.y*beamUV.y);
        float scatter=(.02+.12*cloudCover+.081*night)*(.57+.48*max(facing,0.));
        float fade=pow(max(0.,1.-t),2.)*smoothstep(.0,.016,t);
        gl_FragColor=vec4(vec3(1.,.79,.5)*focus*scatter*fade,1.);
      }`,
    }),
  )
  beam.position.copy(glint.position)
  beam.name = 'Beacon in mist'
  beam.frustumCulled = false
  w.scene.add(beam)
  return beam
}
