import { climate, climateGLSL } from '../climate.js'
import * as T from 'three'
import { createHands } from './hands.js'
import { Batch, seeded, lightGLSL, type World } from '@nyaughh/lantern'

// Small moving objects use their own lighting so that the bronze reflects
// the shoji and sky even when the direct sun is behind the hall.
function finish(w: World, metal = false) {
  return new T.ShaderMaterial({
    uniforms: {
      ...w.light.uniforms,
      ...climate,
      torchPower: { value: 0 },
      held: { value: 0 },
      minted: { value: false },
    },
    defines: metal ? { METAL: 1 } : {},
    vertexColors: true,
    vertexShader: `
      varying vec3 P,N,C,local;
      varying vec2 st;
      void main(){
        local=position;
        P=(modelMatrix*vec4(position,1.)).xyz;
        N=mat3(modelMatrix)*normal;
        C=color;
        st=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:
      lightGLSL +
      climateGLSL +
      `
      varying vec3 P,N,C,local;
      varying vec2 st;
      uniform float torchPower,held;
      uniform bool minted;
      void main(){
        vec3 n=normalize(N), v=normalize(cameraPosition-P);
        vec3 a=irradiance(P,n);
        float rim=pow(max(0.,1.-dot(n,v)),3.);
        vec3 r=reflect(-v,n);
        vec3 soft=vec3(.24,.2,.17)+vec3(1.,.73,.51)*(.14+.27*abs(n.x));
        vec3 c=C*(a+soft);
        #ifdef METAL
          float band=smoothstep(.06,.54,r.y);
          float pane=pow(max(0.,abs(r.x)*.92-r.z*.32+r.y*.16),14.);
          float edge=pow(max(0.,dot(r,normalize(vec3(-.55,.38,.8)))),16.);
          c=C*(a*.46+.15+band*vec3(.68,.74,.83));
          c+=(C+.035)*(pane*vec3(1.75,.99,.4)+edge*1.75+.49*rim);
          float patina=sin(51.*st.x+cos(31.*st.y))*cos(71.*st.y+1.7*cos(17.*st.x));
          c*=.91+.057*patina+.032*sin(357.*st.y+2.9*patina);
          if(minted){
            // The relief catches a narrower band of sky than the bell.
            float glint=pow(max(0.,dot(r,normalize(vec3(-.28,.9,.32)))),44.);
            float worn=smoothstep(.053,.073,abs(local.z));
            c*=.73+.37*worn+.06*patina;
            c+=C*glint*(.86+1.4*worn);
          }
        #else
          c*=.47+.74*smoothstep(-.64,.96,dot(n,normalize(vec3(-.62,1.,.48))));
          c+=C*rim*.13;
          // The twisted cord darkens in its grooves and where the fingers
          // close. Fade the fine strands at distance to prevent shimmer.
          float radius=length(local.xz);
          float twist=st.y*6.283185*16.+st.x*152.;
          float weave=(.105*sin(twist)+.054*cos(twist*2.+1.6))*
            (1.-smoothstep(.75,3.8,fwidth(twist)));
          float grooves=mix(1.,.56+.44*smoothstep(.017,.032,radius),smoothstep(-1.16,-1.12,local.y));
          float shade=held*(1.-smoothstep(.026,.081,abs(local.y+.956)));
          c*=grooves*(.87+weave)*(1.-.43*shade);
          c+=.036*vec3(1.,.86,.68)*pow(max(0.,dot(r,normalize(vec3(-.6,.78,.5)))),14.);
        #endif
        if(torchPower>0.){
          float hot=smoothstep(.85,.99,(mat3(viewMatrix)*v).z);
          c+=(C+.03)*1.26*hot*max(dot(n,v),0.);
        }
        float d=length(cameraPosition-P);
        c*=mix(skylight,vec3(1.,.66,.4),lamplight*.53);
        gl_FragColor=vec4(haze(mix(c,vec3(.28,.365,.46)*skylight,min(.4,d*d*.00013)),d),1.);
      }`,
  })
}

const lathe = (profile: number[][], steps = 32) =>
  new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    steps,
  )
const around = new T.Euler(Math.PI / 2, 0, 0)

// Pierced brass five-yen piece. Both sides carry relief and a beaded edge.
function fiveYen(metal: T.Material) {
  const parts = new Batch()
  const rim = 0xffd276,
    field = 0xd99735
  const grain = new T.SphereGeometry(1, 8, 5)
  const line = new T.CylinderGeometry(1, 1, 1, 6)
  const disc = lathe(
    [
      [0.245, -0.055],
      [0.915, -0.055],
      [0.94, -0.067],
      [0.989, -0.067],
      [1, -0.052],
      [1, 0.052],
      [0.989, 0.067],
      [0.94, 0.067],
      [0.915, 0.055],
      [0.245, 0.055],
      [0.223, 0.049],
      [0.223, -0.051],
      [0.245, -0.055],
    ],
    56,
  )
  parts.add(disc, field, [0, 0, 0], [1, 1, 1], around)
  for (const s of [-1, 1]) {
    parts.add(new T.TorusGeometry(0.966, 0.023, 6, 44), rim, [0, 0, 0.061 * s])
    parts.add(new T.TorusGeometry(0.264, 0.016, 6, 32), rim, [0, 0, 0.058 * s])
  }
  for (let i = 0; i < 18; i++) {
    const t = (i * Math.PI) / 9
    parts.add(
      new T.BoxGeometry(0.055, 0.063, 0.029),
      rim,
      [Math.sin(t) * 0.304, Math.cos(t) * 0.304, 0.065],
      [1, 1, 1],
      new T.Euler(0, 0, -t),
    )
  }
  // Rice stalk and water.
  for (let i = 0; i < 13; i++) {
    const t = i * 0.143 + 0.46
    parts.add(
      grain,
      rim,
      [Math.cos(t) * 0.701, Math.sin(t) * 0.701, 0.06],
      [0.09, 0.035, 0.028],
      new T.Euler(0, 0, t - 1.04),
    )
    parts.add(
      grain,
      rim,
      [Math.cos(t) * 0.599, Math.sin(t) * 0.599, 0.06],
      [0.086, 0.031, 0.027],
      new T.Euler(0, 0, t - 1.96),
    )
  }
  for (let j = -2; j < 3; j++)
    for (const s of [-1, 1])
      parts.segment(
        line,
        rim,
        [s * 0.37, -0.17 + j * 0.057, 0.054],
        [s * 0.843, -0.17 + j * 0.057, 0.054],
        0.012,
      )
  // Two young shoots on the reverse, glimpsed as the coin tips over.
  for (const side of [-1, 1]) {
    parts.segment(line, rim, [side * 0.39, -0.36, -0.059], [side * 0.58, 0.25, -0.059], 0.015)
    for (let j = 0; j < 4; j++) {
      const direction = j % 2 === 0 ? 1 : -1
      parts.add(
        grain,
        rim,
        [side * (0.45 + j * 0.042 + 0.088 * direction), -0.19 + j * 0.133, -0.061],
        [0.131, 0.051, 0.025],
        new T.Euler(0, 0, side * direction * 0.76),
      )
    }
  }
  // 五円
  for (const [a, b, x, y] of [
    [-0.418, -0.434, -0.07, -0.434],
    [-0.23, -0.434, -0.313, -0.73],
    [-0.389, -0.55, -0.102, -0.55],
    [-0.121, -0.55, -0.121, -0.73],
    [-0.46, -0.73, -0.04, -0.73],
    [0.071, -0.73, 0.071, -0.406],
    [0.071, -0.406, 0.409, -0.406],
    [0.409, -0.406, 0.409, -0.722],
    [0.409, -0.722, 0.34, -0.722],
    [0.071, -0.545, 0.409, -0.545],
    [0.24, -0.409, 0.24, -0.545],
  ]) {
    parts.segment(line, rim, [a, b, 0.066], [x, y, 0.066], 0.021)
  }
  const coin = parts.mesh(metal, false)
  coin.scale.setScalar(0.0145)
  coin.name = 'Offering / five yen'
  coin.visible = false
  return coin
}

// A local contact shadow on the struck slat. The hall uses a static sun
// shadow, so redrawing all of its casters for a moving coin would be costly.
function rimShadow(coin: T.Mesh) {
  const spot = new T.Mesh(
    new T.PlaneGeometry(0.113, 0.061),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { center: { value: coin.position } },
      vertexShader: `
      varying vec3 d;
      uniform vec3 center;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        d=center-p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
      fragmentShader: `
      varying vec3 d;
      void main(){
        float h=dot(d.yz,vec2(.896,-.444));
        float rise=max(0.,h-.0145);
        vec2 q=vec2(d.x,dot(d.yz,vec2(.444,.896)));
        float r=length(q/vec2(.021+.52*rise,.008+.65*rise));
        float fade=smoothstep(-.003,.009,h)*(1.-smoothstep(.012,.064,h));
        gl_FragColor=vec4(.013,.006,.003,.62*fade*(1.-smoothstep(.05,1.,r)));
      }`,
    }),
  )
  spot.visible = false
  spot.name = 'Offering / rim shadow'
  return spot
}

const instruments = new WeakMap<World, { bell: T.Mesh; rope: T.Mesh; held: { value: number } }>()
export function shrineBell(w: World) {
  const existing = instruments.get(w)
  if (existing) return existing
  const metal = finish(w, true),
    cloth = finish(w)
  const gilded = 0xe4a446
  const body = new Batch(),
    braid = new Batch()
  // Cast suzu, with a broad raised joining seam, polished rings and a
  // brass suspension eye. All motion originates at the uppermost ring.
  const shell: number[][] = []
  for (let i = 0; i <= 22; i++) {
    const angle = (Math.PI * (i + 0.6)) / 23.2
    shell.push([0.201 * Math.sin(angle), -0.283 - 0.196 * Math.cos(angle)])
  }
  body.add(lathe(shell, 44), 0xb88033, [0, 0, 0])
  const ring = (radius: number, tube: number) => new T.TorusGeometry(radius, tube, 8, 40)
  for (const [h, r, t] of [
    [0.28, 0.205, 0.014],
    [0.257, 0.2, 0.004],
    [0.302, 0.2, 0.005],
    [0.134, 0.133, 0.005],
    [0.105, 0.088, 0.009],
    [0.466, 0.065, 0.007],
  ]) {
    body.add(ring(r, t), gilded, [0, -h, 0], [1, 1, 1], around)
  }
  body.add(ring(0.057, 0.014), gilded, [0, -0.036, 0], [1, 1, 1], new T.Euler(0, Math.PI / 2, 0))
  const sphere = new T.SphereGeometry(1, 14, 9)
  body.add(sphere, 0x673e1c, [0, -0.486, 0], [0.051, 0.029, 0.051])
  for (const sign of [-1, 1]) {
    const theta = sign * 0.79
    const center: [number, number, number] = [0.182 * Math.sin(theta), -0.367, 0.182 * Math.cos(theta)]
    const turn = new T.Euler(0.45, theta, 0, 'YXZ')
    body.add(sphere, 0x21160c, center, [0.034, 0.034, 0.003], turn)
    body.add(ring(0.035, 0.004), gilded, center, [1, 1, 1], turn)
    const curve = new T.CatmullRomCurve3(
      Array.from({ length: 10 }, (_, i) => {
        const a = i * 0.123
        return new T.Vector3(0.144 * sign * Math.sin(a), -0.283 - 0.197 * Math.cos(a), 0.142 * Math.sin(a))
      }),
    )
    body.add(new T.TubeGeometry(curve, 14, 0.006, 6), 0x25160b, [0, 0, 0])
  }
  const bell = body.mesh(metal, false)
  bell.name = 'Offering / suzu'
  bell.position.set(0, 4.53, -22.086)
  const cord = new T.CylinderGeometry(1, 1, 1, 5, 1, true)
  const rnd = seeded(94107)
  for (let j = 0; j < 3; j++) {
    const path: T.Vector3[] = []
    for (let i = 0; i <= 100; i++) {
      const t = i / 100,
        a = (2 * Math.PI * j) / 3 + t * 42
      path.push(new T.Vector3(0.018 * Math.cos(a), -1.209 * t, 0.018 * Math.sin(a)))
    }
    braid.add(
      new T.TubeGeometry(new T.CatmullRomCurve3(path), 148, 0.0176, 14),
      [0xe1c996, 0xab2816, 0xf3deae][j],
      [0, 0, 0],
    )
  }
  braid.add(
    lathe(
      [
        [0.034, -1.288],
        [0.058, -1.237],
        [0.058, -1.148],
        [0.035, -1.134],
      ],
      22,
    ),
    0xc88c36,
    [0, 0, 0],
  )
  for (let i = 0; i < 10; i++) {
    braid.add(
      ring(0.058, 0.006),
      i === 0 || i === 9 ? 0xeabb64 : 0xa31d13,
      [0, -1.145 - i * 0.01, 0],
      [1, 1, 1],
      around,
    )
  }
  for (let i = 0; i < 80; i++) {
    const a = i * 2.39996,
      c = Math.cos(a),
      s = Math.sin(a)
    const r = 0.036 + 0.052 * Math.sqrt(rnd())
    braid.segment(
      cord,
      i % 4 ? 0xd8a956 : 0x9d652b,
      [c * 0.044, -1.231, s * 0.044],
      [c * r, -1.48 + rnd() * 0.035, s * r],
      0.0063,
    )
  }
  const rope = braid.mesh(cloth, false)
  rope.position.y = -0.48
  rope.name = 'Offering / braided pull'
  bell.add(rope)
  w.scene.add(bell)
  const instrument = { bell, rope, held: cloth.uniforms.held }
  instruments.set(w, instrument)
  return instrument
}
export function votive(w: World) {
  const { bell, rope, held } = shrineBell(w)
  const { left, right } = createHands(w)
  const brass = finish(w, true)
  brass.uniforms.minted.value = true
  const coin = fiveYen(brass)
  const shadow = rimShadow(coin)
  w.scene.add(left, right, coin, shadow)
  return { left, right, coin, shadow, bell, rope, held }
}
