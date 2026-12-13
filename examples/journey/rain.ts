import * as T from 'three'
import { seeded, type World } from '@nyaughh/lantern'
import { climate, climateGLSL } from '../climate.js'

// World-space streaks wrap outside the visible radius. A second, wider
// distribution remains visible from the far side of the glazed tidal hall.
export function precipitation(w: World, coast: boolean) {
  const count = 9200,
    random = seeded(462)
  const drops = new Float32Array(count * 4)
  for (let i = 0; i < drops.length; i++) drops[i] = random()
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3))
  geo.setIndex([0, 1, 2, 1, 3, 2])
  geo.setAttribute('drop', new T.InstancedBufferAttribute(drops, 4))
  const mat = new T.ShaderMaterial({
    uniforms: { ...climate, seconds: w.time },
    defines: coast ? { STATION: 1 } : {},
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
    attribute vec4 drop;
    uniform float seconds;
    varying vec2 st;
    varying float alpha;
    void main(){
      float span=drop.w<.46?16.:44.;
      float speed=7.+drop.w*4.;
      vec3 velocity=vec3(1.46+.29*sin(seconds*1.43),-speed,-.83);
      vec3 cell=vec3(span,12.,span);
      vec3 origin=cameraPosition-cell*.5;
      vec3 p=origin+mod(drop.xyz*cell+vec3(1.46,-speed,-.83)*seconds-origin,cell);
      p.x+=.2*sin(seconds*1.43);
      vec3 offset=p-cameraPosition;
      float d=length(offset);
      float gain=smoothstep(.45,1.9,d)*(1.-smoothstep(span*.26,span*.5,d));
      #ifdef STATION
        if(p.x<8.14 && p.x> -15.26 && p.z> -12.28 && p.z<18.2 && p.y<7.78)gain=0.;
      #else
        if(abs(p.x)<7.6 && p.z< -20.18 && p.y<7.7)gain=0.;
      #endif
      if(gain<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
      vec3 across=normalize(cross(velocity,offset));
      p+=across*position.x*(.004+.00105*d)+velocity*position.y*(.009+.008*drop.x);
      alpha=gain*(.30+.43*drop.y);
      st=position.xy;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader:
      climateGLSL +
      `
    varying vec2 st;
    varying float alpha;
    void main(){
      float a=alpha*(1.-abs(st.x))*(1.-st.y*st.y);
      gl_FragColor=vec4(vec3(.71,.84,1.)*sqrt(skylight),a);
    }`,
  })
  const rain = new T.Mesh(geo, mat)
  rain.name = 'Rain'
  rain.frustumCulled = false
  rain.visible = false
  rain.renderOrder = 5
  w.scene.add(rain)
  return rain
}

export function shelter(coast: boolean, x: number, z: number) {
  const smooth = T.MathUtils.smoothstep
  return coast
    ? (1 - smooth(x, 6, 9)) * smooth(z, -13, -10)
    : (1 - smooth(Math.abs(x), 5, 8)) * (1 - smooth(z, -22, -19))
}

// Soft stereo hiss with short, scattered impacts. Only allocate audio on
// a rainy play gesture. Shelter rolls off the high frequencies first.
export class RainSound {
  private layer?: ReturnType<typeof makeLayer>
  private idle?: number
  private level = -1
  private cover = -1
  start() {
    clearTimeout(this.idle)
    if (typeof AudioContext === 'undefined') return
    try {
      const layer = (this.layer ??= makeLayer())
      void layer.ctx.resume().catch(() => {})
    } catch {
      /* Audio is optional. */
    }
  }
  mix(volume: number, covered: number) {
    if (!this.layer || (this.level === volume && Math.abs(this.cover - covered) < 0.025)) return
    this.cover = covered
    this.level = volume
    const { ctx, gain, filter } = this.layer
    gain.gain.setTargetAtTime(volume * 0.082 * (1 - 0.47 * covered), ctx.currentTime, volume ? 0.15 : 0.025)
    filter.frequency.setTargetAtTime(5700 - 4450 * covered, ctx.currentTime, 0.18)
  }
  stop() {
    this.mix(0, 0)
    clearTimeout(this.idle)
    if (this.layer) this.idle = window.setTimeout(() => void this.layer?.ctx.suspend(), 180)
  }
  dispose() {
    clearTimeout(this.idle)
    void this.layer?.ctx.close()
    this.layer = undefined
  }
}

function makeLayer() {
  const ctx = new AudioContext(),
    filter = ctx.createBiquadFilter(),
    gain = ctx.createGain()
  const source = ctx.createBufferSource(),
    rand = seeded(71)
  const buffer = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 5.71), ctx.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    let wet = 0
    for (let i = 0; i < data.length; i++) {
      wet = wet * 0.75 + (rand() - 0.5) * 0.34
      data[i] = wet + 0.23 * (rand() - 0.5)
    }
    for (let j = 0; j < 760; j++) {
      const start = Math.floor(rand() * (data.length - 740))
      const strength = rand() ** 3 * 0.66
      for (let i = 0; i < 740; i++) data[start + i] += strength * (rand() - 0.5) * Math.exp(-i / 132)
    }
  }
  source.buffer = buffer
  source.loop = true
  gain.gain.value = 0
  filter.type = 'lowpass'
  source.connect(filter).connect(gain).connect(ctx.destination)
  source.start()
  return { ctx, gain, filter }
}
