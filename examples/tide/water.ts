import { climateGLSL } from '../climate.js'
import * as T from 'three'
import { type World, type Planar, lightGLSL, planarGLSL, seeded } from '@nyaughh/lantern'
import { airGLSL, type Finishes } from './material.js'
import { poolY } from './layout.js'
import { ocean } from './ocean.js'

const waves = `
  uniform sampler2D waves;
  vec3 ripples(vec2 p,float t){
    vec3 a=texture2D(waves,p*.125+vec2(.017,-.023)*t).xyz;
    vec3 b=texture2D(waves,p.yx*.072+vec2(.007,.012)*t).xyz;
    vec2 n=(a.xy+b.yx-1.);
    n+=vec2(.3,.41)*cos(p.x*3.1+p.y*2.2+3.*t)+vec2(.5,-.7)*sin(-p.x*4.2+p.y*7.1+4.1*t);
    return vec3(n,a.z);
  }
`

export function waterfront(w: World, mirror: Planar, f: Finishes, detail: T.Texture) {
  const common = { ...f.common, waves: { value: detail } }
  const dome = new T.Mesh(
    new T.SphereGeometry(470, 40, 20),
    new T.ShaderMaterial({
      uniforms: common,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir;
      void main(){
        dir=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+dir,1.);
        gl_Position.z=gl_Position.w;
      }`,
      fragmentShader:
        lightGLSL +
        airGLSL +
        `varying vec3 dir;
      void main(){
        vec3 v=normalize(dir);
        vec3 c=sky(v);
        float horizon=1.-smoothstep(0.,.11,abs(v.y));
        c=mix(c,vec3(.57,.68,.8)*skylight,horizon*.24);
        gl_FragColor=vec4(c,1.);
      }`,
    }),
  )
  dome.renderOrder = 20
  dome.frustumCulled = false
  w.scene.add(dome)
  mirror.exclude.add(ocean(w, f))

  const pulses = Array.from({ length: 6 }, () => new T.Vector4(0, 0, -100, 0))
  let next = 0
  function splash(x: number, z: number, force: number) {
    pulses[next].set(
      T.MathUtils.clamp(x, -4.08, 4.08),
      T.MathUtils.clamp(z, -8.28, 8.28),
      w.time.value,
      force,
    )
    next = (next + 1) % pulses.length
  }
  const water = new T.Mesh(
    new T.PlaneGeometry(8.3, 16.7).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: { ...common, pulses: { value: pulses } },
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec3 P;
      void main(){
        P=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
      fragmentShader:
        lightGLSL +
        airGLSL +
        planarGLSL +
        waves +
        `
      varying vec3 P;
      uniform vec4 pulses[6];
      void main(){
        vec3 v=normalize(cameraPosition-P);
        vec2 r=ripples(P.xz,seconds*.54).xy*.014+ripples(P.zx*1.81,seconds*.42).yx*.008;
        float foam=0.;
        for(int i=0;i<6;i++){
          vec4 hit=pulses[i];
          float t=seconds-hit.z;
          if(t<0.||t>2.4)continue;
          vec2 dp=P.xz-hit.xy;
          float l=length(dp);
          float phase=l-1.53*t;
          float amp=hit.w*exp(-phase*phase*14.-1.67*t);
          r+=dp/max(.01,l)*amp*.18*cos(phase*32.);
          foam+=max(0.,amp-.51)*.7;
        }
        vec3 norm=normalize(vec3(r.x,1.,r.y));
        float nv=max(0.,dot(norm,v));
        float fresnel=.074+.9*pow(1.-nv,3.6);
        vec3 ref=reflection(P,r*.56,vec3(.23,.37,.4)*skylight);
        float vis=visibility(P,vec3(0.,1.,0.));
        float deep=smoothstep(.15,2.15,min(4.15-abs(P.x),7.4-abs(P.z)));
        vec3 sea=mix(vec3(.023,.089,.086),vec3(.008,.052,.065),deep)*(.43+.81*vis);
        sea*=skylight+vec3(.02,.32,.34)*lamplight;
        vec3 c=mix(sea,ref,fresnel);
        float glint=pow(max(dot(reflect(-v,norm),sun),0.),480.);
        c+=vis*sunlight*glint*2.+vec3(foam);
        gl_FragColor=vec4(c,mix(mix(.43,.75,deep),.99,fresnel));
      }`,
    }),
  )
  water.position.y = poolY
  water.name = 'Tidal basin'
  water.renderOrder = 2
  w.scene.add(water)
  mirror.exclude.add(water)

  const random = seeded(174),
    dots = new T.BufferGeometry()
  const points = []
  for (let i = 0; i < 2700; i++) points.push(random() * 15 - 7.5, random() * 6 + 0.3, random() * 24 - 12)
  dots.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  const motes = new T.Points(
    dots,
    new T.ShaderMaterial({
      uniforms: common,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader:
        lightGLSL +
        climateGLSL +
        `
      uniform float seconds;
      varying float opacity;
      void main(){
        vec3 p=position+vec3(.35*sin(position.z+.22*seconds),.21*cos(seconds*.32+position.x),.17*sin(seconds*.4+position.y));
        vec4 v=viewMatrix*vec4(p,1.);
        opacity=(1.-cloudCover)*(1.-night)*.24*visibility(p,vec3(0.,1.,0.))*(.5+.5*sin(p.x+seconds))*(1.-smoothstep(5.,13.,-v.z));
        gl_PointSize=clamp(9./(-v.z),.7,3.);
        gl_Position=projectionMatrix*v;
      }`,
      fragmentShader: `varying float opacity;
      void main(){gl_FragColor=vec4(1.,.87,.68,opacity*(1.-smoothstep(.05,.5,length(gl_PointCoord-.5))));}`,
    }),
  )
  mirror.exclude.add(motes)
  w.scene.add(motes)
  const spray = new T.BufferGeometry()
  const drops = Array.from({ length: 6 * 38 }, (_, i) => [Math.floor(i / 38), random(), random()]).flat()
  spray.setAttribute('position', new T.Float32BufferAttribute(drops, 3))
  const splashPoints = new T.Points(
    spray,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { seconds: w.time, pulses: { value: pulses } },
      vertexShader: `uniform float seconds; uniform vec4 pulses[6];varying float fade;
    void main(){
      vec4 origin=pulses[int(position.x)];
      float t=seconds-origin.z;
      float a=position.y*6.283;
      float speed=(.85+1.77*position.z)*origin.w;
      float y=speed*t-4.905*t*t;
      fade=(y>0. && t>0. && t<1.)?.74:0.;
      vec2 p=origin.xy+vec2(cos(a),sin(a))*(.058+t*(.73+position.y));
      vec4 eye=viewMatrix*vec4(p.x,y-.043,p.y,1.);
      gl_Position=fade>0.?projectionMatrix*eye:vec4(2.,2.,2.,1.);
      gl_PointSize=clamp(5.4/(-eye.z),1.,4.);
    }`,
      fragmentShader: `varying float fade;void main(){float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(vec3(.62,.79,.83),fade*(1.-smoothstep(.21,.5,r)));}`,
    }),
  )
  splashPoints.frustumCulled = false
  splashPoints.renderOrder = 3
  mirror.exclude.add(splashPoints)
  w.scene.add(splashPoints)
  return splash
}
