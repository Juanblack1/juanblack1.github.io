// Both worlds use original equirectangular surface maps. The shader intersects
// each view ray with the globe, moons and ring plane, including their shadows.
const vertex =
  'attribute vec2 point;void main(){gl_Position=vec4(point,0.,1.);}'
const fragment = `
precision highp float;
uniform vec2 size, pointer;
uniform float world, phase;
uniform sampler2D surface;
const float PI=3.14159265;
float band(float r,float a,float b,float fade){return smoothstep(a,a+fade,r)*(1.-smoothstep(b-fade,b,r));}
float grain(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float dust(float r){
  float density=band(r,1.29,1.792,.011)*.85+band(r,1.838,2.045,.014)*.67+band(r,1.13,1.30,.015)*.24+band(r,2.09,2.102,.003)*.5;
  return density*(.80+.11*sin(r*516.)+.07*sin(r*1113.+sin(r*218.)*2.)+.04*sin(r*2100.));
}
vec4 over(vec4 under,vec3 c,float a){
  float outA=a+under.a*(1.-a);
  return vec4((c*a+under.rgb*under.a*(1.-a))/max(.0001,outA),outA);
}
vec4 moon(vec4 under,vec2 p,vec2 center,float radius,vec3 tint,vec3 light){
  vec2 u=(p-center)/radius;float d=dot(u,u);if(d>=1.)return under;
  vec3 n=vec3(u,sqrt(1.-d));
  float scars=sin(u.x*38.+cos(u.y*19.)*3.)*sin(u.y*39.+u.x*9.);
  vec3 c=tint*(.14+.8*max(0.,dot(n,light)))*(.94+.07*scars);
  return over(under,c,smoothstep(0.,.05,1.-d));
}
void main(){
  vec2 uv=(gl_FragCoord.xy/size-.5)*2.;
  float aspect=size.x/size.y;
  float halfSize=max(1.37,2.17/aspect);
  vec2 p=uv*vec2(aspect,1.)*halfSize;
  p-=vec2(.09*pointer.x,.075*pointer.y);
  bool earth=world>.5;
  if(earth)p*=.82;
  float d=length(p);
  float inner=earth?1.:1.0;
  float yaw=.32+pointer.x*.21+phase*.018;
  float opening=(earth?.27:.32)+pointer.y*.11+.025*sin(phase*.25);
  float tilt=(earth?-.25:.38)+pointer.x*.105;
  vec3 plane=normalize(vec3(-sin(tilt)*cos(opening),cos(tilt)*cos(opening),sin(opening)));
  float ringZ=-dot(p,plane.xy)/plane.z;
  vec3 ringP=vec3(p,ringZ);
  float radius=length(ringP);
  vec3 light=normalize(earth?vec3(-.82,.69,.61):vec3(-.83,.73,.44));
  vec3 rim=earth?vec3(.15,.73,1.):vec3(.50,.68,1.);
  vec4 result=vec4(0.);
  result=over(result,rim,exp(-max(0.,d-1.)*20.)*.18*smoothstep(.90,1.005,d));
  float z=-100.;
  if(d<inner){
    z=sqrt(max(0.,1.-d*d));
    vec3 n=vec3(p,z);
    float axis=.18+pointer.y*.12;
    vec3 aligned=vec3(n.x*cos(tilt)+n.y*sin(tilt),-n.x*sin(tilt)+n.y*cos(tilt),n.z);
    aligned=vec3(aligned.x,aligned.y*cos(axis)+aligned.z*sin(axis),aligned.z*cos(axis)-aligned.y*sin(axis));
    vec2 st=vec2(fract(.5+atan(aligned.x,aligned.z)/(2.*PI)+yaw),.5+asin(clamp(aligned.y,-1.,1.))/PI);
    vec3 tex=texture2D(surface,st).rgb;
    float lit=max(0.,dot(n,light));
    vec3 noon=tex*(.08+1.27*pow(lit,.72));
    float night=1.-smoothstep(-.31,.20,dot(n,light));
    vec3 color=noon+vec3(.021,.035,.069)*(1.-lit);
    if(!earth){
      float travel=-dot(n,plane)/dot(light,plane);
      if(travel>0.)color*=1.-.65*dust(length(n+travel*light));
    }else{
      float ocean=smoothstep(.04,.26,tex.b-tex.r);
      color+=vec3(.3,.75,.98)*pow(max(0.,dot(n,normalize(light+vec3(0.,0.,1.)))),23.)*.35*ocean;
      float lights=step(.97,grain(floor(st*vec2(1150.,630.))))*smoothstep(.01,.12,tex.g-tex.r)*(1.-ocean);
      color+=night*lights*vec3(1.,.62,.18);
    }
    float edge=pow(1.-z,3.8);
    color+=rim*edge*(.22+.65*max(0.,dot(n,light)));
    result=over(result,color,clamp((1.-d)*size.y/halfSize,0.,1.));
  }
  if(ringZ>z){
    if(!earth && radius>1.125 && radius<2.105){
      float occlusion=1.;
      float along=-dot(ringP,light);
      if(along>0.)occlusion=.16+.84*smoothstep(.94,1.06,length(ringP+along*light));
      float variation=.48+.27*sin(radius*33.)+.115*sin(radius*156.)+.12*sin(radius*606.);
      vec3 soot=mix(vec3(.41,.36,.35),vec3(.94,.86,.72),clamp(variation,0.,1.));
      soot=mix(soot,vec3(.68,.73,.82),smoothstep(1.82,2.06,radius)*.38);
      result=over(result,soot*occlusion,dust(radius));
    }else if(earth){
      float arc=exp(-abs(radius-1.44)*210.);
      float angle=atan(dot(ringP,normalize(cross(plane,vec3(0.,0.,1.)))),ringP.z);
      float wave=pow(.5+.5*cos(4.*angle+phase*.66),8.);
      result=over(result,mix(vec3(.25,.5,.70),vec3(.40,.94,1.),wave),arc*(.35+.65*wave));
    }
  }
  result=moon(result,p,vec2(1.28,.85)+pointer*.17,.108,earth?vec3(.68,.72,.84):vec3(.84,.76,.63),light);
  result=moon(result,p,vec2(-1.32,-.79)+pointer*.24,.057,vec3(.64,.65,.71),light);
  gl_FragColor=vec4(clamp(result.rgb,0.,1.),result.a);
}`

export const worlds = [
  {
    id: 'atlas-de-rotas',
    title: 'Atlas de Rotas',
    image: 'orbita-atlas-cena',
    surface: 'orbita-atlas',
    description: 'Planeta de faixas douradas, com anéis de poeira e duas luas.',
  },
  {
    id: 'projectchat',
    title: 'ProjectChat',
    image: 'orbita-chat-cena',
    surface: 'orbita-chat',
    description:
      'Planeta oceânico com nuvens, continentes e uma órbita de sinais luminosos.',
  },
  {
    id: 'estudio-de-formas',
    title: 'Estúdio de formas',
    image: 'formas-espaciais',
    description: 'Cinco esculturas geométricas em órbita.',
  },
]
export function makeWorldRenderer(canvas, mode, notify) {
  const textures = new Map(),
    posters = new Map()
  const context =
    mode === 'webgl' ? canvas.getContext('webgl') : canvas.getContext('2d')
  let program, buffer, attribute, locations
  if (mode === 'webgl') {
    const gl = context
    program = gl.createProgram()
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(program))
    buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    )
    attribute = gl.getAttribLocation(program, 'point')
    locations = Object.fromEntries(
      ['surface', 'size', 'world', 'pointer', 'phase'].map((k) => [
        k,
        gl.getUniformLocation(program, k),
      ]),
    )
  }
  function load(index) {
    const table = mode === 'webgl' ? textures : posters
    if (table.has(index)) return
    table.set(index, null)
    const img = new Image()
    img.onload = () => {
      if (mode === 'webgl') {
        const gl = context,
          texture = gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img)
        for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
          gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
        for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
          gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR)
        textures.set(index, texture)
      } else posters.set(index, img)
      notify()
    }
    img.onerror = () => table.delete(index)
    img.src =
      './assets/' +
      (mode === 'webgl' ? worlds[index].surface : worlds[index].image) +
      '.webp'
  }
  return (index, x, y, time) => {
    load(index)
    const w = canvas.width,
      h = canvas.height
    if (mode === 'webgl') {
      const gl = context,
        texture = textures.get(index)
      if (!texture) return false
      gl.viewport(0, 0, w, h)
      gl.disable(gl.DEPTH_TEST)
      gl.useProgram(program)
      gl.disableVertexAttribArray(attribute === 0 ? 1 : 0)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.enableVertexAttribArray(attribute)
      gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.uniform1i(locations.surface, 0)
      gl.uniform2f(locations.size, w, h)
      gl.uniform1f(locations.world, index)
      gl.uniform2f(locations.pointer, x, y)
      gl.uniform1f(locations.phase, time)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    } else {
      const image = posters.get(index)
      if (!image) return false
      const ratio = Math.min(w / image.width, h / image.height)
      context.clearRect(0, 0, w, h)
      context.save()
      context.translate(w * (0.5 + x * 0.033), h * (0.5 - y * 0.035))
      context.transform(
        1 - Math.abs(x) * 0.032,
        -x * 0.055,
        y * 0.055,
        1 - Math.abs(y) * 0.025,
        0,
        0,
      )
      context.drawImage(
        image,
        (-image.width * ratio) / 2,
        (-image.height * ratio) / 2,
        image.width * ratio,
        image.height * ratio,
      )
      context.restore()
    }
    return true
  }
}
