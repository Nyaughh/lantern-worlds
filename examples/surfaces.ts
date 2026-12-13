import { climate, climateGLSL, skyGLSL } from './climate.js'
import { groveLight, groveSky, scans } from './grove.js'
import * as T from 'three'
import { lightGLSL, seeded, type World } from '@nyaughh/lantern'

/** Four periodic noise bands. One mipmapped lookup supplies grain and larger stains. */
export function grain() {
  const N = 512,
    bytes = new Uint8Array(N * N * 4),
    rand = seeded(17)
  const sum = new Float32Array(N * N)
  for (let level = 0; level < 8; level++) {
    const n = 4 << level,
      step = N / n,
      a = Float32Array.from({ length: n * n }, () => rand() - 0.5)
    for (let y = 0; y < N; y++) {
      const j = Math.floor(y / step),
        row = j * n,
        next = ((j + 1) % n) * n,
        dy = y / step - j,
        fy = dy * dy * (3 - 2 * dy)
      for (let x = 0; x < N; x++) {
        const i = Math.floor(x / step),
          k = (i + 1) % n,
          dx = x / step - i,
          fx = dx * dx * (3 - 2 * dx),
          idx = y * N + x
        const v =
          (a[row + i] * (1 - fx) + a[row + k] * fx) * (1 - fy) +
          (a[next + i] * (1 - fx) + a[next + k] * fx) * fy
        sum[idx] += v * (1 - level * 0.087)
        if (level === 1 || level === 4 || level === 7) {
          bytes[4 * idx + (level - 1) / 3] = Math.max(0, Math.min(255, 128 + sum[idx] * 116))
          sum[idx] = 0
        }
        if (level === 7) bytes[4 * idx + 3] = rand() * 255
      }
    }
  }
  const map = new T.DataTexture(bytes, N, N)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = true
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

const atmosphere =
  climateGLSL +
  `
vec3 air(vec3 c,vec3 p){
  vec3 v=p-cameraPosition;
  float d=length(v);
  float s=max(0.,dot(normalize(v),sun));
  float fog=1.-exp(-d*.0091-max(-p.y-1.,0.)*.14);
  vec3 mist=vec3(.28,.365,.46)+pow(s,6.)*vec3(.84,.54,.26);
  mist=mix(mist, mix(hazeColor(),horizonTint,pow(s,5.)*(1.-cloudCover)),max(1.-daylight,cloudCover));
  return haze(mix(c,mist,fog*fog*(2.-fog)),d);
}
`
export function surface(
  w: World,
  map: T.Texture,
  mode: 'rock' | 'soil' | 'timber' | 'bronze' | 'path' | 'lit' | 'bark',
) {
  const textures = scans(map)
  const prefix =
    mode === 'bark'
      ? 'bark2'
      : mode === 'soil'
        ? 'forest'
        : mode === 'rock'
          ? 'moss'
          : mode === 'path'
            ? 'floor'
            : 'wood'
  return new T.ShaderMaterial({
    uniforms: {
      ...w.light.uniforms,
      ...climate,
      noiseMap: { value: map },
      time: w.time,
      torchPower: { value: 0 },
      stoneColor: { value: textures[prefix + '_diff'] },
      properties: { value: textures[prefix + '_arm'] },
      stoneNormal: { value: textures[prefix + '_nor_gl'] },
      radianceMap: { value: textures.sky },
    },
    defines: { [mode.toUpperCase()]: 1 },
    vertexColors: true,
    vertexShader: `
      varying vec3 p,n,tint;
      varying vec2 vUv;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        n=normalize(mat3(modelMatrix)*normal);tint=color;vUv=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: lightGLSL + atmosphere + groveSky + groveLight,
  })
}
export function addSky(w: World, map: T.Texture) {
  const sky = new T.Mesh(
    new T.SphereGeometry(490, 36, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        ...climate,
        sun: w.light.uniforms.sun,
        time: w.time,
        fields: { value: map },
        radianceMap: { value: scans(map).sky },
      },
      vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
      }`,
      fragmentShader:
        climateGLSL +
        skyGLSL +
        groveSky +
        `
      varying vec3 ray;
      uniform sampler2D fields;
      uniform float time;
      uniform vec3 sun;
      void main(){
        vec3 d=normalize(ray);
        float ct=max(0.,dot(d,sun)), r=length(d-sun);

        vec3 sky=cloudLight(d);
        sky=mix(vec3(.85,.92,1.),sky,smoothstep(-.018,.155,d.y));
        sky+=vec3(1.,.61,.291)*(.06/(.045+r*r*5.)+.76*pow(ct,42.)+12.*(1.-smoothstep(.009,.016,r)));
        gl_FragColor=vec4(skyColor(sky,d,sun,time),1.);
      }`,
    }),
  )
  sky.renderOrder = 4
  sky.frustumCulled = false
  w.scene.add(sky)
}
export function foliage(
  w: World,
  cutout: T.Texture,
  kind: 'grass' | 'canopy' | 'fallen' | 'plume' | 'blade',
) {
  return new T.ShaderMaterial({
    uniforms: { ...w.light.uniforms, ...climate, time: w.time, cutout: { value: cutout } },
    defines: kind === 'blade' ? { GRASS: 1, BLADE: 1 } : { [kind.toUpperCase()]: 1 },
    vertexColors: true,
    side: T.DoubleSide,
    vertexShader:
      lightGLSL +
      climateGLSL +
      `
      varying vec3 p,tint;
      varying vec2 st;
      uniform float time;
      void main(){
        p=position;
        float breeze=(1.+.83*rainfall)*(sin(time*1.87+p.z*.93+p.x*.65)+.37*sin(3.7*time+p.z*2.3));
        #if defined(GRASS) || defined(PLUME)
          p.x+=uv.y*uv.y*breeze*.042;
          p.y-=uv.y*.008*breeze*breeze;
        #elif defined(CANOPY)
          p.x+=breeze*.062*uv.y;
          p.y+=.044*uv.y*sin(p.x*2.83+p.z+time*2.3);
        #endif
        st=uv;
        tint=color;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:
      lightGLSL +
      atmosphere +
      `
      varying vec3 p,tint;
      varying vec2 st;
      uniform sampler2D cutout;
      void main(){
        vec4 leaf=texture2D(cutout,st);
        #ifndef BLADE
          if(leaf.a<.38)discard;
        #endif
        vec3 normalUp=vec3(0.,1.,0.);
        float s=visibility(p,normalUp);
        vec3 l=irradiance(p,normalUp)*skylight;
        float rim=pow(max(0.,dot(normalize(p-cameraPosition),sun)),5.);
        #ifdef GRASS
          l=(l*.82+sunlight*s*(.35+.74*rim))*mix(.14,1.12,st.y);
        #elif defined(PLUME)
          l=(l+sunlight*(.48+rim*.89)*(.18+.82*s))*mix(.4,1.,st.y);
        #elif defined(CANOPY)
          l=l*.83+sunlight*(.048+s*.56+rim*(.135+s*.68));
          l*=mix(.73,1.12,st.y);
        #else
          l=l+sunlight*s*.39;
        #endif
        gl_FragColor=vec4(air(leaf.rgb*tint*l,p),1.);
      }`,
  })
}
