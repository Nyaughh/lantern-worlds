import { climate, climateGLSL, skyGLSL } from '../climate.js'
import * as T from 'three'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { lightGLSL, planarGLSL, type World, type Planar } from '@nyaughh/lantern'
import { atlas, grid, type Finish } from './layout.js'

export async function loadFields() {
  const result = await fetch(new URL('./assets/lighting.bin', import.meta.url))
  if (!result.ok) throw Error('Could not fetch the light field')
  const bytes = await result.arrayBuffer()
  const n = grid.size.reduce((n, v) => n * v, 3)
  if (bytes.byteLength !== n * 4 + atlas.width * atlas.height * 3)
    throw Error('Lighting layout mismatch. Run npm run bake.')
  const rgb = new Uint8Array(bytes, n * 4)
  const rgba = new Uint8Array(atlas.width * atlas.height * 4)
  for (let i = 0; i < rgba.length / 4; i++)
    rgba.set([rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2], 255], 4 * i)
  const surface = new T.DataTexture(rgba, atlas.width, atlas.height)
  surface.magFilter = surface.minFilter = T.LinearFilter
  surface.needsUpdate = true
  return { data: new Float32Array(bytes, 0, n), surface }
}
export async function loadTextures() {
  const loader = new T.TextureLoader()
  const urls = import.meta.glob<string>('./assets/*.webp', {
    eager: true,
    query: '?url',
    import: 'default',
  })
  const maps: Record<string, T.Texture> = {}
  const sea = new HDRLoader().loadAsync(new URL('./assets/coast.hdr', import.meta.url).href)
  await Promise.all(
    Object.entries(urls).map(async ([url, path]) => {
      const tex = await loader.loadAsync(path)
      tex.wrapS = tex.wrapT = T.RepeatWrapping
      tex.anisotropy = 4
      const key = url.split('/').at(-1)!.split('.')[0]
      maps[key] = tex
    }),
  )
  maps.coast = await sea
  maps.coast.wrapS = T.RepeatWrapping
  return maps
}

export const airGLSL =
  climateGLSL +
  skyGLSL +
  `
  uniform sampler2D coast;
  uniform float seconds;
  vec2 sphereUV(vec3 r) {
    return vec2(.624+(atan(r.z,r.x)+.57638)*.15915494,.5+atan(r.y*1.721,length(r.xz))*.31830989);
  }
  vec3 sky(vec3 r) {
    vec3 C=texture2D(coast,sphereUV(r)).rgb;
    return skyColor(min(C*vec3(1.16,1.025,.93),vec3(40.)),r,sun,seconds);
  }
  vec3 air(vec3 col,vec3 p){
    vec3 D=p-cameraPosition;
    float dist=length(D);
    float s=pow(max(dot(normalize(D),sun),0.),7.);
    vec3 mist=vec3(.38,.494,.605)+vec3(.59,.43,.22)*s;
    float fog=1.-exp(-.00205*dist);
    mist=mix(mist,hazeColor(),max(cloudCover,1.-daylight));
    return coastalHaze(mix(col,mist,fog*min(1.,.17+dist*.014)),p);
  }
`

const vertexShader = `
  attribute vec2 aBake;
  varying vec3 P,N,base;
  varying vec2 lm;
  void main(){
    P=(modelMatrix*vec4(position,1.)).xyz;
    N=normalize(mat3(modelMatrix)*normal);
    base=color; lm=aBake;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`

const fragmentShader =
  lightGLSL +
  planarGLSL +
  airGLSL +
  `
  varying vec3 P,N,base;
  varying vec2 lm;
  uniform sampler2D bakedField,albedo,normalTex,arm,wear,crack;
  uniform float lamp;
  uniform vec3 direction;
  float lum(vec3 x){return dot(x,vec3(.23,.66,.11));}
  float sat(float x){return clamp(x,0.,1.);}
  float square(vec2 p,float grout){
    vec2 f=.5-abs(fract(p)-.5),df=max(fwidth(p),.00001);
    return min(smoothstep(grout-.43*df.x,grout+.43*df.x,f.x),smoothstep(grout-.43*df.y,grout+.43*df.y,f.y));
  }
  float shadow(vec3 p,vec3 n){
    vec3 uv=sunUV(p+n*.025);
    if(max(abs(uv.x-.5),abs(uv.y-.5))>.49)return 1.;
    float result=0.;
    for(int i=0;i<9;i++){
      vec2 xy=vec2(float(i%3)-1.,float(i/3)-1.);
      result+=shadowAt(uv+vec3(xy*shadowPixel*.91,0.));
    }
    return result/9.;
  }
  void main(){
    vec3 n=normalize(N),v=normalize(cameraPosition-P), an=abs(n);
    vec3 t=an.y>max(an.x,an.z)?vec3(1,0,0):an.x>an.z?vec3(0,0,1):vec3(1,0,0);
    vec3 b=an.y>max(an.x,an.z)?vec3(0,0,1):vec3(0,1,0);
    vec2 uv=vec2(dot(t,P),dot(b,P));
    vec2 q=uv;
    #ifdef WALL
      q*= .35;
    #elif defined(WOOD)
      q=vec2(uv.y,-uv.x)*.38;
    #elif defined(ROCK)
      q*=.136;
    #elif defined(GRASS)
      q*=.36;
    #else
      q*=.39;
    #endif
    #ifdef ROCK
      // Blend on all three axes so a rolled edge never changes UV plane abruptly.
      vec3 weights=an*an;weights*=weights;
      weights/=dot(weights,vec3(1.));
      vec3 r=P*.315;
      vec3 sampleBase=texture2D(albedo,r.zy).rgb*weights.x+texture2D(albedo,r.xz).rgb*weights.y+texture2D(albedo,r.xy).rgb*weights.z;
      vec3 m=texture2D(arm,r.zy).rgb*weights.x+texture2D(arm,r.xz).rgb*weights.y+texture2D(arm,r.xy).rgb*weights.z;
      vec3 bump=vec3(0.);
      vec2 bx=texture2D(normalTex,r.zy).xy*2.-1.;
      vec2 by=texture2D(normalTex,r.xz).xy*2.-1.;
      vec2 bz=texture2D(normalTex,r.xy).xy*2.-1.;
      vec3 detail=weights.x*vec3(0.,bx.yx)+weights.y*vec3(by.x,0.,by.y)+weights.z*vec3(bz,0.);
      uv=vec2(P.x+.59*P.z,P.y+.42*P.z-.18*P.x);
    #else
    vec3 sampleBase=texture2D(albedo,q).rgb;
    vec3 m=texture2D(arm,q).rgb;
    vec3 bump=texture2D(normalTex,q).rgb*2.-1.;
    #endif
    float a=lum(sampleBase);
    vec3 w=texture2D(wear,uv*.277+vec2(.217,.032)).rgb;
    float weather=w.r;
    float grit=texture2D(crack,uv*.143+vec2(w.g*.005)).r;
    vec3 color=base;
    float rough=clamp(m.g,.38,.97);
    float metallic=0.;
    float wet=0.;
    float strength=.52;
    float ao=m.r;
    #if defined(WALL) || defined(CONCRETE)
      color*=pow(max(.07,a),1.74)*1.82;
      float low=1.-smoothstep(0.,.64,P.y);
      float leaks=texture2D(wear,uv*vec2(.27,.043)).r;
      float stains=smoothstep(.43,.77,leaks*.63+weather*.21+low*.28);
      color*=mix(vec3(1.),vec3(.34,.282,.154),stains);
      color*=.78+.35*grit;
      #ifdef WALL
        float line=P.y+.012*(w.r-.5);
        float band=step(line,1.43);
        vec3 coat=vec3(.052,.176,.17);
        coat=mix(coat,vec3(.53,.47,.32),step(1.275,line)*step(line,1.337));
        coat=mix(coat,vec3(.033,.073,.067),step(line,.148));
        float peeled=smoothstep(.31,.47,weather*.85+low*.095+(a-.33)*.41);
        color=mix(color,coat*(.32+a*1.47)*(.69+grit*.51),band*(1.-peeled));
        color*=1.-.55*low;
        rough=mix(rough,.42+.32*weather,band);
        strength=.83;
      #else
        vec2 tie=fract(uv*vec2(1.1,1.45)+.22)-.5;
        float hole=1.-smoothstep(.017,.022,length(tie));
        color*=1.-.74*hole;
      #endif
    #elif defined(FLOOR)
      float grout=square(uv*.667,.0028);
      vec2 cell=floor(uv*.667);
      float seed=fract(52.982*fract(dot(cell,vec2(.06711056,.00583715))));
      float worn=smoothstep(.16,.36,grit);
      color*=mix(vec3(a),sampleBase,.35)*(.277+seed*.091)*(.43+.57*grout)*(.47+.53*worn);
      float flood=texture2D(wear,uv*.113).g*.48+w.g*.21+texture2D(crack,uv*.18).r*.31;
      wet=smoothstep(.32,.477,flood)*smoothstep(.76,.99,n.y);
      strength=mix(.76,.19,wet);
      rough=mix(.72,.166,wet);
      color*=1.-.39*wet;
      float edge=min(abs(abs(P.x)-4.15)+max(0.,abs(P.z)-8.35),abs(abs(P.z)-8.35)+max(0.,abs(P.x)-4.15));
      color=mix(color,vec3(.61,.34,.048)*(.5+a),step(.11,edge)*step(edge,.202)*(1.-smoothstep(.29,.48,weather)));
    #elif defined(TILE)
      vec2 grid=uv*5.;
      vec2 cell=floor(grid);
      float k=square(grid,.019);
      float hue=fract(52.982*fract(dot(cell,vec2(.06711056,.00583715))));
      color*=mix(.58,1.19,hue)*(.7+a*.74);
      color=mix(vec3(.18,.21,.19),color,k);
      float lane=abs(fract((P.x+1.025)/2.05)-.5);
      color*=1.-.71*step(lane,.041);
      // A pale tile course runs along the leading edge of every submerged step.
      float ledge=min(3.55-abs(P.x),6.8-abs(P.z));
      float line=abs(mod(ledge+.242,.4)-.2);
      float width=max(.002,fwidth(ledge));
      float lip=(1.-smoothstep(.028-width,.028+width,line))*step(-.12,ledge)*step(ledge,1.66);
      color=mix(color,vec3(.54,.59,.45)*(.75+.25*k),lip*max(n.y,0.));
      color*=mix(vec3(.55,.81,.86),vec3(1.),smoothstep(-1.25,-.24,P.y));
      rough=.45;
      strength=.12;
      float phase=seconds*.92;
      float lines=sin(P.x*12.+sin(P.z*11.+phase)+sin(P.x*4.-phase))+sin(P.z*9.+sin(phase*.66+P.x*7.));
      color*=.91+.76*pow(max(0.,1.-abs(lines)*.66),5.);
    #elif defined(WOOD)
      color*=pow(sampleBase,vec3(2.05))*1.45;
      rough=.57;
    #elif defined(ROCK)
      float salt=texture2D(albedo,uv*vec2(.15,.49)).g;
      float band=abs(fract(1.87*uv.y+.35*salt+.19*a+.075*weather)-.5);
      float vein=1.-smoothstep(.004,.043+fwidth(band),band);
      wet=1.-smoothstep(-3.15,-2.15,P.y+.56*(salt-.5)+.21*(a-.5));
      float wash=smoothstep(.38,.67,salt*.62+a*.25+.13*grit);
      color*=mix(pow(sampleBase,vec3(2.05)),vec3(a*a),.31)*(.74+.87*weather);
      color*=vec3(.91,.97,1.04)*(.74+.57*wash);
      color+=vec3(.056,.052,.048)*wash*vein;
      color*=1.-.28*wet;
      rough=mix(rough,.33+.3*m.g,wet);
      ao*=.74+.26*m.r;
    #elif defined(GRASS) || defined(GRAVEL)
      color*=pow(sampleBase,vec3(2.12))*(.66+.58*weather);
      #ifdef GRAVEL
        color=mix(color,vec3(lum(color)),.64)*1.8;
      #endif
      strength=1.05;
    #elif defined(METAL) || defined(BRASS)
      metallic=.83;
      color*=.56+a*1.13;
      rough=.32+.42*weather;
      strength=.15;
      #ifdef BRASS
        rough*=.66;
      #else
        color=mix(color,vec3(.115,.049,.017),smoothstep(.46,.73,weather));
      #endif
    #elif defined(PAINT)
      rough=.30+.37*a;
      color=mix(color*(.62+a*1.03),vec3(.096,.052,.028),smoothstep(.56,.78,weather)*.91);
      strength=.24;
    #else
      color*=.56+a;
      strength=.22;
    #endif
    #ifdef ROCK
      vec3 face=normalize(cross(dFdx(P),dFdy(P)));
      vec3 norm=normalize(mix(n,face,.23)+1.46*(detail-n*dot(detail,n)));
    #else
      vec3 norm=normalize(n+strength*(t*bump.x+b*bump.y));
    #endif
    float direct=shadow(P,n);
    #ifdef FLOOR
      float ring=length(P.xz-vec2(.62,-3.23));
      float abrasion=texture2D(crack,uv*.384).g;
      color*=mix(.42,1.12,smoothstep(.25,.64,abrasion+.035*ring));
    #endif
    float film=0.;
    #if defined(FLOOR) || defined(WOOD) || defined(ROCK)
      film=rainfall*max(step(8.13,P.x),step(12.08,-P.z))*max(0.,n.y);
      rough=mix(rough,.18,film*.94);
      color*=1.-.36*film;
      wet=max(wet,film);
    #endif
    float nl=max(0.,dot(norm,sun));
    float nv=max(.001,dot(norm,v));
    vec3 h=normalize(sun+v);
    float nh=max(0.,dot(norm,h));
    float r4=pow(rough,4.);
    #if defined(METAL) || defined(BRASS) || defined(PAINT) || defined(ROCK)
      // Integrate the normal spread over a pixel. Small curved fittings and
      // thin rails would otherwise give a pinprick reflection of the sun.
      vec3 dx=dFdx(norm), dy=dFdy(norm);
      float variance=max(dot(dx,dx),dot(dy,dy));
      r4=min(1.,r4+min(.10,.27*variance));
      rough=sqrt(sqrt(r4));
    #endif
    float d=r4/pow(nh*nh*(r4-1.)+1.,2.);
    float g=.125*(rough+1.)*(rough+1.);
    float vis=.25/((nv*(1.-g)+g)*(nl*(1.-g)+g));
    vec3 f0=mix(vec3(.037),color,metallic);
    vec3 F=f0+(1.-f0)*pow(sat(1.-dot(h,v)),5.);
    vec3 ibl=irradiance(P,n);
    if(lm.x>0.){vec3 enc=texture2D(bakedField,lm).rgb;ibl=mix(vec3(.016,.023,.035),enc*enc*2.5,indirect);}
    float openAir=smoothstep(7.7,9.2,P.x)+smoothstep(11.8,13.,-P.z)+smoothstep(15.,17.,-P.x);
    ibl=mix(ibl,vec3(.335,.46,.64)*(.62+.37*norm.y),sat(openAir)*indirect);
    ibl*=skylight;
    vec3 diffuse=color*(1.-metallic);
    vec3 c=(diffuse+F*d*vis)*sunlight*(nl*direct)+ibl*diffuse*ao;
    vec3 fresnel=f0+(1.-f0)*pow(1.-nv,5.);
    vec3 spec=ibl*(.77+.51*max(norm.y,0.));
    #if defined(FLOOR) || defined(WOOD)
      if(wet>.012){
        vec3 mirror=reflection(P,clamp(norm.xz,-.18,.18)*.078,spec);
        spec=mix(spec,mirror,wet);
      }
    #endif
    #if defined(METAL) || defined(BRASS)
      vec3 rv=reflect(-v,norm);
      spec+=skylight*(.23*max(rv.y+.12,0.)*vec3(.78,.93,1.)+.14*direct);
    #endif
    if(film>0. && distance(cameraPosition,P)<11.){
      spec+=film*skylight*.53;
      c+=film*skylight*.19*rainRing(P.xz,seconds)*(1.-smoothstep(4.,11.,distance(cameraPosition,P)));
    }
    // The nearest pair of suspended tubes along the hall. Integrate the
    // diffuse pool along the row and localize the reflected highlight.
    if(lamplight>0. && abs(P.x)<8.1 && abs(P.z)<12.1){
      vec3 delta=vec3((P.x<0.?-5.67:5.67),5.63,clamp(floor(P.z*.25)*4.+2.,-10.,10.))-P;
      vec3 l=normalize(delta);
      float spot=max(.0,dot(l,norm))+.15;
      float falloff=max(.0,l.y+.08)/(3.+dot(delta,delta));
      float specular=pow(max(0.,dot(normalize(l+v),norm)),42.);
      c+=lamplight*vec3(6.8,8.9,8.5)*falloff*(diffuse*spot+fresnel*specular*5.);
    }
    // Narrow fluorescent strips in the side rooms supplement the broad bake.
    if(P.z>12. || (P.x< -8. && P.z> -11.)){
      bool lab=P.z>12.;
      float x=P.x< -8.5?-12.:(P.x< -2.?-5.:(P.x<3.5?1.:6.));
      vec3 light=lab?vec3(x,3.10,15.):vec3(-11.83,3.87,clamp(round(P.z/4.5)*4.5,-9.,9.));
      vec3 l=light-P;
      float dist2=dot(l,l);
      vec3 L=normalize(l);
      float lambert=max(dot(L,norm),0.);
      float shine=pow(max(0.,dot(normalize(L+v),norm)),28.);
      float form=max(0.,.15+.85*L.y)/(1.5+dist2);
      c+=form*(lab?vec3(1.95,1.74,1.37):vec3(1.42,1.8,1.79))*(color*lambert+shine*fresnel*2.);
    }
    c+=spec*fresnel*(1.-rough*.7)*ao;
    if(lamp>.0){
      float cone=dot(direction,-v);
      float beam=smoothstep(.792,.967,cone)*(.29+.71*smoothstep(.963,.998,cone));
      vec3 delta=cameraPosition-P;
      c+=lamp*beam*max(0.,dot(norm,v))*(color+vec3(.048))*vec3(1.,.959,.855)*19./(1.+dot(delta,delta));
    }
    gl_FragColor=vec4(air(max(c,vec3(0.)),P),1.);
  }
`

export function finishes(w: World, mirror: Planar, assets: Record<string, T.Texture>, surface: T.Texture) {
  const common = {
    ...w.light.uniforms,
    ...climate,
    ...mirror.uniforms,
    seconds: w.time,
    coast: { value: assets.coast },
    bakedField: { value: surface },
    wear: { value: assets.wear_Diffuse },
    crack: { value: assets.crack_Diffuse },
    direction: { value: new T.Vector3() },
    lamp: { value: 0 },
  }
  const cache = new Map<string, T.ShaderMaterial>()
  function material(kind: Finish) {
    let mat = cache.get(kind)
    if (mat) return mat
    const g =
      kind === 'wall' || kind === 'wood' || kind === 'grass' || kind === 'rock'
        ? kind
        : kind === 'gravel'
          ? 'rock'
          : 'floor'
    mat = new T.ShaderMaterial({
      vertexColors: true,
      defines: { [kind.toUpperCase()]: 1 },
      uniforms: {
        ...common,
        albedo: { value: assets[g + '_Diffuse'] },
        normalTex: { value: assets[g + '_nor_gl'] },
        arm: { value: assets[g + '_arm'] },
      },
      vertexShader,
      fragmentShader,
    })
    cache.set(kind, mat)
    return mat
  }
  return { material, common }
}
export type Finishes = ReturnType<typeof finishes>
