import { MathUtils, Vector3 } from 'three'
import type { World } from '@nyaughh/lantern'

export const phases = ['dawn', 'day', 'dusk', 'night'] as const
export const skies = ['sunny', 'cloudy', 'rain', 'fog'] as const
export type Weather = (typeof skies)[number]
export type Conditions = { phase: number; weather: Weather; cycle: boolean }

export function readConditions(query: URLSearchParams): Conditions {
  const phase = phases.findIndex((p) => p === query.get('time'))
  const weather = query.get('weather')
  return {
    phase: phase < 0 ? 1 : phase,
    weather: skies.find((s) => s === weather) ?? (weather === 'rainy' ? 'rain' : 'sunny'),
    cycle: query.get('time') === 'cycle' || query.get('cycle') === '1',
  }
}

// One shared clock for both maps. One phase is two minutes of unpaused play.
export function advance(c: Conditions, seconds: number) {
  if (c.cycle) c.phase = (c.phase + seconds / 120) % 4
}

const keys = [
  {
    direct: [0.81, 0.39, 0.26],
    ambient: [0.55, 0.48, 0.61],
    mist: [1.1, 0.56, 0.49],
    upper: [0.115, 0.18, 0.36],
    lamps: 0.26,
  },
  { direct: [1, 1, 1], ambient: [1, 1, 1], mist: [0.8, 0.92, 1], upper: [0.22, 0.42, 0.78], lamps: 0 },
  {
    direct: [0.89, 0.235, 0.072],
    ambient: [0.47, 0.266, 0.38],
    mist: [1.31, 0.35, 0.117],
    upper: [0.088, 0.042, 0.164],
    lamps: 0.64,
  },
  {
    direct: [0.052, 0.108, 0.251],
    ambient: [0.062, 0.127, 0.265],
    mist: [0.038, 0.075, 0.159],
    upper: [0.002, 0.005, 0.022],
    lamps: 1,
  },
]
const fronts = {
  sunny: [0, 0, 0, 1, 1],
  cloudy: [0.78, 0, 0.006, 0.19, 0.85],
  rain: [1, 1, 0.028, 0.005, 0.56],
  fog: [0.87, 0, 0.069, 0.15, 1.09],
}

// The director presents one world at a time. Reuse uniform objects so every
// material, including those in a planar reflection, sees the same sky.
export const climate = {
  skylight: { value: new Vector3(1, 1, 1) },
  horizonTint: { value: new Vector3() },
  zenithTint: { value: new Vector3() },
  cloudCover: { value: 0 },
  rainfall: { value: 0 },
  mistDensity: { value: 0 },
  night: { value: 0 },
  lamplight: { value: 0 },
  daylight: { value: 1 },
}

export function lighting(w: World) {
  const direct = w.light.uniforms.sunlight.value
  const clear = direct.clone(),
    optics = w.pipeline.optics.value
  const fill = new Vector3()
  let lastPhase = -1,
    lastWeather = ''
  return (state: Conditions) => {
    if (lastPhase !== state.phase || lastWeather !== state.weather) {
      lastPhase = state.phase
      lastWeather = state.weather
      const i = Math.floor(state.phase),
        t = MathUtils.smoothstep(state.phase - i, 0, 1)
      const a = keys[i],
        b = keys[(i + 1) % 4]
      const [cover, rain, fog, beam, exposure] = fronts[state.weather]
      const blend = (out: Vector3, x: number[], y: number[]) => out.fromArray(x).lerp(fill.fromArray(y), t)
      const u = climate
      u.night.value = i === 2 ? t : i === 3 ? 1 - t : 0
      u.daylight.value = i === 0 ? t : i === 1 ? 1 - t : 0
      u.cloudCover.value = cover
      u.rainfall.value = rain
      u.mistDensity.value = fog
      u.lamplight.value = Math.max(0.24 * rain, MathUtils.lerp(a.lamps, b.lamps, t))
      blend(direct, a.direct, b.direct).multiply(clear).multiplyScalar(beam)
      blend(u.skylight.value, a.ambient, b.ambient).multiplyScalar(exposure)
      blend(u.horizonTint.value, a.mist, b.mist).multiplyScalar(exposure)
      blend(u.zenithTint.value, a.upper, b.upper).multiplyScalar(exposure)
      w.pipeline.optics.value = optics * beam * (1 - u.night.value)
    }
  }
}

export const climateGLSL = `
uniform vec3 skylight,horizonTint,zenithTint;
uniform float cloudCover,rainfall,mistDensity,night,lamplight,daylight;
vec3 hazeColor(){
  return mix(horizonTint,vec3(.53,.64,.74)*skylight,cloudCover*.85);
}
vec3 haze(vec3 c,float dist){
  return mix(c,hazeColor(),1.-exp(-max(dist-1.,0.)*mistDensity));
}
float cellRandom(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
// Only the outdoor part of a sightline is fully exposed to the sea mist.
// Intersect the horizontal ray with the station footprint, in either direction.
vec3 coastalHaze(vec3 c,vec3 p){
  if(mistDensity==0.)return c;
  vec3 delta=p-cameraPosition;
  vec2 ray=delta.xz;
  ray=mix(ray,vec2(.00001),lessThan(abs(ray),vec2(.00001)));
  vec2 a=(vec2(-15.2,-12.)-cameraPosition.xz)/ray;
  vec2 b=(vec2(8.,18.)-cameraPosition.xz)/ray;
  vec2 enter=min(a,b),leave=max(a,b);
  float inside=max(0.,min(1.,min(leave.x,leave.y))-max(0.,max(enter.x,enter.y)));
  return haze(c,length(delta)*(1.-.935*inside));
}
// Analytic contact rings in world units. The thin outer rim fades with age.
float rainRing(vec2 p,float t) {
  vec2 tile=p*2.48;
  float seed=cellRandom(floor(tile));
  float age=fract(seed*17.+t*(1.21+seed));
  float r=length(fract(tile)-.5-.26*(vec2(seed,fract(27.*seed))-.5));
  return (1.-smoothstep(.009,.045,abs(r-.36*age)))*(1.-age)*smoothstep(.34,.61,seed);
}
`

export const skyGLSL = `
float cloudNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(cellRandom(i),cellRandom(i+vec2(1,0)),f.x),
    mix(cellRandom(i+vec2(0,1)),cellRandom(i+1.),f.x),f.y);
}
vec3 skyColor(vec3 raw,vec3 d,vec3 lightDir,float clock){
  if(daylight==1. && cloudCover==0.)return raw;
  float y=max(0.,d.y), sunDist=length(d-lightDir);
  float band=exp(-y*5.4);
  float textureLight=dot(raw,vec3(.2,.7,.1));
  vec3 gradient=mix(zenithTint,horizonTint,band);
  vec3 sky=gradient*(.69+.5*min(textureLight,1.5));
  sky+=horizonTint*exp(-sunDist*5.)*(1.-night)*1.57;
  sky=mix(sky,raw,daylight);
  if(night>0. && cloudCover<1.){
    // Stereographic coordinates keep the star field anchored while looking around.
    vec2 p=d.xz/(1.+y)*245.;
    float star=cellRandom(floor(p));
    float r=length(fract(p)-.5);
    sky+=night*night*vec3(.74,.84,1.)*smoothstep(.966,1.,star)*smoothstep(.07,.38,y)*(1.-smoothstep(.014,.17,r));
  }
  if(daylight<1.){
    float disc=1.-smoothstep(.016,.0178,sunDist);
    float maria=cloudNoise(d.xz*283.)*.34+cloudNoise(d.xy*161.)*.36;
    vec3 moon=vec3(.57,.74,1.)*(.22*exp(-sunDist*13.)+disc*(2.24-maria));
    sky+=(1.-daylight)*mix(vec3(6.,2.35,.64)*disc,moon,night);
  }
  if(cloudCover>0.){
    vec2 uv=d.xz/(.18+y)*2.3+clock*vec2(.024,.008);
    float layer=cloudNoise(uv)*.56+cloudNoise(uv*2.4+.005*clock)*.29+cloudNoise(uv*6.7)*.15;
    float veil=.23+.84*smoothstep(.13,.88,layer*.79+.21*min(textureLight,1.));
    vec3 storm=mix(skylight*vec3(.42,.52,.65)*veil,hazeColor(),exp(-y*(mistDensity>.05?2.:9.)));
    sky=mix(sky,storm,cloudCover);
  }
  return sky;
}
`
