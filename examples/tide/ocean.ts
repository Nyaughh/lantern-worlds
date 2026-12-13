import * as T from 'three'
import { seeded, type World } from '@nyaughh/lantern'
import { airGLSL, type Finishes } from './material.js'

// Four joined strips around the concrete foundation. Concentrate vertices near
// the promenade, where parallax and the contact line are most noticeable.
function oceanSurface() {
  const geometry = new T.BufferGeometry()
  const rings = 60,
    segments = 76
  const vertices: number[] = [],
    indices: number[] = []
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]
  for (let row = 0; row <= rings; row++) {
    const d = 6.1 * Math.expm1((row * 4.21) / rings)
    for (let side = 0; side < 4; side++) {
      const a = corners[side],
        b = corners[(side + 1) % 4]
      for (let i = 0; i < segments; i++) {
        const x = a[0] + ((b[0] - a[0]) * i) / segments
        const z = a[1] + ((b[1] - a[1]) * i) / segments
        vertices.push(2.87 + x * (17.13 + d), -3, -1 + z * (18.23 + d))
        if (row === 0) continue
        const n = 4 * segments
        const u = row * n + side * segments + i,
          v = row * n + ((side * segments + i + 1) % n)
        indices.push(u - n, v - n, u, u, v - n, v)
      }
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  return geometry
}

// Periodic, directional Fourier modes. Store two slopes and a height in RGB.
// Integer spatial frequencies keep the borders seamless at every mip level.
// The alpha channel carries a cellular foam mask for the wash between rocks.
function windTexture() {
  const size = 256,
    random = seeded(903)
  const pixels = new Uint8Array(size * size * 4)
  const values = new Float32Array(pixels.length)
  const sine = Float32Array.from({ length: size }, (_, i) => Math.sin((2 * Math.PI * i) / size))
  let power = 0,
    heightPower = 0
  for (let i = 0; i < 72; i++) {
    const theta = (random() + random() - 1) * 1.42
    const k = 3 + 30 * (i / 72) ** 1.72
    const x = Math.round(k * Math.sin(theta)),
      z = Math.round(k * Math.cos(theta))
    const phase = Math.floor(size * random())
    const slope = 1 / (1 + k * 0.062),
      amplitude = slope / k
    power += slope * slope * 0.5
    heightPower += amplitude * amplitude * 0.5
    for (let v = 0, off = 0; v < size; v++)
      for (let u = 0; u < size; u++, off += 4) {
        const j = x * u + z * v + phase
        const d = amplitude * sine[(j + 64) & 255]
        values[off] += x * d
        values[off + 1] += z * d
        values[off + 2] += amplitude * sine[j & 255]
      }
  }
  const encode = (x: number) => Math.max(0, Math.min(255, 128 + 42 * x))
  const jitter = Float32Array.from({ length: 32 * 32 * 2 }, () => 0.09 + 0.82 * random())
  function cells(u: number, v: number) {
    const x = Math.floor(u),
      y = Math.floor(v)
    let a = 4,
      b = 4
    for (let j = y - 1; j <= y + 1; j++)
      for (let k = x - 1; k <= x + 1; k++) {
        const index = 2 * ((j & 31) * 32 + (k & 31))
        const distance2 = (k - u + jitter[index]) ** 2 + (j - v + jitter[index + 1]) ** 2
        if (distance2 < a) {
          b = a
          a = distance2
        } else if (distance2 < b) b = distance2
      }
    return 1 - Math.min(1, (Math.sqrt(b) - Math.sqrt(a)) * 1.89)
  }
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = encode(values[i] / Math.sqrt(power))
    pixels[i + 1] = encode(values[i + 1] / Math.sqrt(power))
    pixels[i + 2] = encode(values[i + 2] / Math.sqrt(heightPower))
    pixels[i + 3] = Math.round(255 * cells(((i / 4) % size) / 8, Math.floor(i / 4 / size) / 8))
  }
  const tex = new T.DataTexture(pixels, size, size)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.minFilter = T.LinearMipMapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}

// Project the actual shoreline triangles onto a 25 cm grid. A two-pass
// distance transform lets one filtered texture read locate every breaker.
function shoreline(w: World) {
  const width = 352,
    height = 640
  const field = new Float32Array(width * height).fill(48)
  const silhouette = new Float32Array(width).fill(-3)
  for (const object of w.scene.children) {
    if (!(object instanceof T.Mesh) || !object.userData.shore) continue
    const {
      index,
      attributes: { position: p },
    } = object.geometry
    for (let j = 0; j < index.count; j += 3) {
      const a = index.getX(j),
        b = index.getX(j + 1),
        c = index.getX(j + 2)
      const ay = p.getY(a),
        by = p.getY(b),
        cy = p.getY(c)
      if (Math.max(ay, by, cy) < -3.15) continue
      const x = (p.getX(a) + 40) * 4,
        z = (p.getZ(a) + 128) * 4
      const u = (p.getX(b) - p.getX(a)) * 4,
        v = (p.getZ(b) - p.getZ(a)) * 4
      const r = (p.getX(c) - p.getX(a)) * 4,
        s = (p.getZ(c) - p.getZ(a)) * 4
      const det = u * s - v * r
      if (Math.abs(det) < 1e-5) continue
      const x0 = Math.max(0, Math.ceil(x + Math.min(0, u, r))),
        x1 = Math.min(width - 1, Math.floor(x + Math.max(0, u, r)))
      const z0 = Math.max(0, Math.ceil(z + Math.min(0, v, s))),
        z1 = Math.min(height - 1, Math.floor(z + Math.max(0, v, s)))
      for (let iz = z0; iz <= z1; iz++)
        for (let ix = x0; ix <= x1; ix++) {
          const h = ((ix - x) * s - (iz - z) * r) / det
          const k = ((iz - z) * u - (ix - x) * v) / det
          if (h < 0 || k < 0 || h + k > 1) continue
          const y = ay + (by - ay) * h + (cy - ay) * k
          if (y >= -3.15) field[iz * width + ix] = 0
          if (iz < 200) silhouette[ix] = Math.max(silhouette[ix], y)
        }
    }
  }
  for (const step of [1, -1]) {
    const d = step * width
    for (let j = step > 0 ? 1 : height - 2; j > 0 && j < height - 1; j += step)
      for (let i = step > 0 ? 1 : width - 2; i > 0 && i < width - 1; i += step) {
        const n = j * width + i
        field[n] = Math.min(
          field[n],
          field[n - step] + 1,
          field[n - d] + 1,
          field[n - d - 1] + 1.414,
          field[n - d + 1] + 1.414,
        )
      }
  }
  const data = new Uint8Array(width * height * 2)
  for (let i = 0; i < field.length; i++) {
    data[i * 2] = Math.round((field[i] * 255) / 48)
    data[i * 2 + 1] = Math.round((3 + silhouette[i % width]) * 25)
  }
  const map = new T.DataTexture(data, width, height, T.RGFormat)
  map.minFilter = map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

const vertexShader = `
  uniform float seconds;
  varying vec3 P;
  varying vec3 grade;
  void swell(vec2 k, float amplitude, float phase){
    float frequency=length(k);
    float angle=dot(position.xz,k)-sqrt(9.81*frequency)*seconds+phase;
    vec2 slope=k*amplitude;
    P.y+=amplitude*sin(angle);
    P.xz+=.59*slope*cos(angle)/frequency;
    grade.xy+=slope*cos(angle);
    grade.z+=frequency*amplitude*sin(angle);
  }
  void main(){
    P=position;
    grade=vec3(0.);
    float d=length(position.xz-cameraPosition.xz);
    float small=1.-smoothstep(21.,58.,d);
    float large=1.-smoothstep(63.,148.,d);
    swell(vec2(-.102,.261),.356*large,.75);
    swell(vec2(.192,.388),.201*large,3.65);
    swell(vec2(-.332,.515),.156*large,1.22);
    swell(vec2(-.128,.852),.075*small,5.55);
    swell(vec2(.693,.794),.066*small,.23);
    swell(vec2(-.503,1.593),.041*small,2.68);
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }
`

const fragmentShader =
  'uniform vec3 sun,sunlight;\n' +
  airGLSL +
  `
  varying vec3 P;
  varying vec3 grade;
  uniform sampler2D wind,shore,wear;
  vec2 atlas(vec2 p){return (4.*(p+vec2(40.,128.))+.5)/vec2(352.,640.);}
  vec3 wave(vec2 uv){return (texture2D(wind,uv).rgb-.502)*6.;}
  // Intersect the reflected ray with the islet's elevation profile. The beam
  // uses the same rotation period as the distant lamp.
  vec3 headland(vec3 env,vec3 R){
    if(R.z>=-.24||P.z< -103.)return env;
    float t=(-103.-P.z)/R.z;
    vec2 q=P.xy+t*R.xy;
    float x=abs(q.x-14.);
    if(x>28.)return env;
    float h=texture2D(shore,vec2(atlas(vec2(q.x,0.)).x,.2)).g*10.2-3.;
    float land=(1.-smoothstep(h-1.23,h+1.1,q.y))*smoothstep(-3.,-.75,q.y);
    vec3 rock=vec3(.061,.081,.097);
    env=mix(env,rock*skylight,land*.74);
    float width=2.88-.069*(q.y-4.5);
    float mask=(1.-smoothstep(width-.21,width+.22,x))*smoothstep(3.7,4.5,q.y)*(1.-smoothstep(20.,21.,q.y));
    vec3 wall=mix(vec3(.35,.41,.49),vec3(.201,.092,.079),step(9.58,q.y)*step(q.y,13.42));
    env=mix(env,wall*skylight,mask);
    vec2 offset=q-vec2(14.,19.);
    float flash=pow(max(0.,cos(.85*seconds)),30.);
    return env+vec3(1.,.57,.18)*exp(-.64*dot(offset,offset))*(2.+flash*15.);
  }
  void main(){
    vec3 V=normalize(cameraPosition-P);
    float d=distance(P,cameraPosition);
    vec2 p=P.xz;
    vec2 box=abs(p-vec2(2.88,-1.))-vec2(18.06,18.97);
    float wall=length(max(box,vec2(0.)));
    float shoreDist=min(wall,texture2D(shore,atlas(p)).r*12.);
    float surf=1.-smoothstep(.15,4.8,shoreDist);
    float t=seconds;
    mat2 rot=mat2(.841,-.541,.541,.841);
    mat2 rev=mat2(.92,.392,-.392,.92);
    vec3 a=wave(p*.063+vec2(.033,-.09)*t);
    vec3 b=wave(rot*p*.127+vec2(-.025,-.122)*t+a.xy*.014);
    vec3 c=wave(rev*p*.311+vec2(.021,-.168)*t+b.xy*.014);
    vec3 f=wave(rot*p*.79+vec2(.092,-.241)*t+c.xy*.012);
    float choppy=1.-smoothstep(22.,105.,d);
    vec2 rough=a.xy*.071+transpose(rot)*b.xy*.052+
      (.25+.75*choppy)*(transpose(rev)*c.xy*.052+transpose(rot)*f.xy*.039);
    float crest=grade.z+.096*a.z+.052*b.z+.027*c.z;
    // Retain unresolved long waves where the coarse outer rings stop displacing.
    // A fixed mip here avoids a grazing-angle transition to a perfectly flat normal.
    vec2 swell=textureLod(wind,p*.0087+vec2(.005,-.029)*t,1.15).xy-.502;
    vec2 slope=grade.xy+rough*(1.+surf*.52)+swell*.48*smoothstep(51.,139.,d);
    vec3 N=normalize(vec3(-slope.x,1.-.58*crest,-slope.y));
    vec3 R=reflect(-V,N);
    vec3 ray=normalize(vec3(R.x,.057+abs(R.y),R.z));
    vec3 env=min(sky(ray),vec3(2.8,2.35,2.1));
    env=headland(env,R);
    float nv=clamp(dot(N,V),.025,1.);
    float fresnel=.021+.91*pow(1.-nv,4.7);
    float masking=smoothstep(-.12,.32,R.y);
    fresnel*=.35+.5*masking;
    float shallows=exp(-.28*shoreDist);
    vec3 body=mix(vec3(.009,.057,.077),vec3(.012,.135,.143),shallows);
    body*=.86+.52*(P.y+3.)+max(0.,crest)*1.26;
    body+=vec3(.006,.068,.055)*pow(max(0.,dot(sun,-V)),3.)*smoothstep(-.4,.5,P.y+3.);
    vec3 C=mix(body*skylight,env,fresnel);
    float shine=max(0.,dot(sun,R));
    C+=sunlight*(.22*pow(shine,113.)+(1.6+4.2*choppy)*pow(shine,421.+1771.*choppy));
    // Small patches of white water linger after a crest and spill back from the rocks.
    vec2 uv=p*.156+.031*vec2(a.z,b.z)+vec2(.011,-.047)*t;
    float froth=texture2D(wear,uv).r;
    float spray=texture2D(wear,uv.yx*2.39-.017*b.xy+t*.023).g;
    float streak=sin(shoreDist*2.87+seconds*2.1+.84*a.z+.36*b.z);
    float energy=.31*streak+.56*crest+.26*a.z+.17*b.z+.09*c.z;
    float cells=texture2D(wind,uv*.88+.011*c.xy).a;
    float fine=texture2D(wind,uv.yx*2.82+.026*b.xy).a;
    float pattern=.90*froth+.72*spray+.039*f.z+.23*cells+.13*fine;
    float lace=pattern+surf*(.34+.49*energy)+.18*crest;
    float wash=smoothstep(.91,1.29,lace)*surf;
    wash+=.67*(1.-smoothstep(.02,max(.1,.53+.29*energy),shoreDist));
    float caps=smoothstep(.306,.5,crest)*smoothstep(.66,1.,pattern);
    float bubbles=min(1.,wash+caps*.85)*(.69+.18*cells+.13*fine);
    float lit=.72+.32*max(0.,dot(sun,N))+.15*pattern;
    C=mix(C,vec3(.71,.81,.83)*lit*skylight,bubbles);
    C+=vec3(.02,.058,.058)*surf*skylight;
    if(rainfall>0. && d<13.) C+=skylight*.22*rainRing(P.xz,seconds)*(1.-smoothstep(6.,13.,d));
    float occlusion=smoothstep(.03,.68,shoreDist+.084*c.z);
    C*=.51+.49*occlusion;
    // Match the dome at the end of the sea mesh, including its pale horizon tint.
    vec3 horizon=mix(sky(-V),vec3(.57,.68,.8)*skylight,.24*(1.-smoothstep(0.,.11,abs(V.y))));
    C=mix(air(C,P),horizon,smoothstep(98.,304.,d));
    gl_FragColor=vec4(C,1.);
  }`

export function ocean(w: World, f: Finishes) {
  const mesh = new T.Mesh(
    oceanSurface(),
    new T.ShaderMaterial({
      uniforms: { ...f.common, wind: { value: windTexture() }, shore: { value: shoreline(w) } },
      vertexShader,
      fragmentShader,
    }),
  )
  mesh.name = 'Wind sea'
  mesh.renderOrder = 10
  w.scene.add(mesh)
  return mesh
}
