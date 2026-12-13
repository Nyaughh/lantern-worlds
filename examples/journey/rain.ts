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
