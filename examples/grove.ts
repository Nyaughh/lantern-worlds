import * as T from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'

type Scans = Record<string, T.Texture>
// Hold scan references per map instance. Disposing a departing World frees
// its textures even when another map uses the same files.
const library = new WeakMap<T.Texture, Scans>()
export function scans(map: T.Texture) {
  return library.get(map)!
}
export async function loadGrove(map: T.Texture) {
  const paths = import.meta.glob<string>(
    ['./grove/*.webp', './tide/assets/wood_*.webp', './tide/assets/floor_*.webp'],
    { eager: true, query: '?url', import: 'default' },
  )
  const images = new T.TextureLoader()
  const textures: Scans = {}
  // Pre-rasterized by scripts/cedars.mjs. Drawing the ~400,000 individual
  // needle paths on every arrival blocked input for hundreds of milliseconds.
  const cedars = images.loadAsync(new URL('./grove/cedars.png', import.meta.url).href)
  const sky = new HDRLoader().loadAsync(new URL('./grove/sky.hdr', import.meta.url).href)
  await Promise.all(
    Object.entries(paths).map(async ([file, url]) => {
      const t = await images.loadAsync(url)
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.anisotropy = 4
      const key = file.split('/').at(-1)!.split('.')[0].replace('Diffuse', 'diff')
      textures[key] = t
    }),
  )
  textures.sky = await sky
  textures.sky.wrapS = T.RepeatWrapping
  textures.cedars = await cedars
  textures.cedars.anisotropy = 2
  library.set(map, textures)
}

// Orient the sunset around the same direction as the shadow caster.
export const groveSky = `
  uniform sampler2D radianceMap;
  vec3 cloudLight(vec3 r){
    vec2 uv=vec2(.7792+atan(r.z,r.x)*.15915494,
      .5+atan(max(.0,r.y)*.375,length(r.xz))*.31831);
    vec3 raw=textureLod(radianceMap,uv,0.).rgb;
    return min(raw*vec3(.41,.35,.305),vec3(26.,19.,10.));
  }
`

export const groveLight = `
  varying vec2 vUv;
  varying vec3 p,n,tint;
  uniform sampler2D noiseMap,stoneColor,stoneNormal,properties;
  uniform float torchPower,time;
  float groveLuma(vec3 c){return dot(c,vec3(.23,.67,.1));}
  float saturate1(float v){return clamp(v,0.,1.);}
  float softShadow(vec3 P,vec3 N){
    vec3 f=sunUV(P+N*.027);
    if(max(abs(f.x-.5),abs(f.y-.5))>.498)return 1.;
    vec3 a=vec3(shadowPixel,0.,0.);
    return .20*(shadowAt(f+a*.49)+shadowAt(f+a.yxy*1.22)+shadowAt(f-a.yxy*1.27)+shadowAt(f+vec3(-1.21,.48,0.)*shadowPixel)+shadowAt(f+vec3(1.34,.54,0.)*shadowPixel));
  }
  void main(){
    #ifdef LIT
      vec2 st=vUv-.5;
      float candle=sin(time*4.6+p.z*2.8)+.38*sin(11.5*time+p.x);
      st.x+=candle*.018;
      st.y+=.069+.021*sin(6.2*time+p.x);
      vec2 fibre=texture2D(noiseMap,vUv*vec2(.45,.84)).gb;
      float center=exp(-dot(st,st*vec2(6.,9.)));
      float paper=(.79+dot(fibre,vec2(.1,.27)))*(.95+.05*sin(vUv.y*178.));
      vec3 heat=tint*vec3(.61,.53,.39)*(.56+center)+vec3(1.93,1.42,.59)*center*center;
      if(p.z< -21.){
        float shade=.77+.21*sin(vUv.x*4.31+p.x*.59+fibre.x*.25)+.029*candle;
        heat=tint*vec3(.98,1.14,1.17)*(.51+.63*center)*shade;
      }
      gl_FragColor=vec4(air(heat*paper*(1.+.032*candle),p),1.);
    #else
      vec3 N=normalize(n), V=normalize(cameraPosition-p);
      vec3 axis=abs(N);
      vec3 T=axis.x>max(axis.z,axis.y)?vec3(0,0,1):vec3(1,0,0);
      vec3 B=axis.y>max(axis.z,axis.x)?vec3(0,0,1):vec3(0,1,0);
      vec2 q=vec2(dot(T,p),dot(B,p));
      vec4 m=texture2D(noiseMap,q*.24);
      vec4 f=texture2D(noiseMap,q*1.38+m.r*.039);
      float variation=m.r*.34+m.g*.41+f.g*.16+f.b*.09;
      float wet=0.;
      vec2 uv=q;
      #if defined(BARK)
        uv=vUv*vec2(.66,.59);
      #elif defined(ROCK)
        uv*=.44;
      #elif defined(SOIL)
        uv=p.xz*.33;
      #elif defined(TIMBER)
        uv=q.yx*vec2(.29,.64);
      #else
        uv*=.34;
      #endif
      vec3 raw=texture2D(stoneColor,uv).rgb;
      vec3 arm=texture2D(properties,uv).rgb;
      vec2 bump=texture2D(stoneNormal,uv).xy*2.-1.;
      float grey=groveLuma(raw);
      vec3 base=tint;
      float rough=clamp(arm.g,.41,.95),strength=.74;
      float ao=arm.r;
      #ifdef BARK
        vec3 dX=dFdx(p),dY=dFdy(p);
        vec2 du=dFdx(uv),dv=dFdy(uv);
        vec3 rx=cross(dY,N),ry=cross(N,dX);
        T=rx*du.x+ry*dv.x;B=rx*du.y+ry*dv.y;
        float inv=inversesqrt(max(.0000000001,max(dot(T,T),dot(B,B))));
        T*=inv;B*=inv;
        base=mix(vec3(grey),raw,.88)*max(.12,grey)*(.65+variation*.52)*clamp(tint*7.4+.41,vec3(.51),vec3(1.49));
        strength=1.26;
      #elif defined(SOIL)
        float moss=smoothstep(.27,.71,variation*.87+m.b*.13+.05);
        base=pow(raw,vec3(2.15))*mix(vec3(.57,.49,.45),vec3(.47,.83,.28),moss);
        base*=mix(.32,1.12,smoothstep(1.63,2.32,abs(p.x)));
        base*=mix(vec3(1.),tint,.82);
        strength=1.15;
      #elif defined(ROCK)
        vec3 weight=axis*axis;weight*=weight;weight/=dot(weight,vec3(1.));
        vec3 v=p*.46;
        vec3 lichen=texture2D(stoneColor,v.zy).rgb*weight.x+texture2D(stoneColor,v.xz).rgb*weight.y+texture2D(stoneColor,v.xy).rgb*weight.z;
        float moss=smoothstep(.45,.71,variation+N.y*.1);
        base=mix(tint*3.25+.11,vec3(.72,.83,.47),moss)*pow(mix(vec3(groveLuma(lichen)),lichen,.54),vec3(2.14));
        float dressed=1.-smoothstep(.45,.84,abs(abs(p.x)-2.32));
        base=mix(base,tint*.81*clamp(.53+.82*groveLuma(lichen),.57,1.18),dressed*.81);
        wet=smoothstep(.35,.64,f.r*.23+m.r*.77)*.6;
        rough=mix(rough,.43,wet);
        strength=1.13;
      #elif defined(PATH)
        float up=smoothstep(.42,.95,N.y);
        float pits=texture2D(stoneColor,uv*3.57).g;
        float ridge=abs(abs(p.x)-1.83);
        float dirt=1.-smoothstep(.06,.61,ridge+.16*(m.r-.5));
        wet=up*smoothstep(.34,.60,m.r*.59+m.g*.24+f.g*.17+.06*(grey-.5));
        base=base*pow(.11+grey,1.52)*1.49*(.64+pits*.86)*mix(.41,1.,up);
        base*=mix(vec3(1.),vec3(.46,.54,.33),dirt);
        base*=1.19;
        rough=mix(.71,.268,wet);
        strength=.58-.29*wet;
      #elif defined(TIMBER)
        float grain=texture2D(stoneColor,uv*vec2(1.88,.56)).r;
        float scuff=smoothstep(.59,.74,m.r*.58+f.g*.32+grain*.23-.18*grey);
        base*=.93+.18*grain;
        float flake=smoothstep(.64,.77,variation+.33*(grain-.53)+.34*(.46-grey));
        base=mix(base,vec3(.137,.087,.039),min(.82,flake*.64+.42*scuff))*(.47+grey*.82+.33*grain);
        strength=.3;
        rough=.49+flake*.31;
      #elif defined(BRONZE)
        base*=.66+.54*grey;
        rough=.32+.18*m.r;
        strength=.22;
      #endif
      base*=max(.26,1.+(variation-.5)*.86+(m.b-.5)*.33+(f.a-.5)*.11);
      #if defined(PATH) || defined(ROCK) || defined(SOIL)
        float film=rainfall*smoothstep(.25,.95,N.y);
        wet=mix(wet,1.,film*.89);
        rough=mix(rough,.19,film);
        strength*=1.-.55*film;
      #endif
      base*=1.-wet*.42;
      vec3 offset=T*bump.x+B*bump.y;
      vec3 G=normalize(N+strength*(offset-N*dot(offset,N)));
      vec3 H=normalize(V+sun);
      float nh=max(0.,dot(G,H)),nv=max(.001,dot(G,V)),nl=max(0.,dot(G,sun));
      vec3 dx=dFdx(G),dy=dFdy(G);
      float a2=pow(rough,4.)+min(.08,.147*max(dot(dx,dx),dot(dy,dy)));
      float den=nh*nh*(a2-1.)+1.;
      float spec=a2/(den*den+.00001);
      float shadow=nl>0. || wet>0. ? softShadow(p,N) : 0.;
      vec3 bounce=irradiance(p,G)*skylight;
      vec3 gloss=vec3(.033);
      #ifdef BRONZE
        gloss+=base*.49;
      #endif
      vec3 fres=gloss+(1.-gloss)*pow(1.-max(dot(H,V),0.),5.);
      vec3 radiance=base*bounce*ao+sunlight*nl*shadow*(base+fres*spec/(4.*max(nv,nl)+.07));
      #if defined(PATH) || defined(ROCK)
        if(wet>0.){
          vec3 direction=reflect(-V,G);
          vec3 reflection=bounce*.7;
          if(direction.y>0.){
            float skyVis=smoothstep(.0,.52,direction.y)*(.085+.73*shadow);
            vec3 reflectedSky=mix(min(cloudLight(direction),vec3(4.))*skylight,hazeColor(),cloudCover);
            reflection=mix(reflection,reflectedSky,skyVis);
          }
          float grazing=pow(1.-min(nv,1.),4.);
          radiance+=wet*reflection*(.045+.61*grazing);
        }
      #endif
      #if defined(PATH) || defined(SOIL) || defined(ROCK) || defined(TIMBER)
        float z=p.z>10.25?13.:(p.z>3.75?7.5:clamp(6.*round(p.z/6.),-18.,0.));
        vec3 delta=p-vec3(2.32*sign(p.x),1.38+clamp((9.-z)/4.9,0.,1.),z);
        float proximity=1.-smoothstep(.08,2.65+lamplight*1.48,length(delta));
        #ifdef PATH
          if(rainfall>0. && p.z> -20.18 && length(p-cameraPosition)<12.)
            radiance+=rainRing(p.xz,time)*.21*skylight*(1.-smoothstep(5.,12.,length(p-cameraPosition)));
          if(lamplight+rainfall>0.){
            vec3 glint=normalize(V-normalize(delta));
            radiance+=vec3(1.,.39,.092)*wet*proximity*pow(max(0.,dot(G,glint)),62.)*(lamplight+rainfall);
          }
        #endif
        radiance+=(base+.022)*vec3(3.3,1.37,.31)*proximity*proximity*(.04+.96*max(0.,dot(G,normalize(-delta))));
        radiance*=.41+.59*smoothstep(.25,.75,length(delta.xz)+.37*max(0.,delta.y+1.29));
      #endif
      #if defined(TIMBER) || defined(BRONZE) || defined(ROCK)
        // Broad screen light inside the prayer hall spills over the jambs,
        // columns and porch. A narrower highlight catches the bell and rails.
        vec3 window=vec3(2.85*sign(p.x),3.28,-23.)-p;
        float facing=.14+.86*saturate1(dot(G,normalize(window)));
        float pool=1.-smoothstep(.75,4.1,length(window));
        radiance+=(.019+base)*pool*pool*vec3(2.13,.98,.3)*facing;
        #if defined(BRONZE)
          vec3 reflected=reflect(-V,G);
          float sheen=smoothstep(.07,.82,reflected.y*.38+reflected.x*.46+.33)*(.52+.48*m.b);
          radiance+=gloss*skylight*(sheen*(.36+f.g*.31)+.063)*vec3(1.,.94,.80);
        #else
          radiance+=.016*bounce*pow(max(0.,1.-nv),3.)*ao;
        #endif
      #endif
      if(torchPower>0.){
        float hot=smoothstep(.84,.99,(mat3(viewMatrix)*V).z);
        radiance+=hot*hot*max(0.,dot(G,V))*(base+.039)*vec3(1.,.917,.758)*20./(1.+dot(p-cameraPosition,p-cameraPosition));
      }
      gl_FragColor=vec4(air(radiance,p),1.);
    #endif
  }`
