import { climate, climateGLSL } from './climate.js'
import * as T from 'three'
import { Batch, seeded, type World } from '@nyaughh/lantern'
import { ground } from './layout.js'
import { scans } from './grove.js'
import { surface } from './surfaces.js'

type Point = [number, number, number]
const tau = Math.PI * 2
const smooth = T.MathUtils.smoothstep

// Half-metre cells underfoot, gradually coarser across the ravine. Shared
// vertices keep the shoulders watertight when viewed from either overlook.
function valley() {
  const g = new T.PlaneGeometry(2, 2, 156, 156).rotateX(-Math.PI / 2)
  const points = g.attributes.position,
    tint = []
  function coord(v: number) {
    const steps = Math.abs(v) * 78
    return Math.sign(v) * (0.5 * steps + 0.097 * Math.max(0, steps - 52) ** 2)
  }
  for (let i = 0; i < points.count; i++) {
    const x = coord(points.getX(i)),
      z = coord(points.getZ(i))
    const outer = Math.max(Math.abs(x) - 17, Math.abs(z) - 22)
    const exposure = smooth(outer, 0, 15)
    const grit = Math.sin(x * 5.7 + z * 4.8) * Math.cos(x * 1.37 - z * 2.32)
    const y = ground(x, z) - 0.042 + grit * (0.014 + 0.15 * exposure)
    points.setXYZ(i, x, y, z)
    tint.push(1 - 0.55 * exposure, 1 - 0.49 * exposure, 1 - 0.38 * exposure)
  }
  g.computeVertexNormals()
  g.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
  return g
}

/** Angular slabs with a mossy cap, an undercut and a flared, buried foot. */
function granite(random: () => number) {
  const geom = new T.BufferGeometry()
  const v: number[] = [],
    n = 8
  const rim = Array.from({ length: n }, (_, i) => {
    const angle = (tau * (i + random() * 0.4)) / n,
      radius = 0.74 + random() * 0.4
    return [Math.cos(angle) * radius, Math.sin(angle) * radius]
  })
  const layers = [
    [-1, 1.18],
    [0.19, 0.93],
    [0.31, 1.03],
    [0.78, 0.87],
    [0.95, 0.59],
  ]
  const idx: number[] = []
  for (const [level, [h, r]] of layers.entries())
    for (let i = 0; i < n; i++) {
      const [x, z] = rim[i],
        d = r + random() * 0.14
      v.push(x * d + h * 0.13, h + 0.15 * x + 0.12 * random(), z * d)
      const a = n * level + i,
        b = n * level + ((i + 1) % n)
      if (level) idx.push(a - n, a, b, b, b - n, a - n)
    }
  for (let i = 1; i < n - 1; i++) idx.push(4 * n, 4 * n + i + 1, 4 * n + i)
  geom.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  geom.setIndex(idx)
  const g = geom.toNonIndexed()
  g.computeVertexNormals()
  return g
}

// Direction from the observation point to the five-storey pagoda. Leave a
// notch between stands so the roofs remain visible from along the trail.
function vista(x: number, z: number) {
  return z < -14 && Math.abs(x + 1.1 - (z + 8.25) * 0.68) < 4.5 + (-z - 14) * 0.1
}

function outcrops(w: World, map: T.Texture) {
  const rand = seeded(749),
    rocks = new Batch(),
    models = Array.from({ length: 7 }, () => granite(rand))
  // Broken retaining ledges on the two flanks, then scree spilling down the shoulders.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 57; i++) {
      const northSouth = i > 31
      const along = northSouth ? (i - 32) * 1.45 - 17 : i * 1.445 - 23
      const x = northSouth ? along : side * (18.22 + 0.6 * Math.sin(along * 0.57) + rand() * 0.69)
      const z = northSouth ? side * (22.95 + rand() * 1.46) : along
      if (northSouth && Math.abs(x) < (side < 0 ? 9.1 : 7.66)) continue
      const ridge = 0.5 + 0.5 * Math.sin(along * 0.46 + 2.1 * side + (northSouth ? 1 : 0))
      const h = vista(x, z) ? 0.23 : 0.34 + ridge * (1.02 + rand() * 0.98)
      for (let j = 0; j < 3; j++) {
        const px = x + rand() * 1.16 - 0.58,
          pz = z + rand() * 1.24 - 0.62
        const k = j ? rand() * 0.68 + 0.25 : 1
        const base = ground(px, pz)
        const r = Math.min(1.23, 0.74 + 0.52 * rand()) * k
        rocks.add(
          models[(i + j) % 7],
          j === 1 ? 0x626153 : 0x68685d,
          [px, base - 0.17, pz],
          [r, h * k, r * 1.06],
          new T.Euler(0.16 * rand(), rand() * tau, 0.19 * rand()),
        )
      }
    }
  }
  for (let i = 0; i < 170; i++) {
    const a = (tau * i) / 170,
      d = 27 + rand() * 10
    const x = d * Math.cos(a),
      z = d * Math.sin(a)
    if ((Math.abs(x) < 24 && Math.abs(z) < 25) || Math.abs(x) < (z < 0 ? 11.3 : 9.6) || vista(x, z))
      continue
    const r = 1 + rand() * 2.72
    rocks.add(
      models[i % 7],
      0x565653,
      [x, ground(x, z) - 1.45, z],
      [r, r * (0.62 + rand() * 0.57), r * 0.69],
      new T.Euler(-0.3 * rand(), a, 0.36 * rand()),
    )
  }
  const ridge = rocks.mesh(surface(w, map, 'rock'))
  ridge.name = 'Weathered retaining ledges'
  ridge.renderOrder = 0.2
  w.scene.add(ridge)
}

const cedarVertex = `
  varying vec2 uv0;
  varying vec3 P,tint;
  uniform float seconds;
  void main(){
    uv0=uv;
    P=position;
    tint=color;
    P.x+=uv.y*uv.y*.068*sin(P.x*.41+P.z*.24+seconds*.81);
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`
const cedarFragment = `
  uniform sampler2D cedar;
  uniform sampler2D field;
  uniform vec3 sun;
  uniform float seconds;
  varying vec2 uv0;
  varying vec3 P,tint;
  void main(){
    vec2 st=uv0;
    if(uv0.x<.75){
      float column=floor(uv0.x*4.)*.25;
      float gust=texture2D(field,P.xz*.024+P.y*.066).r-.5;
      st.x=clamp(st.x+.025*gust,column+.003,column+.247);
    }
    vec4 leaf=texture2D(cedar,st);
    if(leaf.a<.34)discard;
    vec3 offset=P-cameraPosition;
    float d=length(offset);
    float ct=max(0.,dot(normalize(offset),sun));
    float halo=pow(ct,6.);
    vec3 mist=vec3(.28,.365,.46)+halo*vec3(.84,.54,.26);
    vec3 noise=texture2D(field,P.xz*.014+vec2(.00075*seconds,P.y*.015)).rgb;
    float cloud=.54*noise.r+.3*noise.g+.16*noise.b;
    float fog=1.-exp(-.012*d-.114*max(0.,-P.y+(cloud-.51)*9.));
    float light=.42+.54*leaf.g+.49*noise.g+pow(ct,12.)*1.44;
    vec3 base=tint*leaf.rgb*light*mix(.42,1.31,uv0.y);
    gl_FragColor=vec4(haze(mix(base,mist,fog*fog*(2.-fog))*skylight,d),1.);
  }`

function woodland(w: World, map: T.Texture) {
  const r = seeded(3328)
  const atlas = scans(map).cedars
  const leaves = new Batch(),
    bark = new Batch()
  const trunk = new T.CylinderGeometry(0.083, 1, 1, 8, 1, true)
  // Preserve grain scale along tall trunks.
  const barkUV = trunk.attributes.uv
  for (let i = 0; i < barkUV.count; i++) barkUV.setY(i, barkUV.getY(i) * 8)
  const twig = new T.CylinderGeometry(0.32, 1, 1, 4, 1, true)
  const cards = Array.from({ length: 4 }, (_, i) => {
    const g = i === 3 ? new T.PlaneGeometry(1, 1, 2, 2) : new T.PlaneGeometry(1, 1)
    const uv = g.attributes.uv
    for (let j = 0; j < uv.count; j++) {
      uv.setX(j, (i + uv.getX(j)) * 0.25)
      if (i === 3) {
        const side = Math.abs(g.attributes.position.getX(j))
        const bend = uv.getY(j)
        g.attributes.position.setZ(j, 0.55 * side * side + 0.086 * Math.sin(Math.PI * bend))
      }
    }
    return g
  })
  const shade = new T.Color()
  const vary = seeded(726)
  const stems: Point[] = []
  for (let i = 0; i < 3750; i++) {
    const a = r() * tau,
      d = 19 + r() ** 0.78 * 63,
      x = Math.cos(a) * d,
      z = Math.sin(a) * d
    const edge = Math.max(Math.abs(x) - 18.9, Math.abs(z) - 24.8)
    if (edge < 0 || Math.hypot(x + 22, z + 39) < 13 || vista(x, z)) continue
    if ((Math.abs(x) < 11.6 && z < 0 && z > -37) || (x < -15 && z < -19 && z > -31 && x > -25)) continue
    if (z > 20 && z < 39 && Math.abs(x) < 8.36 + 0.38 * (z - 20)) continue
    const close = edge < 10
    if (close && stems.some(([u, , v]) => (x - u) ** 2 + (z - v) ** 2 < 5.8)) continue
    const y = ground(x, z) - 0.37
    const cluster =
      0.64 + 0.37 * smooth(Math.sin(z * 0.312 + x * 0.092) + 0.6 * Math.sin(x * 0.61 - z * 0.146), -1, 1)
    const h = (6.3 + 11.2 * r() + 2.2 * Math.sin(z * 0.4)) * (close ? 0.83 : cluster)
    const width = h * (0.345 + 0.22 * r())
    const lean = h * (vary() - 0.56) * 0.128
    const tint = [0x374635, 0x324537, 0x46543b, 0x515838, 0x35483d][i % 5]
    shade.set(tint).multiplyScalar(0.71 + 0.68 * r())
    for (let j = 0; j < (close ? 2 : 1); j++) {
      const top = close ? 0.6 + 0.26 * vary() : 1
      const k = 1 - 0.5 * top
      leaves.add(
        cards[(i + j) % 3],
        shade,
        [x + k * lean, y + h * k, z],
        [width * top, h * top, 1],
        new T.Euler(0, -Math.PI / 2 - a + 0.2 + r() * 0.31 + j * 1.51, (vary() - 0.5) * 0.089, 'ZXY'),
      )
    }
    if (!close) continue
    stems.push([x, y, z])
    bark.segment(trunk, 0x534334, [x, y - 0.23, z], [x + lean, y + h * 0.965, z], h * 0.017)
    for (let j = 0; j < 44; j++) {
      const t = 0.19 + (0.714 * j) / 44 + vary() * 0.08,
        theta = 2.401 * j + a + vary() * 0.84
      const span = (1.04 - t) * h * (0.205 + 0.174 * r())
      const dy = span * (r() - 0.53) * 0.65,
        dx = span * Math.sin(theta),
        dz = span * Math.cos(theta)
      const root = x + lean * t
      if (j < 12)
        bark.segment(
          twig,
          0x493d30,
          [root, y + h * t, z],
          [root + dx * 0.45, y + h * t + dy * 0.45 - span * 0.09, z + dz * 0.45],
          0.033,
        )
      const orientation = new T.Euler(Math.PI / 2 - Math.atan2(dy, span), theta, 0.045 * (r() - 0.5), 'YXZ')
      leaves.add(
        cards[3],
        shade,
        [root + dx * 0.5, y + h * t + dy * 0.5, z + dz * 0.5],
        [span, Math.hypot(span, dy), span * 1.55],
        orientation,
      )
    }
  }
  // Tufts of arching ferns between the rock shelves and the forest floor.
  for (let i = 0; i < 354; i++) {
    const z = r() * 52 - 26,
      x = (r() < 0.5 ? -1 : 1) * (17.15 + 7.06 * r())
    const y = ground(x, z) - 0.094
    for (let k = 0; k < 6; k++) {
      const a = i + (tau * k) / 6,
        angle = 0.52 + 0.83 * r(),
        len = 0.48 + 0.73 * r()
      const d = len * 0.5 * Math.sin(angle)
      leaves.add(
        cards[3],
        k % 2 ? 0x78813c : 0x909447,
        [x + d * Math.sin(a), y + 0.5 * len * Math.cos(angle), z + d * Math.cos(a)],
        [0.52 * len, len, 0.77 * len],
        new T.Euler(angle, a, 0, 'YXZ'),
      )
    }
  }
  const mesh = leaves.mesh(
    new T.ShaderMaterial({
      vertexColors: true,
      uniforms: {
        ...climate,
        cedar: { value: atlas },
        field: { value: map },
        seconds: w.time,
        sun: w.light.uniforms.sun,
      },
      side: T.DoubleSide,
      vertexShader: cedarVertex,
      fragmentShader: climateGLSL + cedarFragment,
    }),
    false,
  )
  mesh.name = 'Japanese cedars'
  mesh.renderOrder = 1
  const trunks = bark.mesh(surface(w, map, 'bark'), false)
  trunks.name = 'Cedar trunks'
  w.scene.add(trunks, mesh)
}

// Separate veils drift through the cedars at two depths. The depth buffer
// hides them behind the hillside and all architecture on this side of the gap.
function valleyMist(w: World, map: T.Texture) {
  const fog = new Batch()
  const strip = new T.CylinderGeometry(1, 1, 1, 64, 1, true)
  fog.add(strip, 0xffffff, [0, -2, 0], [57, 24, 57])
  fog.add(strip, 0xffffff, [0, -4, 0], [32, 20, 33])
  const mesh = fog.mesh(
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.BackSide,
      uniforms: { ...climate, sun: w.light.uniforms.sun, field: { value: map }, seconds: w.time },
      vertexShader: `
      varying vec3 P;
      varying float height;
      void main(){
        P=position;
        height=uv.y;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
      fragmentShader:
        climateGLSL +
        `
      uniform vec3 sun;
      uniform float seconds;
      uniform sampler2D field;
      varying vec3 P;
      varying float height;
      void main(){
        float outer=step(40.,length(P.xz));
        vec2 xz=P.xz*.0085;
        vec2 drift=seconds*vec2(.0018,.0008)*(1.+outer);
        vec2 q=xz+vec2(.016,.047)*P.y;
        vec3 wisp=texture2D(field,q+drift).rgb;
        float layer=texture2D(field,q*1.92+drift*1.58+wisp.g*.054).r;
        float billow=.54*wisp.r+.19*wisp.g+.27*layer;
        float band=sin(3.14159*height);
        float density=smoothstep(.27,.78,billow)*band*band*(.29+.16*outer);
        float toward=max(0.,dot(normalize(P-cameraPosition),sun));
        vec3 light=vec3(.325,.411,.493)+vec3(1.,.69,.37)*pow(toward,6.);
        gl_FragColor=vec4(light*skylight,density);
      }`,
    }),
    false,
  )
  mesh.name = 'Drifting valley fog'
  w.scene.add(mesh)
}

export function mountainside(w: World, map: T.Texture) {
  const soil = new T.Mesh(valley(), surface(w, map, 'soil'))
  soil.name = 'Forest floor and ravine'
  // Let paving, outcrops and the foreground canopy write depth first so
  // concealed ground does not need to run the full forest-floor shader.
  soil.renderOrder = 0.5
  w.scene.add(soil)
  outcrops(w, map)
  woodland(w, map)
  valleyMist(w, map)
  for (const s of [-1, 1]) {
    w.player.box([s * 17.5 - 1, -10, -24], [s * 17.5 + 1, 14, 25])
    w.player.box([-19, -10, s * 21.5 - 0.5], [19, 14, s * 21.5 + 0.5])
  }
}
