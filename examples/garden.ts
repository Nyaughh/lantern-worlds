import { climate, climateGLSL } from './climate.js'
import * as T from 'three'
import { Batch, seeded, type World } from '@nyaughh/lantern'
import { foliage } from './surfaces.js'
import { ground, lamps } from './layout.js'
import { Strips, maples, palette } from './trees.js'
import type { Vec3 } from '@nyaughh/lantern/bake'

const { cos, sin, PI } = Math
const tau = 2 * PI
function stencil(kind: 'maple' | 'single' | 'grass' | 'plume' | 'blade' | 'fern') {
  const c = document.createElement('canvas')
  c.width = c.height = kind === 'blade' ? 32 : 512
  const ctx = c.getContext('2d')!,
    r = seeded(574)
  const shade = (n: number) => 'rgb(' + n + ',' + n + ',' + n + ')'
  function line(x: number, y: number, b: number, d: number, width: number, color: string) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(b, d)
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.stroke()
  }
  // The seven lobes share a fan of veins and an offset petiole.
  function maple(x: number, y: number, size: number, rot: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.scale(size, size)
    line(0, 0.43, 0, -0.02, 0.029, '#895135')
    ctx.beginPath()
    ctx.moveTo(0, 0)
    for (let j = -3; j <= 3; j++) {
      const a = j * 0.63,
        d = (1 - 0.061 * j * j) * (0.95 + 0.05 * r())
      const v = (q: number, h: number) => ctx.lineTo(sin(a + q) * d * h, -cos(a + q) * d * h)
      v(-0.31, 0.32)
      for (let n = 0; n < 4; n++) {
        v(-0.31 + n * 0.052, 0.61 + n * 0.076)
        v(-0.216 + n * 0.044, 0.52 + n * 0.084)
      }
      v(0, 1)
      for (let n = 3; n >= 0; n--) {
        v(0.216 - n * 0.044, 0.52 + n * 0.084)
        v(0.31 - n * 0.052, 0.61 + n * 0.076)
      }
      v(0.31, 0.32)
    }
    ctx.closePath()
    const grad = ctx.createLinearGradient(-0.72, -0.3, 0.66, 0.17)
    const tone = 0.71 + 0.29 * r()
    grad.addColorStop(0, shade(212 * tone))
    grad.addColorStop(0.49, shade(251 * tone))
    grad.addColorStop(0.53, shade(172 * tone))
    grad.addColorStop(1, shade(238 * tone))
    ctx.fillStyle = grad
    ctx.fill()
    for (let j = -3; j <= 3; j++) {
      const a = j * 0.63,
        d = (1 - 0.061 * j * j) * 0.89
      line(0, 0, sin(a) * d, -cos(a) * d, 0.012, 'rgba(247,209,110,.7)')
      if (kind === 'single') {
        for (let n = 0; n < 4; n++)
          for (const sign of [-1, 1]) {
            const h = 0.32 + 0.136 * n
            line(
              sin(a) * d * h,
              -cos(a) * d * h,
              sin(a + sign * 0.145) * d * (h + 0.15),
              -cos(a + sign * 0.145) * d * (h + 0.15),
              0.004,
              'rgba(249,195,115,.5)',
            )
          }
      }
    }
    ctx.restore()
  }
  if (kind === 'maple') {
    line(256, 512, 256, 51, 3.9, '#754428')
    for (let j = 0; j < 14; j++) {
      const y = 459 - j * 28,
        end = 256 + (j % 2 ? 1 : -1) * (147 + r() * 56) * Math.min(1, y / 230)
      line(256, y, end, y - 79, 1.6, '#73422c')
      for (let n = 0; n < 9; n++) {
        const t = (n + r()) / 9,
          u = 256 + t * (end - 256),
          v = y - t * 79,
          a = (r() - 0.5) * 4.4
        const x = u + sin(a) * 32,
          z = v - cos(a) * 32
        line(u, v, x, z, 1.33, '#834f2d')
        maple(x, z, 27 + r() * 22, a)
      }
    }
    maple(256, 52, 49, 0.15)
  } else if (kind === 'single') maple(256, 348, 328, 0)
  else if (kind === 'grass') {
    for (let i = 0; i < 31; i++) {
      const x = 102 + 309 * r(),
        y = r() ** 1.35 * 411 + 7,
        tip = 27 + r() * 459
      const w = 4.5 + r() * 7.5
      ctx.beginPath()
      ctx.moveTo(x - w, 512)
      ctx.quadraticCurveTo(x - w, 182 + y * 0.53, tip, y)
      ctx.quadraticCurveTo(x + w * 0.42, 181 + y * 0.53, x + w, 512)
      ctx.fillStyle = shade(133 + 122 * r())
      ctx.fill()
    }
  } else if (kind === 'plume') {
    line(256, 512, 256, 27, 23, '#ad965f')
    line(262, 512, 262, 32, 7, '#e0cc9a')
    for (let j = 0; j < 22; j++) {
      const y = 152 - j * 5.5,
        side = (j % 2 ? 1 : -1) * (0.4 + r() * 0.6)
      const x = 256 + side * y,
        rise = 22 + r() * 37
      line(256, y, x, y - rise, 3, '#ceb485')
      for (let i = 0; i < 23; i++) {
        const t = r(),
          u = 256 + (x - 256) * t,
          v = y - rise * t
        line(u, v, u + side * (11 + r() * 42), v - 3 - r() * 20, 2.9, shade(144 + 111 * r()))
      }
    }
  } else if (kind === 'fern') {
    line(256, 512, 256, 18, 7, '#ad9b76')
    for (let j = 0; j < 17; j++)
      for (const s of [-1, 1]) {
        const y = 430 - 23 * j,
          x = 256 + s * (151 + 38 * r()) * Math.sin((0.29 + j * 0.041) * PI)
        ctx.beginPath()
        ctx.moveTo(256, y)
        ctx.quadraticCurveTo(x, y + 7, x, y - 55)
        ctx.quadraticCurveTo(x - s * 23, y - 40, 256, y - 16)
        ctx.fillStyle = shade(122 + r() * 106)
        ctx.fill()
        line(256, y - 6, x, y - 55, 1.6, '#a8a07a')
      }
  } else {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, 32, 32)
    line(16, 32, 16, 0, 4, '#ccc')
  }
  const texture = new T.CanvasTexture(c)
  texture.anisotropy = 4
  return texture
}

// Cache projected triangles in small cells so litter rests on the actual paving and
// soil, including triangle interpolation, stair treads and irregular ground heights.
function heights(w: World) {
  type Triangle = {
    x: number
    z: number
    y: number
    ux: number
    uz: number
    vx: number
    vz: number
    uy: number
    vy: number
  }
  const cells = new Map<number, Triangle[]>()
  w.scene.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh)) return
    const flags = mesh.material.defines
    if (!flags?.SOIL && !flags?.PATH) return
    const g = mesh.geometry,
      p = g.attributes.position,
      indices = g.index
    const index = (i: number) => (indices ? indices.getX(i) : i)
    for (let n = 0; n < (indices?.count ?? p.count); n += 3) {
      const a = index(n),
        b = index(n + 1),
        c = index(n + 2)
      const x = p.getX(a),
        z = p.getZ(a),
        y = p.getY(a),
        bx = p.getX(b),
        cx = p.getX(c),
        bz = p.getZ(b),
        cz = p.getZ(c)
      const ux = bx - x,
        uz = bz - z,
        vx = cx - x,
        vz = cz - z,
        d = ux * vz - uz * vx
      if (Math.abs(d) < 1e-8) continue
      const triangle = {
        x,
        z,
        y,
        ux: vz / d,
        uz: -vx / d,
        vx: -uz / d,
        vz: ux / d,
        uy: p.getY(b) - y,
        vy: p.getY(c) - y,
      }
      for (
        let i = Math.max(-24, Math.floor(Math.min(x, bx, cx)));
        i <= Math.min(24, Math.max(x, bx, cx));
        i++
      ) {
        for (
          let j = Math.max(-30, Math.floor(Math.min(z, bz, cz)));
          j <= Math.min(29, Math.max(z, bz, cz));
          j++
        ) {
          const id = i * 100 + j
          const cell = cells.get(id)
          if (cell) cell.push(triangle)
          else cells.set(id, [triangle])
        }
      }
    }
  })
  return (x: number, z: number) => {
    let h = -Infinity
    const bucket = cells.get(Math.floor(x) * 100 + Math.floor(z))
    if (bucket)
      for (const t of bucket) {
        const dx = x - t.x,
          dz = z - t.z
        const u = dx * t.ux + dz * t.uz,
          v = dx * t.vx + dz * t.vz
        if (u >= -1e-6 && v >= -1e-6 && u + v <= 1.000001) h = Math.max(h, t.y + t.uy * u + t.vy * v)
      }
    return Number.isFinite(h) ? h : ground(x, z) - 0.065
  }
}

// Resolve ground cover against the projected footprint of the actual rock
// meshes. A small expansion keeps bent seed heads away from the rock face.
function outcropMask(w: World) {
  const pitch = 10,
    width = 440,
    height = 520,
    mask = new Uint8Array(width * height)
  w.scene.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh) || !mesh.material.defines?.ROCK) return
    const g = mesh.geometry,
      p = g.attributes.position
    const at = (i: number) => (g.index ? g.index.getX(i) : i)
    for (let i = 0; i < (g.index?.count ?? p.count); i += 3) {
      const a = at(i),
        b = at(i + 1),
        c = at(i + 2)
      const left = Math.max(0, Math.floor((22 + Math.min(p.getX(a), p.getX(b), p.getX(c))) * pitch) - 1)
      const right = Math.min(width, Math.ceil((22 + Math.max(p.getX(a), p.getX(b), p.getX(c))) * pitch) + 1)
      const first = Math.max(0, Math.floor((26 + Math.min(p.getZ(a), p.getZ(b), p.getZ(c))) * pitch) - 1)
      const last = Math.min(height, Math.ceil((26 + Math.max(p.getZ(a), p.getZ(b), p.getZ(c))) * pitch) + 1)
      if (left >= right) continue
      for (let row = first; row < last; row++) mask.fill(1, width * row + left, width * row + right)
    }
  })
  return (x: number, z: number) =>
    mask[Math.floor((26 + z) * pitch) * width + Math.floor((22 + x) * pitch)] === 1
}

export function plant(w: World, map: T.Texture) {
  const blocked = outcropMask(w)
  const soil = heights(w),
    r = seeded(290)
  const single = stencil('single')
  maples(w, map, stencil('maple'), soil)
  const grass = new Strips(),
    blades = new Strips(),
    flowers = new Strips(),
    fern = new Strips(),
    mulch = new Strips()
  const tint = new T.Color(),
    gold = new T.Color(0xcaa253),
    green = new T.Color(0x738246)

  function frond(
    patch: Strips,
    x: number,
    y: number,
    z: number,
    a: number,
    h: number,
    width: number,
    lean: number,
    bow: number,
  ) {
    const dx = cos(a),
      dz = sin(a),
      bend = h * lean
    const sx = -dz * width * 0.68,
      sz = dx * width * 0.68
    const left = soil(x - sx, z - sz),
      right = soil(x + sx, z + sz)
    patch.row(x, Math.min(y, (left + right) * 0.5) - 0.043, z, sx, (right - left) * 0.5, sz, tint, 0)
    patch.row(
      x + dx * bend * 0.29,
      y + h * (0.53 + bow * 0.25),
      z + dz * bend * 0.29,
      -dz * width,
      0.014,
      dx * width,
      tint,
      0.53,
    )
    patch.row(
      x + dx * bend + h * 0.13,
      y + h * (1 - bow),
      z + dz * bend,
      -dz * width,
      -0.012,
      dx * width,
      tint,
      1,
    )
  }
  // Fine, individually tapered leaves break up the wind-combed clumps.
  function blade(x: number, y: number, z: number, a: number, h: number, long: boolean) {
    const length = h * (0.13 + 0.58 * r()),
      fall = length * r() * 0.24
    const dx = cos(a),
      dz = sin(a),
      width = 0.005 + r() * 0.007
    blades.row(x, y - 0.042, z, -dz * width, 0, dx * width, tint, 0)
    const steps = long ? 3 : 2
    for (let n = 1; n < steps; n++) {
      const t = n / steps,
        f = t * t,
        u = width * (1 - f)
      blades.row(
        x + (dx * length + h * 0.1) * f,
        y + h * (1.28 * t - 0.28 * f) - fall * f,
        z + dz * length * f,
        -dz * u,
        0.003,
        dx * u,
        tint,
        t,
      )
    }
    const i = blades.points.length / 3
    blades.vertex(x + dx * length + h * 0.1, y + h - fall, z + dz * length, tint, 0.5, 1, 1.21)
    blades.faces.push(i - 2, i - 1, i)
  }
  for (let i = 0; i < 15200; i++) {
    const x = (r() - 0.5) * 42,
      z = r() * 49 - 24
    const edge = Math.abs(x)
    if (blocked(x, z) || edge < 2.12 || ((z < -20 || z > 19.8) && edge < 6.3)) continue
    if (edge < 2.85 && (lamps.some((l) => Math.abs(l - z) < 0.42) || Math.abs(z - 3) < 0.49)) continue
    const y = soil(x, z),
      a = tau * r()
    const field =
      0.49 +
      0.22 * cos(0.83 * x + z * 0.69) +
      0.16 * sin(1.72 * x - z * 0.96) +
      0.11 * sin(4.2 * x + z * 2.42)
    const spread = T.MathUtils.smoothstep(edge, 1.85, 3.74)
    const h = (0.24 + r() * 0.32 + field * 0.39) * (0.59 + spread * 0.45)
    tint
      .copy(green)
      .lerp(gold, 0.21 + field * 0.66)
      .multiplyScalar(0.74 + r() * 0.58)
    frond(grass, x, y, z, a, h, 0.12 + 0.1 * r(), 0.11 + r() * 0.32, 0.02)
    if (edge < 8 || r() < 0.44) {
      for (let k = 0; k < 3; k++) {
        const theta = a + 2.4 * k,
          u = x + 0.055 * cos(theta),
          v = z + 0.055 * sin(theta)
        tint
          .copy(green)
          .lerp(gold, r() * 0.51 + field * 0.44)
          .multiplyScalar(0.72 + r() * 0.6)
        blade(u, soil(u, v), v, theta, h * (0.58 + r() * 0.68), k !== 1)
      }
    }
    if (field > 0.47 && r() < 0.28) {
      tint.set(0xead6a5).multiplyScalar(0.78 + r() * 0.34)
      const l = h * (1.25 + r() * 0.42),
        bend = 0.09 + 0.22 * r()
      frond(flowers, x, y, z, a, l, 0.073, bend, 0)
    }
    if (field < 0.4 && r() < 0.102) {
      for (let j = 0; j < 7; j++) {
        tint
          .set(0x77803c)
          .lerp(gold, r() * 0.53)
          .multiplyScalar(0.71 + r() * 0.56)
        frond(fern, x, y, z, a + j * 2.4, 0.29 + r() * 0.34, 0.09, 0.64 + 0.49 * r(), r() * 0.62)
      }
    }
  }

  // Shorter ground cover fills the spaces between tall plants. The downhill
  // corner is sunk independently so exposed roots follow steep banks.
  for (let i = 0; i < 16700; i++) {
    const x = (r() - 0.5) * 34,
      z = r() * 42 - 21,
      edge = Math.abs(x)
    if (blocked(x, z) || edge < 2.14 || ((z < -19 || z > 19) && edge < 6)) continue
    const a = tau * r(),
      size = 0.127 + 0.113 * r(),
      h = 0.125 + 0.286 * r()
    const dx = cos(a) * size,
      dz = sin(a) * size,
      y = soil(x, z)
    const left = soil(x - dx, z - dz),
      right = soil(x + dx, z + dz)
    tint
      .copy(green)
      .lerp(gold, r() * 0.67)
      .multiplyScalar(0.6 + 0.45 * r())
    grass.row(x, Math.min((left + right) * 0.5, y) - 0.033, z, dx, (right - left) * 0.5, dz, tint, 0)
    grass.row(x + h * 0.23, y + h, z, dx * 1.35, 0.04, dz * 1.35, tint, 1)
  }
  for (let i = 0; i < 5700; i++) {
    const x = (r() - 0.5) * 19,
      z = r() * 41 - 20.4
    const edge = Math.abs(x)
    if (edge < 1.8 && r() > 0.14 + 0.34 * edge) continue
    if (edge >= 1.7 && edge < 2.08) continue
    const y = soil(x, z),
      a = tau * r(),
      d = 0.038 + 0.061 * r(),
      cx = d * cos(a),
      cz = d * sin(a)
    const sx = soil(x + cx, z + cz) - y,
      sz = soil(x - cz, z + cx) - y
    // Reject a leaf if a tread drops away under its back edge.
    if (
      Math.max(Math.abs(sx), Math.abs(sz)) > 0.046 ||
      Math.abs(soil(x - cx, z - cz) - y + sx) > 0.014 ||
      Math.abs(soil(x + cz, z - cx) - y + sz) > 0.014
    )
      continue
    tint.set(palette[i % 3][i % 4]).multiplyScalar(0.43 + 0.46 * r())
    for (const t of [-1, 0, 1]) {
      const curl = t * t * 0.006
      mulch.row(x - cz * t, y + 0.0025 + sz * t + curl, z + cx * t, cx, sx, cz, tint, 0.5 + t * 0.5)
    }
  }
  w.scene.add(
    grass.mesh(foliage(w, stencil('grass'), 'grass'), 'Tufts'),
    blades.mesh(foliage(w, stencil('blade'), 'blade'), 'Blades'),
    fern.mesh(foliage(w, stencil('fern'), 'grass'), 'Ferns'),
    flowers.mesh(foliage(w, stencil('plume'), 'plume'), 'Silvergrass'),
    mulch.mesh(foliage(w, single, 'fallen'), 'Windfall'),
  )
  drift(w, single)
}

function drift(w: World, leaf: T.Texture) {
  const r = seeded(821),
    card = new T.PlaneGeometry(1, 1),
    b = new Batch()
  for (let i = 0; i < 286; i++) {
    const s = 0.089 + r() * 0.081
    b.add(card, palette[i % 3][i % 4], [0, 0, 0], [s, s, 1])
  }
  const mesh = b.mesh(
    new T.ShaderMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      uniforms: { ...climate, time: w.time, leaf: { value: leaf } },
      vertexShader: `
      varying vec3 c;
      varying vec2 st;
      uniform float time;
      float hash(float i){return fract(sin(i)*9238.21);}
      void main(){
        float id=float(gl_VertexID/4)+1.;
        float t=time*(.75+hash(id)*.74);
        float a=id*41.+t*2.45+.6*sin(t*4.+id);
        vec3 v=position;
        v.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*v.yz;
        v.xy=mat2(sin(a*.7),cos(a*.7),-cos(a*.7),sin(a*.7))*v.xy;
        v.x+=mod(34.*hash(id*2.1)+.85*t,34.)-17.+.65*cos(a);
        v.z+=47.*hash(id*6.1)-23.+.64*sin(a);
        v.y+=mod(10.*hash(id*4.5)-t,10.)-.72+.24*sin(a);
        c=color*(.54+.53*abs(sin(a)));
        st=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
      }`,
      fragmentShader:
        climateGLSL +
        `varying vec3 c; varying vec2 st; uniform sampler2D leaf;
      void main(){vec4 f=texture2D(leaf,st); if(f.a<.44) discard; gl_FragColor=vec4(f.rgb*c*skylight,1.);}`,
    }),
    false,
  )
  mesh.frustumCulled = false
  w.scene.add(mesh)
  const g = new T.BufferGeometry()
  const point = (): Vec3 => [r() * 29 - 14, r() * 7 + 0.5, r() * 42 - 20]
  g.setAttribute('position', new T.Float32BufferAttribute(Array.from({ length: 905 }, point).flat(), 3))
  w.scene.add(
    new T.Points(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { ...climate, time: w.time },
        vertexShader: `uniform float time; varying float a;
      void main(){vec3 p=position;
        p.x+=sin(time*.34+p.z)*1.27;p.y+=.35*cos(p.x+time*.7);
        vec4 v=viewMatrix*vec4(p,1.);
        a=.02+.26*pow(max(0.,sin(p.z*2.+p.y+time*1.23)),4.);
        gl_PointSize=clamp(19./(-v.z),1.,5.);
        gl_Position=projectionMatrix*v;}`,
        fragmentShader:
          climateGLSL +
          `varying float a;
      void main(){gl_FragColor=vec4(1.,.74,.35,(1.-rainfall)*a*(1.-smoothstep(.15,.5,length(gl_PointCoord-.5))));}`,
      }),
    ),
  )
}
