import { climate, climateGLSL } from '../climate.js'
import * as T from 'three'
import { lightGLSL, type World } from '@nyaughh/lantern'

// A single skinning pass per hand. Rest-space coordinates keep the patterns
// travelling with each joint. Wrapping and fingertips share the same bones.
export function handMaterial(w: World, joints: T.Matrix4[]) {
  return new T.ShaderMaterial({
    uniforms: {
      ...w.light.uniforms,
      ...climate,
      joints: { value: joints },
      torchPower: { value: 0 },
      holding: { value: 0 },
      grip: { value: 0 },
      reach: { value: 0 },
      extend: { value: 0 },
      side: { value: 1 },
      press: { value: 0 },
      plane: { value: new T.Vector4() },
      coin: { value: new T.Vector2() },
      swing: { value: 0 },
    },
    vertexColors: true,
    vertexShader: `
    uniform mat4 joints[16];
    uniform float press,reach,extend,swing,side;
    uniform vec4 plane;
    attribute vec3 weight,surface;
    varying vec3 worldPoint,worldNormal,rest,ink,detail;
    void main(){
      mat4 joint=joints[int(weight.x)]*(1.-weight.z)+joints[int(weight.y)]*weight.z;
      vec3 p=(joint*vec4(position,1.)).xyz;
      vec3 n=mat3(joint)*normal;
      // Bend at the wrist instead of letting the whole sleeve inherit
      // the grip angle. Keep the forearm running back toward the elbow.
      float forearm=smoothstep(.004,.085,-position.y);
      float angle=.79*forearm*reach;
      mat2 r=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
      p.yz=r*p.yz;
      n.yz=r*n.yz;
      float fall=smoothstep(.0,.24,-position.y);
      p.x-=(.039*reach+.052*press+.061*extend)*fall;
      p.z+=.055*extend*fall;
      // The wrists move faster than the elbows. Keep the latter out to
      // the sides during each clap even as the fingers swing inward.
      p.x+=.072*swing*fall;
      worldPoint=(modelMatrix*vec4(p,1.)).xyz;
      worldNormal=mat3(modelMatrix)*n;
      if(press>.0){
        // Both palms compress against the same plane. A rounded 1.5 mm
        // shoulder keeps finger pads soft at the boundary of the contact.
        vec3 axis=plane.xyz*side;
        float d=dot(worldPoint,axis)-plane.w*side;
        float knee=max(.0,1.-abs(d)/.0015);
        float compression=max(0.,-d)+knee*knee*.000375;
        worldPoint+=axis*(compression+.00002)*press;
        worldNormal=mix(worldNormal,-axis,press*.72*(1.-smoothstep(-.0015,.0015,d)));
      }
      rest=position*1000.;
      ink=color;
      detail=surface;
      gl_Position=projectionMatrix*viewMatrix*vec4(worldPoint,1.);
    }`,
    fragmentShader:
      lightGLSL +
      climateGLSL +
      `
    uniform float holding,press,grip,torchPower,side;
    uniform vec2 coin;
    uniform vec4 plane;
    varying vec3 worldPoint,worldNormal,rest,ink,detail;
    float hash(vec3 a){
      a=fract(a*.1031);a+=dot(a,a.zyx+31.32);return fract((a.x+a.z)*a.y);
    }
    float grain(vec3 p){
      vec3 i=floor(p), f=fract(p);
      f=f*f*(3.-2.*f);
      vec2 v=mix(vec2(hash(i),hash(i+vec3(0,0,1))),
                 vec2(hash(i+vec3(1,0,0)),hash(i+vec3(1,0,1))), f.x);
      vec2 u=mix(vec2(hash(i+vec3(0,1,0)),hash(i+vec3(0,1,1))),
                 vec2(hash(i+vec3(1,1,0)),hash(i+vec3(1,1,1))), f.x);
      return mix(mix(v.x,u.x,f.y),mix(v.y,u.y,f.y),f.z);
    }
    float line(float x,float r) {
      float aa=max(.1,fwidth(x)*.64);
      return 1.-smoothstep(r-aa,r+aa,abs(x));
    }
    float stitch(float d,float along){
      float thread=line(d,.42);
      float gap=abs(fract(along/4.2)-.5);
      return thread*(1.-smoothstep(.26,.36,gap));
    }
    void main(){
      vec3 p=rest, n=normalize(worldNormal), v=normalize(cameraPosition-worldPoint);
      vec3 key=normalize(vec3(-.68,.64,.46)), h=normalize(key+v);
      float nv=clamp(dot(n,v),.0,1.);
      float edge=pow(1.-nv,3.);
      float strength=max(.0,dot(n,key));
      float rim=max(.0,dot(n,normalize(vec3(.83,.47,-.31))));
      float kind=detail.x;
      float x=p.x, y=p.y, z=p.z;
      float macro=grain(p*.075);
      float grit=grain(p*1.8);
      float spot=grain(p*.31)-.5;
      float speck=(grit-.5)*(1.-smoothstep(.36,1.7,length(fwidth(p))));
      vec3 base=ink;
      float ao=1., gloss=.042, shine=29.;
      if(kind<1.5){
        // Warm fingertips, folds at each joint, nail plates and side light.
        float crease=1.-smoothstep(.25,1.25,abs(detail.y-.8-spot*.6));
        float fold=1.-smoothstep(.12,.8,abs(detail.y-3.+spot*.7));
        base*=vec3(1.,.85+.16*macro,.79+.22*macro);
        base*=1.+.135*speck+.09*spot;
        base*=1.-.22*crease-.095*fold;
        base+=vec3(.043,.008,.003)*pow(1.-strength,3.);
        if(kind>.5){gloss=.115;shine=52.;base*=.9;}
      }else if(kind<2.5){
        // Oiled hide, scuffed at the knuckles. Saddle stitching follows the
        // diagonal edge of the doubled palm, with recessed punched holes.
        float palm=y+.32*z+2.*sin(.063*z)-20.;
        float seam=min(abs(palm),abs(y+z*.14-69.));
        float palmSide=smoothstep(4.,15.,x);
        float layerWeight=(1.-smoothstep(-1.,0.,palm))*palmSide;
        base*=.88+.23*macro+.19*spot+.32*speck+.31*layerWeight;
        base+=vec3(.024,.016,.009)*smoothstep(.15,.49,spot)*(.3+macro);
        float hand=1.-smoothstep(74.,86.,y);
        float recessed=line(seam,1.02)*palmSide;
        base*=1.-.74*recessed;
        float thread=stitch(seam-2.1,z-.35*y)*palmSide;
        float back=stitch(y-.27*z-54.,z)*(1.-smoothstep(-15.,-6.,x));
        base=mix(base,vec3(.47,.31,.16),.83*max(thread,back)*hand);
        base*=1.-.21*line(length(vec2(.82*(y-41.),z-44.))-28.,.66)*hand;
        gloss=.073;shine=24.;
      }else if(kind<5.5){
        // The cuffs use undyed linen. Indigo sleeves have a repeating
        // seigaiha weave in the space between the rolled bands.
        float around=atan(z-.16*max(0.,-y-35.),x+.22*max(0.,-y-46.));
        float weave=sin(4.33*(y+.27*x))*sin(3.4*(x+z));
        base*=.89+.21*macro+.12*spot+.32*speck+.095*weave;
        if(kind>3.5 && kind<4.5){
          vec2 q=vec2(around*4.45634,y/10.4);
          float mask=0.;
          for(int k=1;k>=0;k--){
             float row=floor(q.y)-float(k);
             vec2 f=vec2(fract(q.x+row*.5)-.5,(q.y-row)*.63);
             float r=length(f);
             float ring=1.-smoothstep(.055,.16,abs(fract(r*7.)-.5));
             mask=mix(mask,ring,1.-smoothstep(.59,.62,r));
          }
          float gate=smoothstep(-141.,-132.,y)*(1.-smoothstep(-95.,-83.,y));
          base+=vec3(.041,.047,.038)*mask*(.27+.73*gate);
          float trim=line(detail.y-5.3,1.42)+line(detail.y-13.8,.67);
          float silk=.67+.33*macro+.17*speck+.09*sin(around*230.);
          base=mix(base,vec3(.49,.29,.105)*silk,clamp(trim,0.,1.));
        }
        if(kind<3.5){
          base*=.80+.085*sin(11.*around+4.*y);
          base*=.33+.67*smoothstep(-78.,-47.,y);
        }
        gloss=.019;shine=12.;
      }else if(kind<6.5){
        if(side<0.)base=vec3(.076,.109,.129)*(.68+base.r);
        base*=.77+.26*macro+.18*speck+.11*cos(y*4.+x);
        gloss=.078;
      }else if(kind<7.5){
        gloss=.56;shine=33.;
        base+=vec3(.18,.09,.024)*pow(max(.0,n.y),2.);
      }
      // Soft contact shade at the coin, under the rope and between palms.
      float shadow=length(p.yz-coin);
      ao*=1.-holding*.67*(1.-smoothstep(11.,20.,shadow))*smoothstep(.0,14.,x);
      float contact=abs(dot(worldPoint,plane.xyz)-plane.w);
      ao*=1.-.57*press*(1.-smoothstep(.0001,.013,contact));
      ao*=1.-.43*grip*smoothstep(2.,22.,x);
      vec3 ambient=irradiance(worldPoint,n)*.79+vec3(.19,.19,.20)*(.84+.3*n.y);
      vec3 light=ambient+vec3(1.11,.87,.65)*strength+vec3(.53,.31,.19)*rim;
      float sheen=gloss*pow(max(0.,dot(n,h)+.012*speck),shine);
      vec3 c=(base*light+sheen*vec3(1.,.81,.55)+(.018+.085*rim)*edge*vec3(1.,.74,.5))*ao;
      c+=torchPower*base*.69*nv;
      c*=mix(skylight,vec3(1.,.66,.4),lamplight*.53);
      gl_FragColor=vec4(c,1.);
    }`,
  })
}
