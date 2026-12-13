import { climate, climateGLSL } from '../climate.js'
import * as T from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { Batch, lightGLSL, seeded, type World } from '@nyaughh/lantern'

const turn = 2 * Math.PI

/** Small cutouts for fine detail. The same alpha silhouettes go into the static shadow map. */
function sprigs() {
  const random = seeded(4710)
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const c = canvas.getContext('2d')!
  c.lineCap = 'round'
  const grey = (v: number) => 'rgb(' + [v, v, v].join(',') + ')'
  function leaf(x: number, y: number, angle: number, w: number, h: number, color: string) {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, w, h, angle, 0, turn)
    c.fill()
  }
  for (let tile = 0; tile < 8; tile++) {
    c.save()
    c.translate((tile % 4) * 256, (tile < 4 ? 1 : 0) * 256)
    c.beginPath()
    c.rect(2, 2, 252, 252)
    c.clip()
    if (tile < 4) {
      // Fine tuft, broad tuft, oat spikes, and flowering sea thrift.
      const count = [26, 39, 13, 9][tile]
      for (let i = 0; i < count; i++) {
        const root = 128 + (random() - 0.5) * 135
        const spread = (root - 128) * 0.65 + (random() - 0.5) * 92
        const x = T.MathUtils.clamp(root + spread, 12, 244)
        const y = 18 + random() * (tile < 2 ? 147 : 76) + Math.abs(x - 128) * 0.27
        const width = tile < 2 ? 1.3 + random() * 3.2 : 1.2
        const bend = (random() - 0.5) * 31
        const tone = 108 + random() * 138
        c.fillStyle = grey(tone)
        c.beginPath()
        c.moveTo(root - width, 254)
        c.quadraticCurveTo(root + bend - width, y + 30, x, y)
        c.quadraticCurveTo(root + bend + width, y + 30, root + width, 254)
        c.fill()
        if (tile === 2) {
          for (let j = 0; j < 9; j++) {
            const offset = j % 2 ? 2 : -2
            leaf(
              x + offset - j * spread * 0.012,
              y + j * 2.8,
              offset * 0.16,
              1.75,
              5.4,
              grey(165 + random() * 85),
            )
          }
        }
        if (tile === 3) {
          for (let j = 0; j < 18; j++) {
            const a = j * 2.4,
              r = Math.sqrt(random()) * 9
            leaf(x + r * Math.cos(a), y + r * Math.sin(a), a, 2.2, 3.6, j % 2 ? '#e6bfc0' : '#f4e4d8')
          }
        }
      }
    } else if (tile < 7) {
      // Branchlets with alternating leaf buds and wood visible between them.
      for (let i = 0; i < 7; i++) {
        const tipX = 16 + random() * 224,
          height = 118 + random() * 110
        const curve = (random() - 0.5) * 48
        const x = (t: number) => 128 + (tipX - 128) * t + Math.sin(t * 3.14) * curve
        const y = (t: number) => 248 - t * height
        c.lineWidth = 2.7
        c.strokeStyle = '#695445'
        c.beginPath()
        c.moveTo(128, 248)
        c.quadraticCurveTo((128 + tipX) * 0.5 + 2 * curve, 248 - height * 0.5, tipX, 248 - height)
        c.stroke()
        for (let j = 0; j < 18; j++) {
          const t = 0.18 + j * 0.046
          const a = (j % 2 ? 1 : -1) * (0.4 + random() * 0.67) + (tipX - 128) * 0.004
          const h = 7 + random() * 11
          const w = tile === 4 ? 3.2 : 4 + random() * 2.9
          const p = x(t) + Math.sin(a) * h * 0.78,
            q = y(t) - Math.cos(a) * h * 0.78
          leaf(p, q, a, w, h, grey(76 + random() * 148))
          leaf(p, q, a, 0.72, h * 0.92, grey(185))
          if (tile === 6 && random() > 0.85) leaf(p, q, a, 3.2, 3.1, '#fceab6')
        }
      }
    } else {
      c.fillStyle = '#fff'
      c.fillRect(2, 2, 252, 252)
    }
    c.restore()
  }
  const texture = new T.CanvasTexture(canvas)
  texture.anisotropy = 4
  return texture
}

const vertexShader =
  lightGLSL +
  climateGLSL +
  `
  uniform float clock;
  attribute float flex;
  varying vec3 paint, point;
  varying vec2 coord;
  void main(){
    coord = uv;
    vec3 p=position;
    float gust=sin(p.x*1.27+p.z*.64+clock*1.55)+.52*sin(p.x*.82-p.z*2.3+clock*2.13);
    float flutter=.23*sin(p.z*4.1+p.x*6.2+clock*4.7);
    p.xz+=flex*(1.+rainfall*.7)*vec2(-gust-flutter, .47*gust-flutter);
    p.y-=flex*.17*abs(gust);
    vec3 n=normalize(normal);
    vec3 eye=normalize(cameraPosition-p);
    vec3 sky=mix(irradiance(p,n),vec3(.43,.56,.72),.57);
    float rim=pow(max(0.,dot(-eye,sun)),4.);
    float leaf=.16+.43*max(0.,dot(n,sun))+.18*rim;
    float shadow=visibility(position,vec3(0.,1.,0.));
    vec3 transmission=mix(vec3(1.),vec3(1.12,.97,.62),rim);
    point=p;
    paint=color*(sky*skylight*.71+sunlight*shadow*leaf*transmission*.44);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`
const fragmentShader =
  climateGLSL +
  `
  uniform sampler2D sprig;
  varying vec2 coord;
  varying vec3 paint,point;
  void main(){
    vec4 texel=texture2D(sprig,coord);
    if(texel.a<.39) discard;
    gl_FragColor=vec4(coastalHaze(paint*texel.rgb*1.31,point),1.);
  }
`

/** Round the cracks into chipped surfaces while keeping the long tilt of the strata. */
function boulder(random: () => number, detail: number) {
  const source = new T.IcosahedronGeometry(1, detail)
  source.deleteAttribute('normal')
  source.deleteAttribute('uv')
  const stone = mergeVertices(source)
  const p = stone.attributes.position
  const seed = random() * 23
  const plane = new T.Vector3(random() - 0.5, 0.39 + random() * 0.51, random() - 0.5).normalize()
  const v = new T.Vector3()
  const erode = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), 0.77)
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    v.set(erode(v.x), erode(v.y), erode(v.z))
    v.multiplyScalar(
      1 + 0.081 * Math.sin(6 * v.z + seed + v.x * 4) + 0.034 * Math.cos(v.y * 11 - seed + v.x * 7),
    )
    v.addScaledVector(plane, -0.89 * Math.max(0, plane.dot(v) - 0.73))
    v.y += 0.185 * v.x - 0.109 * v.z
    v.x -= 0.18 * v.y
    p.setXYZ(i, v.x, v.y, v.z)
  }
  stone.computeVertexNormals()
  const faces = stone.toNonIndexed()
  const smooth = faces.attributes.normal.clone()
  faces.computeVertexNormals()
  const n = faces.attributes.normal
  const other = new T.Vector3()
  for (let i = 0; i < n.count; i++) {
    v.fromBufferAttribute(n, i).lerp(other.fromBufferAttribute(smooth, i), 0.64).normalize()
    n.setXYZ(i, v.x, v.y, v.z)
  }
  return faces
}

class Bed {
  private points: number[] = []
  private uv: number[] = []
  private color: number[] = []
  private normal: number[] = []
  private flex: number[] = []
  private faces: number[] = []
  private vertex(
    x: number,
    y: number,
    z: number,
    tx: number,
    ty: number,
    tile: number,
    c: T.Color,
    value: number,
    nx: number,
    nz: number,
    wind: number,
  ) {
    this.points.push(x, y, z)
    this.uv.push(((tile % 4) + 0.012 + 0.976 * tx) / 4, (Math.floor(tile / 4) + 0.012 + 0.976 * ty) / 2)
    this.color.push(c.r * value, c.g * value, c.b * value)
    this.normal.push(nx, 0.76, nz)
    this.flex.push(wind)
  }
  sprig(
    x: number,
    y: number,
    z: number,
    angle: number,
    width: number,
    height: number,
    lean: number,
    tile: number,
    c: T.Color,
  ) {
    const i = this.points.length / 3
    const dx = Math.cos(angle),
      dz = Math.sin(angle)
    const wind = height * (tile < 4 ? 0.073 : 0.037)
    for (const s of [-1, 1]) {
      const a = x + dx * width * 0.5 * s,
        b = z + dz * width * 0.5 * s
      this.vertex(a, y, b, s * 0.5 + 0.5, 0, tile, c, tile < 4 ? 0.23 : 0.44, dx * s, dz * s, 0)
      this.vertex(
        a - dz * lean - height * 0.09,
        y + height,
        b + dx * lean,
        s * 0.5 + 0.5,
        1,
        tile,
        c,
        1.33,
        dx * s,
        dz * s,
        wind,
      )
    }
    this.faces.push(i, i + 2, i + 1, i + 2, i + 3, i + 1)
  }
  blade(x: number, z: number, a: number, w: number, h: number, spread: number, c: T.Color, thick: boolean) {
    const i = this.points.length / 3
    const dx = Math.cos(a),
      dz = Math.sin(a)
    const sway = (thick ? 0.015 : 0.082) * h
    // A bowed blade has a dark root, a lighter broad section and a tapered tip.
    for (const s of [-1, 1]) {
      this.vertex(x - dz * w * 0.4 * s, -0.017, z + dx * w * 0.4 * s, 0.5, 0.5, 7, c, 0.18, dx, dz, 0)
      this.vertex(
        x + dx * spread * 0.32 - dz * w * s,
        h * 0.61,
        z + dz * spread * 0.32 + dx * w * s,
        0.5,
        0.5,
        7,
        c,
        s < 0 ? 0.77 : 1.12,
        dx - dz * s,
        dz + dx * s,
        0.28 * sway,
      )
    }
    this.vertex(x + dx * spread - h * 0.078, h, z + dz * spread, 0.5, 0.5, 7, c, 1.56, dx, dz, sway)
    this.faces.push(i, i + 2, i + 1, i + 2, i + 3, i + 1, i + 1, i + 3, i + 4)
  }
  mesh(material: T.ShaderMaterial, texture: T.Texture) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.points, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normal, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.color, 3))
    g.setAttribute('flex', new T.Float32BufferAttribute(this.flex, 1))
    g.setIndex(this.faces)
    const mesh = new T.Mesh(g, material)
    mesh.userData.shadowCutout = texture
    mesh.castShadow = true
    return mesh
  }
}

export function addGarden(w: World, material: (kind: 'rock' | 'wood') => T.Material) {
  const random = seeded(87279),
    angle = () => turn * random()
  const texture = sprigs()
  const leaves = new T.ShaderMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    vertexShader,
    fragmentShader,
    uniforms: { ...w.light.uniforms, ...climate, clock: w.time, sprig: { value: texture } },
  })
  const rocks = new Batch(),
    wood = new Batch()
  const branch = new T.CylinderGeometry(0.29, 1, 1, 4, 1, true)
  const green = new T.Color(0x666e3c),
    straw = new T.Color(0xa18b60)
  const saltbush = new T.Color(0x536445),
    sage = new T.Color(0x919563)
  const rosette = new T.Color(0x52624d)
  const clusters = [
    [16.8, -6.3, 1.15, 0.89, 0.86],
    [17.7, -7.2, 0.73, 0.59, 0.57],
    [16, -5.5, 0.7, 0.53, 0.57],
    [12.6, -3.34, 0.72, 0.32, 0.45],
    [17.33, 3.86, 1.04, 1.28, 1.12],
    [16.68, 4.51, 1.1, 0.71, 0.6],
    [18.25, 3.46, 0.57, 0.66, 0.44],
    [14.71, 10.4, 1.15, 0.64, 0.98],
    [13.58, 10.22, 0.55, 0.35, 0.64],
    [17.4, 13.5, 0.84, 0.43, 0.66],
  ]
  function stone(x: number, z: number, rx: number, h: number, rz: number, detail: number) {
    const shade = new T.Color(0xdad5cd).multiplyScalar(0.78 + 0.31 * random())
    rocks.add(
      boulder(random, detail),
      shade,
      [x, 0.06 * h - 0.017, z],
      [rx, h, rz],
      new T.Euler(0, random() * 0.66 - 0.29, 0),
    )
    if (h > 0.32) w.player.box([x - rx * 0.8, -0.09, z - rz * 0.8], [x + rx * 0.8, h * 0.91, z + rz * 0.8])
  }
  for (const [x, z, rx, h, rz] of clusters) {
    stone(x, z, rx, h, rz, 3)
    for (let i = 0; i < 10; i++) {
      const a = angle(),
        r = 0.73 + random() * 0.8
      const radius = 0.06 + 0.29 * random() ** 2
      const px = x + Math.cos(a) * rx * r,
        pz = z + Math.sin(a) * rz * r
      if (px + radius * 1.3 < 19.52 && pz + radius * 1.3 < 15)
        stone(
          px,
          pz,
          radius,
          radius * (0.41 + random() * 0.49),
          radius * (0.51 + random() * 0.56),
          i < 3 ? 1 : 0,
        )
    }
  }
  // Keep the broad faces of the rocks clear even where the grass grows tall.
  const buried = (x: number, z: number, margin: number) =>
    clusters.some(
      ([cx, cz, rx, , rz]) => ((x - cx) / (rx + margin)) ** 2 + ((z - cz) / (rz + margin)) ** 2 < 1,
    )
  for (const [minZ, maxZ] of [
    [-10, -1.2],
    [1.2, 15],
  ]) {
    const bed = new Bed(),
      depth = maxZ - minZ
    const edge = (x: number, z: number) => Math.min(x - 10.45, 19.55 - x, z - minZ, maxZ - z)
    const point = () => [10.45 + random() * 9.1, minZ + random() * depth]
    // Groups follow overlapping wind streaks instead of a uniform lawn height.
    for (let i = 0; i < depth * 925; i++) {
      const [x, z] = point()
      const e = edge(x, z)
      if (e < 0.07 || buried(x, z, 0.06)) continue
      const field =
        0.5 +
        0.27 * Math.sin(2.14 * z - 0.87 * x) +
        0.14 * Math.cos(3.97 * x + z * 0.83) +
        0.09 * Math.sin(9 * z + x)
      const sun = (x - 10.45) / 9.1
      const h = Math.min(1.09 * e, (0.18 + 0.34 * sun) * (0.42 + field * 1.09) * (0.48 + random() * 0.72))
      const width = Math.min(e * 1.5, 0.19 + 0.62 * h)
      const c = green.clone().lerp(straw, Math.max(0, 0.6 - field * 0.75 + random() * 0.34))
      c.multiplyScalar(0.54 + random() * 0.66)
      bed.sprig(x, -0.022, z, angle(), width, h, h * (random() - 0.5) * 0.69, random() < 0.45 ? 0 : 1, c)
    }
    for (let i = 0; i < depth * 14; i++) {
      const [x, z] = point(),
        e = edge(x, z)
      if (e < 0.38 || buried(x, z, 0.17)) continue
      const thick = random() < 0.25
      const h = (0.26 + (x - 10) * 0.047) * (0.57 + random() * 0.58) * (thick ? 0.72 : 1)
      const c = thick
        ? rosette.clone().lerp(sage, random() * 0.45)
        : green.clone().lerp(straw, random() * 0.67)
      for (let j = 0; j < 23; j++) {
        const a = angle(),
          s = random()
        const reach = Math.min(0.73 * e, h * (0.09 + 0.74 * s))
        bed.blade(
          x,
          z,
          a,
          thick ? 0.022 + random() * 0.022 : 0.004 + random() * 0.009,
          h * (1.1 - s * 0.65) * (0.72 + random() * 0.51),
          reach,
          c,
          thick,
        )
      }
      if (!thick)
        for (let j = 0; j < 3; j++)
          bed.sprig(x, -0.019, z, angle(), h * 0.58, h * (1.06 + random() * 0.53), h * 0.19, 2, straw)
    }
    for (let i = 0; i < depth * 2.7; i++) {
      const [x, z] = point(),
        e = edge(x, z)
      if (e < 0.73 || buried(x, z, 0.38)) continue
      const height = Math.min(e * 0.78, (0.37 + 0.095 * (x - 10.4)) * (0.53 + 0.62 * random()))
      const c = saltbush.clone().lerp(sage, random() * 0.53)
      const from: [number, number, number] = [x, -0.024, z]
      const flower = random() < 0.36
      for (let j = 0; j < 18; j++) {
        const a = angle(),
          reach = height * random() * 0.55
        const ratio = 0.38 + random() * 0.39
        const end: [number, number, number] = [
          x + Math.sin(a) * reach - height * 0.15,
          height * ratio,
          z + Math.cos(a) * reach,
        ]
        wood.segment(branch, 0x725b3c, from, end, height * 0.022)
        for (let k = 0; k < 3; k++) {
          bed.sprig(
            end[0],
            end[1] - 0.25 * height,
            end[2],
            angle(),
            height * 0.53,
            height * (0.37 + random() * 0.35),
            height * (random() - 0.5) * 0.42,
            flower ? 6 : 4 + (j % 2),
            c,
          )
        }
      }
    }
    for (let i = 0; i < depth * 1.4; i++) {
      const [x, z] = point()
      if (edge(x, z) < 0.62 || buried(x, z, 0.46)) continue
      for (let j = 0; j < 11; j++) {
        const h = 0.18 + 0.26 * random()
        bed.sprig(
          x + random() * 0.68 - 0.34,
          -0.014,
          z + random() * 0.68 - 0.34,
          angle(),
          0.25,
          h,
          0.064,
          3,
          new T.Color(0xc4afb1),
        )
      }
    }
    const mesh = bed.mesh(leaves, texture)
    mesh.name = minZ < 0 ? 'Northern dune grass' : 'Southern dune grass'
    w.scene.add(mesh)
  }
  const stones = rocks.mesh(material('rock')),
    branches = wood.mesh(material('wood'))
  stones.name = 'Salt-weathered courtyard rocks'
  branches.name = 'Saltbush stems'
  w.scene.add(stones, branches)
}
