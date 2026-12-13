import { climate, climateGLSL } from '../climate.js'
import * as T from 'three'
import { Batch, seeded, type World, lightGLSL } from '@nyaughh/lantern'
import { atlas, basinProxy, structure, type Finish } from './layout.js'
import { access, channel, entryX, landingY, poolRails, railOffset, rim } from './pool.js'
import { type Finishes } from './material.js'
type V = [number, number, number]
const pi = Math.PI

/** Apply the charts in the same order used by the offline hemisphere sampler. */
function room(w: World, f: Finishes) {
  const batches = new Map<Finish, Batch>()
  for (const [id, part] of structure.entries()) {
    const { center, size, solid, kind, min, max, color } = part
    const batch = batches.get(kind) ?? new Batch()
    batches.set(kind, batch)
    if (part === basinProxy) {
      const basin = channel(),
        p = basin.attributes.position
      const top = atlas.faces.find((face) => face.box === id && face.face === 2)!
      const uv = new Float32Array(p.count * 2)
      for (let i = 0; i < p.count; i++) {
        uv[i * 2] = (top.x + top.width * (0.5 + p.getZ(i) / size[2])) / atlas.width
        uv[i * 2 + 1] = (top.y + top.height * (0.5 + p.getX(i) / size[0])) / atlas.height
      }
      basin.setAttribute('aBake', new T.BufferAttribute(uv, 2))
      batch.add(basin, color, [0, 0, 0])
      for (const [s, z] of access) {
        batch.add(
          new T.BoxGeometry(),
          0x8fb9ac,
          [s * (entryX + rim.x) * 0.5, (landingY - 0.29) * 0.5, z],
          [rim.x - entryX, 0.29 + landingY, railOffset * 2],
        )
      }
      continue
    }
    const cube = new T.BoxGeometry()
    const a = new Float32Array(24 * 2),
      p = cube.attributes.position
    for (const chart of atlas.faces) {
      if (chart.box !== id) continue
      const { face, x, y, width, height } = chart
      const u = ((face >> 1) + 1) % 3,
        v = ((face >> 1) + 2) % 3
      for (let i = 4 * face; i < 4 * face + 4; i++) {
        a[i * 2] = (x + width * (0.5 + p.getComponent(i, u))) / atlas.width
        a[i * 2 + 1] = (y + height * (0.5 + p.getComponent(i, v))) / atlas.height
      }
    }
    cube.setAttribute('aBake', new T.BufferAttribute(a, 2))
    batch.add(cube, color, center, size)
    if (solid) w.player.box(min, max)
  }
  for (const [kind, batch] of batches) w.scene.add(batch.mesh(f.material(kind)))
  w.player.box([-15.5, -5, -20.5], [21, 4, -19.87])
  w.player.box([-15.5, -5, -20], [-14.87, 3, 18])
  w.player.box([20.8, -6, -20], [21.8, 3, 19])
  w.player.box([-15, -3, 17.8], [21.8, 3, 18.3])
}

export function addHall(w: World, f: Finishes) {
  room(w, f)
  const rng = seeded(316)
  const metal = new Batch(),
    paint = new Batch(),
    rubber = new Batch(),
    cement = new Batch(),
    fluor = new Batch()
  const block = new T.BoxGeometry(),
    pipe = new T.CylinderGeometry(1, 1, 1, 12)
  const ring = new T.TorusGeometry(1, 0.166, 10, 36)
  const stone = 0xaaa79f,
    ash = 0x666c6b,
    white = 0xe6e0ca,
    petrol = 0x305b59,
    rust = 0x744331,
    steel = 0x859293,
    black = 0x141818,
    red = 0xc73d1a
  function bar(b: Batch, c: number, x: number, y: number, z: number, dx: number, dy: number, dz: number) {
    b.add(block, c, [x, y, z], [dx, dy, dz])
  }
  function post(a: V, b: V, r: number, c = steel) {
    metal.segment(pipe, c, a, b, r)
  }
  const panels = new Batch()
  bar(metal, ash, -3.58, 3.475, 17.795, 23.27, 0.127, 0.167)
  bar(metal, ash, -3.58, 3.475, 12.187, 23.27, 0.127, 0.167)
  // Deep mullions, painted transoms and individual stops catch raking sun.
  for (let bay = 0; bay < 6; bay++) {
    const z = bay * 4 - 10,
      door = bay === 3
    for (let j = 0; j <= 4; j++) {
      const zz = z + (j - 2) * 0.872
      const low = door && (j === 1 || j === 2 || j === 3) ? 2.94 : door ? 0 : 0.72
      bar(paint, petrol, 7.985, (6.33 + low) / 2, zz, 0.13, 6.33 - low, 0.064)
      bar(paint, ash, 7.915, (6.33 + low) / 2, zz, 0.016, 6.31 - low, 0.026)
    }
    for (let j = 0; j <= 5; j++) {
      const y = 0.72 + 1.111 * j
      if (door && j < 2) continue
      // Cross rails lap over the uprights, including their glazing stops.
      bar(paint, petrol, 7.985, y, z, 0.176, 0.064, 3.57)
      bar(metal, steel, 7.887, y + 0.016, z, 0.028, 0.021, 3.52)
    }
    if (!door) {
      w.player.box([7.88, 0, z - 1.93], [8.23, 6.7, z + 1.93])
      bar(cement, white, 7.927, 0.722, z, 0.617, 0.088, 3.54)
    }
    panels.add(block, 0xffffff, [7.98, door ? 4.61 : 3.51, z], [0.013, door ? 3.29 : 5.55, 3.49])
  }
  const panes = panels.mesh(
    new T.ShaderMaterial({
      uniforms: { ...f.common },
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec3 p;
      void main(){p=position;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader:
        lightGLSL +
        climateGLSL +
        `
      varying vec3 p;
      uniform sampler2D wear,crack;
      uniform float seconds;
      void main(){
        vec2 uv=p.zy*vec2(1.147,.90)+vec2(.467,-.648);
        vec2 d=.5-abs(fract(uv)-.5);
        float edge=1.-smoothstep(.02,.149,min(d.x,d.y));
        float stain=texture2D(wear,p.zy*vec2(.72,.18)).r;
        float dust=texture2D(crack,p.zy*.34).r;
        vec3 r=normalize(p-cameraPosition);
        float flare=pow(max(dot(r,sun),0.),14.);
        float opacity=.042+.35*edge*stain+.16*pow(stain,2.)+.051*dust+.08*flare;
        vec3 glass=skylight*(vec3(.24,.284,.265)+flare*vec3(.8,.56,.3)*(1.-cloudCover));
        if(rainfall>0.){
          vec2 cell=p.zy*vec2(19.,3.);
          cell.y+=seconds*(.41+.43*cellRandom(vec2(floor(cell.x),7.)));
          float seed=cellRandom(floor(cell));
          vec2 q=fract(cell)-vec2(.23+.54*seed,.21);
          q.x+=.049*sin(p.y*34.+seed);
          float bead=1.-smoothstep(.035,.111,length(q*vec2(1.,3.8)));
          float trail=(1.-smoothstep(.008,.046,abs(q.x)))*smoothstep(-.02,.01,q.y)*(1.-smoothstep(0.,.64,q.y));
          glass+=skylight*(.49*bead+.19*trail);
          opacity+=smoothstep(.38,.79,seed)*(.53*bead+.20*trail);
        }
        gl_FragColor=vec4(glass,min(.94,opacity));
      }`,
    }),
    false,
  )
  panes.renderOrder = 1
  w.scene.add(panes)

  // A single continuous flange overlaps each roof rib. A hairline opening
  // here exposes the bright skylight as a row of moving pinpoints.
  for (let j = 0; j <= 6; j++) {
    bar(metal, petrol, 0, 6.758, j * 4 - 12, 15.55, 0.092, j === 0 || j === 6 ? 0.51 : 0.397)
  }
  for (const s of [-1, 1]) {
    // Angled structural knees, flanged rafters and expansion plates.
    for (let j = 0; j <= 6; j++) {
      // Keep the end plates inside the façade rather than exposing a few
      // millimetres of their edges through the exterior plaster.
      const z = T.MathUtils.clamp(j * 4 - 12, -11.9, 11.9)
      metal.segment(block, petrol, [s * 7.55, 5.47, z], [s * 6.03, 6.83, z], 0.175)
      for (const h of [5.5, 6.71]) {
        bar(metal, ash, s * 7.537, h, z, 0.113, 0.443, 0.41)
        for (const dz of [-0.128, 0.128])
          for (const dy of [-0.159, 0.159])
            post([s * 7.45, h + dy, z + dz], [s * 7.51, h + dy, z + dz], 0.025)
      }
    }
    for (let j = -1; j <= 1; j++) bar(metal, ash, s * 2.614 + j * 0.592, 7.54, 0, 0.057, 0.164, 24.22)
    for (let j = -12; j <= 12; j++) bar(metal, ash, s * 2.614, 7.555, j, 1.211, 0.133, 0.045)
    for (const y of [4.45, 4.72, 5.114]) {
      const x = s === 1 ? -7.33 : -7.07
      if (s === -1 && y !== 4.45) continue
      post([x, y, -11.8], [x, y, 11.83], y === 5.114 ? 0.118 : 0.07, y === 4.72 ? rust : ash)
      for (let j = -11; j < 12; j += 2) {
        post([x, y, j], [x, y, j + 0.079], y === 5.114 ? 0.176 : 0.11)
        if (s === 1) bar(metal, ash, -7.529, y - 0.13, j, 0.93, 0.04, 0.069)
      }
    }
    for (const z of [-8.38, 8.38]) {
      bar(metal, steel, s * 2.26, 0.003, z, 3.63, 0.01, 0.142)
      for (let j = 0; j < 57; j++) bar(rubber, black, s * (0.5 + j * 0.062), 0.01, z, 0.032, 0.007, 0.115)
    }
    for (const z of [-10, -6, -2, 2, 6, 10]) {
      const x = s * 5.67
      for (const off of [-0.54, 0.54]) post([x, 5.74, z + off], [x, 7.5, z + off], 0.013)
      bar(metal, ash, x, 5.71, z, 0.3, 0.13, 1.52)
      for (const off of [-0.081, 0.081])
        fluor.segment(
          pipe,
          new T.Color(0.94, 1, 0.86),
          [x + off, 5.634, z - 0.67],
          [x + off, 5.634, z + 0.67],
          0.027,
        )
    }
    for (let j = -7; j <= 7; j++) {
      const z = j * 1.055
      bar(paint, 0xf0e5ce, s * 4.26, 0.006, z, 0.28, 0.011, 1.04)
      bar(metal, ash, s * 4.566, 0.004, z, 0.127, 0.012, 1.046)
      for (let k = 0; k < 15; k++)
        bar(rubber, black, s * 4.568, 0.015, z - 0.47 + k * 0.067, 0.104, 0.012, 0.032)
    }
  }
  // A travelling gantry for lifting the instrument rack out of the tank.
  for (const side of [-1, 1]) {
    const x = side * 4.68
    for (const h of [5.85, 6.12]) bar(metal, rust, x, h, 0, 0.236, 0.042, 23.8)
    bar(metal, ash, x, 5.98, 0, 0.043, 0.25, 23.81)
    for (let z = -11; z < 12; z += 2) {
      // Hangers terminate inside the roof slab. Stagger the paired braces
      // on the support so the flat webs never occupy the same plane.
      bar(metal, ash, x, 6.81, z, 0.101, 1.42, 0.134)
      bar(metal, ash, x, 6.791, z, 1.066, 0.087, 0.16)
      for (const s of [-1, 1]) {
        const offset = z + s * 0.039
        metal.segment(block, ash, [x, 6.14, offset], [x + s * 0.46, 6.76, offset], 0.064)
      }
    }
    for (let z = -8; z <= 8; z += 4) {
      for (let j = 0; j < 8; j++) {
        const a = 0.54 + j * 0.804 + 0.37 * (j % 2),
          b = 0.54 + (j + 1) * 0.804 + 0.37 * ((j + 1) % 2)
        const offset = z + (j % 2 ? 0.012 : -0.012)
        metal.segment(block, ash, [side * a, 6.47, offset], [side * b, 6.745, offset], 0.044)
      }
      bar(metal, ash, side * 3.65, 6.456, z, 6.84, 0.042, 0.057)
    }
    for (let i = 0; i < 2; i++) {
      const z = side * 11.79
      // Service boxes beside every portal, including metal jambs and exposed hinges.
      // The lab entrances differ in width. Land the jambs on the actual
      // ends of the partitions instead of mirroring the west opening.
      const x = side < 0 ? (i === 0 ? -5.85 : 5.85) : i === 0 ? -5.2375 : 5.3625
      const a = side < 0 ? 1.25 : i === 0 ? 1.1625 : 1.2875
      for (const s of [-1, 1]) {
        bar(paint, petrol, x + s * a, 1.491, z, 0.098, 2.982, 0.16)
        for (let j = 0; j < 3; j++)
          post(
            [x + s * a, 0.19 + j * 1.178, z - side * 0.098],
            [x + s * a, 0.37 + j * 1.178, z - side * 0.098],
            0.024,
          )
      }
      bar(paint, petrol, x, 2.99, z, 2 * a + 0.124, 0.158, 0.18)
      if (side > 0) bar(paint, petrol, x, 3.193, z + 0.106, 2 * a + 0.04, 0.366, 0.137)
      bar(metal, ash, x, 3.208, z, 0.775, 0.202, 0.119)
      bar(paint, 0x285c4c, x, 3.208, z - side * 0.067, 0.74, 0.169, 0.031)
      bar(metal, ash, x - Math.sign(x) * (a + 0.31), 1.136, z, 0.28, 0.39, 0.169)
      bar(paint, 0xbc4e27, x - Math.sign(x) * (a + 0.31), 1.198, z - side * 0.095, 0.14, 0.14, 0.037)
      post([x - Math.sign(x) * (a + 0.31), 1.334, z], [x - Math.sign(x) * (a + 0.31), 3.61, z], 0.021)
    }
  }
  for (const z of [-3.25, -2.36]) {
    bar(paint, 0xb87e26, 0, 5.628, z, 9.69, 0.33, 0.148)
    for (const y of [5.44, 5.817]) bar(metal, rust, 0, y, z, 9.72, 0.046, 0.3)
    for (const s of [-1, 1]) bar(paint, ash, s * 4.673, 5.721, z, 0.369, 0.29, 0.43)
  }
  bar(paint, 0xb88532, -2.69, 5.29, -2.78, 0.93, 0.382, 1.16)
  for (const s of [-1, 1]) {
    post([-2.72 + s * 0.123, 4.05, -2.774], [-2.72 + s * 0.123, 5.32, -2.774], 0.012, black)
    post([-2.74, 4.13, -2.776], [-2.74, 5.32, -2.776], 0.016, ash)
  }
  bar(metal, 0xeaa334, -2.72, 4.1, -2.77, 0.345, 0.24, 0.18)
  metal.add(
    new T.TorusGeometry(0.125, 0.023, 8, 24, 4.523),
    steel,
    [-2.72, 3.872, -2.77],
    [1, 1, 1],
    new T.Euler(0, 0.47, 2.88),
  )
  const sag = new T.CatmullRomCurve3(
    Array.from(
      { length: 40 },
      (_, i) => new T.Vector3(-4.68 + i * 0.058, 5.372 - 0.219 * Math.sin(i * 0.484) ** 2, -2.46),
    ),
  )
  rubber.add(new T.TubeGeometry(sag, 80, 0.021, 6), black, [0, 0, 0])
  // Sloping stainless grips on both sides of the three recessed entry steps.
  poolRails(w.player)
  for (const [s, z] of access) {
    for (const side of [-railOffset, railOffset]) {
      const zz = z + side
      const grip = new T.CatmullRomCurve3(
        [
          [4.68, 0],
          [4.68, 0.75],
          [4.65, 0.86],
          [4.54, 0.91],
          [4.33, 0.91],
          [4.13, 0.86],
          [3.56, 0.58],
          [3.45, 0.49],
          [3.43, 0.34],
          [3.43, -0.48],
        ].map(([x, y]) => new T.Vector3(x * s, y, zz)),
      )
      metal.add(new T.TubeGeometry(grip, 32, 0.036, 10), 0xb9c1bc, [0, 0, 0])
      for (const [x, y] of [
        [4.68, 0],
        [3.43, -0.48],
      ]) {
        post([s * x, y, zz], [s * x, y + 0.026, zz], 0.098, ash)
        post([s * x, y + 0.026, zz], [s * x, y + 0.08, zz], 0.062)
        for (const offset of [-0.075, 0.075])
          post([s * x, y + 0.02, zz + offset], [s * x, y + 0.034, zz + offset], 0.012)
      }
      post([s * 4.68, 0.61, zz], [s * 4.68, 0.68, zz], 0.039, 0xd2a345)
    }
    for (const x of [3.88, 3.98, 4.08]) bar(rubber, black, s * x, landingY + 0.003, z, 0.028, 0.006, 1.26)
  }
  // Observation gallery with shadowed slatted vents, a main circulation fan and pipe drops.
  for (const z of [-10, -2, 6]) {
    bar(metal, ash, -7.775, 2.65, z, 0.072, 0.84, 2.97)
    for (let i = 0; i < 10; i++)
      metal.add(
        block,
        0x344242,
        [-7.701, 2.315 + 0.075 * i, z],
        [0.108, 0.046, 2.85],
        new T.Euler(0, 0, 0.42),
      )
    for (const zz of [z - 1.474, z, z + 1.474]) bar(metal, 0x616b6c, -7.69, 2.65, zz, 0.158, 0.86, 0.042)
  }
  for (const s of [-1, 1]) {
    const z = 11.794 * s
    for (const x of [-5.6, 5.6]) {
      bar(metal, petrol, x, 5.047, z, 3.82, 1.693, 0.13)
      bar(rubber, 0x192121, x, 5.047, z - s * 0.083, 3.62, 1.52, 0.04)
      for (let j = -4; j <= 4; j++)
        metal.add(
          block,
          ash,
          [x, 5.047 + j * 0.157, z - s * 0.156],
          [3.67, 0.051, 0.175],
          new T.Euler(0.4, 0, 0),
        )
      for (const off of [-1.83, 0, 1.83])
        bar(paint, petrol, x + off, 5.04, z - s * 0.22, 0.064, 1.66, 0.082)
    }
    for (let j = 0; j <= 5; j++) {
      const x = -7.07 + j * 2.81
      bar(metal, ash, x, 4.185, z - s * 0.553, 0.056, 0.902, 0.056)
      bar(metal, ash, x, 3.708, z - s * 0.408, 0.097, 0.114, 0.78)
    }
    for (const y of [4.214, 4.635]) post([-7.11, y, z - s * 0.55], [7.1, y, z - s * 0.55], 0.026)
    bar(metal, ash, 0, 3.772, z - s * 0.357, 14.34, 0.102, 0.86)
  }
  const fan = new Batch()
  post([0, 5.424, -11.772], [0, 5.424, -11.664], 1.31, black)
  for (let i = 0; i < 10; i++) {
    const a = (pi * i) / 5
    fan.add(
      block,
      0x748382,
      [0.63 * Math.sin(a), 5.424 + 0.63 * Math.cos(a), -11.592],
      [0.36, 1.07, 0.09],
      new T.Euler(0.08, 0.498, -a, 'ZXY'),
    )
    post([0, 5.424, -11.323], [1.27 * Math.sin(a), 5.424 + 1.27 * Math.cos(a), -11.323], 0.018)
  }
  for (let i = 1; i <= 11; i++) {
    metal.add(new T.TorusGeometry(0.116 * i, i === 11 ? 0.064 : 0.011, 6, 46), ash, [0, 5.424, -11.325])
  }
  post([0, 5.424, -11.512], [0, 5.424, -11.285], 0.229, steel)
  const rotor = fan.mesh(f.material('metal'), false)
  rotor.geometry.translate(0, -5.424, 11.592)
  rotor.position.set(0, 5.424, -11.592)
  w.scene.add(rotor)
  // Safety stations with a layered hose coil, mounting bracket and faded float.
  function buoy(x: number, y: number, z: number, rot: number) {
    const q = new T.Euler(0, rot, 0)
    const tr = (a: number, b: number, c: number): V => [
      x + Math.cos(rot) * a + Math.sin(rot) * c,
      y + b,
      z + Math.cos(rot) * c - Math.sin(rot) * a,
    ]
    metal.add(block, ash, tr(0, 0, -0.08), [0.105, 1.19, 0.068], q)
    for (const h of [-0.49, 0.49]) metal.add(block, ash, tr(0, h, -0.168), [0.094, 0.078, 0.18], q)
    paint.add(ring, red, tr(0, 0, 0), [0.381, 0.381, 0.381], q)
    for (let i = 0; i < 4; i++) {
      const angle = pi * 0.5 * i + 0.67
      paint.add(
        new T.TorusGeometry(0.38, 0.067, 10, 6, 0.29),
        white,
        tr(0, 0, 0),
        [1, 1, 1],
        new T.Euler(0, rot, angle),
      )
    }
    for (let j = 0; j < 5; j++)
      rubber.add(
        new T.TorusGeometry(0.466 + j * 0.003, 0.009, 5, 42),
        0xc4aa7e,
        tr(0, 0, -0.04 + j * 0.017),
        [1, 1, 1],
        q,
      )
  }
  buoy(3.29, 1.75, -11.609, 0)
  buoy(-7.622, 1.47, 6, pi / 2)
  buoy(3.84, 1.42, -12.36, pi)
  for (const [x, y, z] of [
    [-12, 3.19, 15],
    [-5, 3.19, 15],
    [1, 3.19, 15],
    [6, 3.19, 15],
    ...[-9, -4.5, 0, 4.5, 9].map((z) => [-11.83, 3.962, z]),
  ]) {
    bar(metal, ash, x, y, z, 1.68, 0.12, 0.42)
    for (const h of [-0.54, 0.54]) post([x + h, y + 0.055, z], [x + h, z === 15 ? 3.53 : 4.21, z], 0.013)
    for (const zz of [-0.118, 0, 0.118])
      fluor.segment(
        pipe,
        new T.Color(5, 5.1, 4.62),
        [x - 0.77, y - 0.084, z + zz],
        [x + 0.77, y - 0.084, z + zz],
        0.035,
      )
  }
  const corners = new Set<string>()
  function rail(a: V, b: V) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 2.35)
    for (let i = 0; i <= n; i++) {
      if (i === 0 || i === n) {
        const key = (i === 0 ? a : b).join()
        if (corners.has(key)) continue
        corners.add(key)
      }
      const x = a[0] + ((b[0] - a[0]) * i) / n,
        z = a[2] + ((b[2] - a[2]) * i) / n
      post([x, 0, z], [x, 1.071, z], 0.046, ash)
      post([x, 0, z], [x, 0.055, z], 0.104)
    }
    for (let i = 0; i < 4; i++)
      post([a[0], 0.26 + 0.27 * i, a[2]], [b[0], 0.26 + 0.27 * i, b[2]], i === 3 ? 0.041 : 0.016, ash)
  }
  rail([-15, 0, -19.86], [20.76, 0, -19.86])
  rail([20.76, 0, -19.86], [20.76, 0, 17.85])
  rail([-15, 0, -19.86], [-15, 0, -11.71])
  rail([8, 0, 17.85], [20.76, 0, 17.85])
  buoy(9.25, 0.74, -19.68, 0)
  buoy(-10.4, 0.75, -19.68, 0)
  // Timber fenders below the deck and masonry sea wall.
  for (const x of [-14.98, 20.7]) bar(cement, stone, x, -2.21, 0, 0.4, 4.1, 39.83)
  bar(cement, stone, 2.86, -2.18, -19.82, 36, 0.4 + 3.71, 0.32)
  bar(cement, stone, 2.86, -2.18, 17.82, 36, 4.12, 0.32)
  for (const [b, key] of [
    [metal, 'metal'],
    [paint, 'paint'],
    [cement, 'concrete'],
    [rubber, 'rubber'],
  ] as const)
    w.scene.add(b.mesh(f.material(key)))
  w.scene.add(
    fluor.mesh(
      new T.ShaderMaterial({
        vertexColors: true,
        uniforms: { ...climate },
        vertexShader: `varying vec3 lightColor;
      void main(){lightColor=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:
          climateGLSL +
          `varying vec3 lightColor;
      void main(){gl_FragColor=vec4(lightColor*(1.+lamplight*2.6),1.);}`,
      }),
      false,
    ),
  )

  // Paint transfers with worn-away edges. UVs stay anchored to the wall.
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 1024
  const ctx = canvas.getContext('2d')!
  const decals = new Batch()
  function mark(text: string, row: number, at: V, width: number, angle: number, ink = '#e1d9c4', bg = '') {
    const panel = new T.PlaneGeometry(1, 1)
    const uv = panel.attributes.uv
    const y = row * 128
    ctx.clearRect(0, y, 2048, 128)
    ctx.font = '900 113px Arial'
    const n = ctx.measureText(text).width + 59
    if (bg) {
      ctx.fillStyle = bg
      ctx.fillRect(0, y, n, 128)
    }
    ctx.fillStyle = ink
    ctx.fillText(text, 29, y + 103)
    for (let j = 0; j < 4; j++)
      uv.setXY(j, (uv.getX(j) * n) / 2048, 1 - (y + 126 - uv.getY(j) * 124) / 1024)
    decals.add(panel, 0xffffff, at, [width, (width * 128) / n, 1], new T.Euler(0, angle, 0))
  }
  mark('04', 0, [-2.99, 1.93, -11.806], 2.98, 0, '#153c3c')
  mark('TIDAL BASIN', 1, [0.71, 2.19, -11.803], 3.21, 0, '#1f3a39')
  mark('LOW WATER   /   1.20 M', 2, [0.72, 1.68, -11.802], 3.15, 0, '#223438')
  mark('PUMP GALLERY', 3, [-7.796, 3.33, 6], 2.25, pi / 2, '#d8d4b4', '#17342f')
  mark('SAMPLE ROOM', 4, [0.1, 2.512, 11.814], 2.86, pi, '#ece4c9', '#203939')
  mark('SEA DECK   →', 5, [2.5, 1.01, -11.789], 1.9, 0)
  mark('STATION   04', 6, [0, 2.193, -12.195], 6.07, pi, '#153a41')
  mark('04', 7, [-7.79, 1.59, -2], 2.39, pi / 2, '#ede3c7')
  for (let i = 0; i < 47000; i++) ctx.clearRect(rng() * 1300, rng() * 1024, rng() * 3, rng() * 2)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  w.scene.add(
    decals.mesh(
      new T.ShaderMaterial({
        uniforms: { ...w.light.uniforms, ...climate, label: { value: tex } },
        transparent: true,
        depthWrite: false,
        vertexShader: `varying vec2 st;varying vec3 p,n;void main(){p=position;n=normal;st=uv;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
        fragmentShader:
          lightGLSL +
          climateGLSL +
          `uniform sampler2D label;varying vec2 st;varying vec3 p,n;
      void main(){vec4 c=texture2D(label,st);gl_FragColor=vec4(c.rgb*(irradiance(p,n)*skylight+sunlight*visibility(p,n)*max(0.,dot(n,sun))),c.a*.91*exp(-mistDensity*.065*distance(p,cameraPosition)));}`,
      }),
      false,
    ),
  )
  return (seconds: number) => {
    rotor.rotation.z = seconds * 0.82
  }
}
