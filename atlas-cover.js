import { cityMesh } from './atlas-city.js'

const vertex = `
attribute vec3 position, normal, pigment;
uniform mat3 camera, sunlight;
uniform vec2 scale;
uniform vec3 center;
varying vec3 color, surface, shadowPosition, world;
void main() {
  vec3 view = camera * (position - center);
  gl_Position = vec4(view.xy * scale, -view.z / 44.0, 1.0);
  color = pigment;
  world = position;
  surface = normal;
  vec3 light = sunlight * position;
  shadowPosition = vec3(light.xy / 12.0, -light.z / 44.0) * .5 + .5;
}`
const depthFragment = `
precision highp float;
void main() {
  float depth = gl_FragCoord.z * 255.;
  gl_FragColor = vec4(floor(depth)/255., fract(depth), 0., 1.);
}`
const cityFragment = `
precision highp float;
varying vec3 color, surface, shadowPosition, world;
uniform vec3 sun;
uniform sampler2D shadows;
void main() {
  float occlusion = 0.;
  for (int x=-1; x<=1; x++) for(int y=-1; y<=1; y++) {
    vec2 packedDepth = texture2D(shadows,shadowPosition.xy + vec2(float(x),float(y)) / 1024.).rg;
    occlusion += step(shadowPosition.z - .00065, packedDepth.x + packedDepth.y/255.);
  }
  float direct = max(dot(surface,sun),0.) * (.24 + .76 * occlusion/9.);
  float sky = .43 + .19*max(surface.y,0.);
  vec3 ink = color*(sky + direct*.54);
  if(color.b>color.r) {
    ink *= vec3(.7,.83,1.08);
    float contact = .82+.18*smoothstep(.05,1.4,world.y);
    ink *= mix(contact,1.,max(surface.y,0.));
    if(world.y < -.59) ink *= .85+.24*exp(-dot(world.xz-vec2(3.,2.),world.xz-vec2(3.,2.))*.023);
  }
  gl_FragColor = vec4(ink,1.);
}`

function axes(yaw, elevation) {
  const s = Math.sin(yaw),
    c = Math.cos(yaw),
    h = Math.sin(elevation),
    k = Math.cos(elevation)
  return [c, -s * h, s * k, 0, k, h, -s, -c * h, c * k]
}
function renderer(canvas) {
  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: true,
    powerPreference: 'low-power',
  })
  if (!gl) return null
  function program(fragment) {
    const p = gl.createProgram()
    for (const [kind, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(kind)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(p, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(p))
    return p
  }
  const depth = program(depthFragment),
    city = program(cityFragment)
  const mesh = cityMesh(),
    buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW)
  const sun = axes(-0.78, 0.92)
  function bind(p) {
    gl.useProgram(p)
    for (const [i, key] of ['position', 'normal', 'pigment'].entries()) {
      const loc = gl.getAttribLocation(p, key)
      if (loc < 0) continue
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 36, i * 12)
    }
    return Object.fromEntries(
      ['camera', 'sunlight', 'scale', 'center', 'sun', 'shadows'].map((k) => [
        k,
        gl.getUniformLocation(p, k),
      ]),
    )
  }
  const shadow = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, shadow)
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1024,
    1024,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null,
  )
  for (const param of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, param, gl.NEAREST)
  for (const param of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, param, gl.CLAMP_TO_EDGE)
  const framebuffer = gl.createFramebuffer(),
    depthBuffer = gl.createRenderbuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
  gl.bindRenderbuffer(gl.RENDERBUFFER, depthBuffer)
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, 1024, 1024)
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    shadow,
    0,
  )
  gl.framebufferRenderbuffer(
    gl.FRAMEBUFFER,
    gl.DEPTH_ATTACHMENT,
    gl.RENDERBUFFER,
    depthBuffer,
  )
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
    throw Error('Shadow buffer unavailable')
  gl.enable(gl.DEPTH_TEST)
  const light = bind(depth)
  gl.uniformMatrix3fv(light.camera, false, sun)
  gl.uniform2f(light.scale, 1 / 12, 1 / 12)
  gl.viewport(0, 0, 1024, 1024)
  gl.clearColor(1, 1, 1, 1)
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
  gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 9)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.deleteFramebuffer(framebuffer)
  gl.deleteRenderbuffer(depthBuffer)
  gl.deleteProgram(depth)
  const uniforms = bind(city)
  gl.uniformMatrix3fv(uniforms.sunlight, false, sun)
  gl.uniform3f(uniforms.sun, sun[2], sun[5], sun[8])
  gl.uniform1i(uniforms.shadows, 0)
  gl.uniform3f(uniforms.center, 0, 0.63, 0)
  gl.clearColor(0.07, 0.17, 0.67, 1)
  const count = mesh.length / 9
  return (x, y) => {
    const ratio = canvas.width / canvas.height
    const halfWidth = Math.max(10.4, ratio * 6.45)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniformMatrix3fv(
      uniforms.camera,
      false,
      axes(0.72 + x * 0.39, 0.53 + y * 0.16),
    )
    gl.uniform2f(uniforms.scale, 1 / halfWidth, ratio / halfWidth)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLES, 0, count)
  }
}

const stage = document.querySelector('.cover-art'),
  canvas = stage.querySelector('canvas')
const hero = stage.closest('section'),
  reduced = matchMedia('(prefers-reduced-motion: reduce)')
let draw = null,
  visible = false,
  frame = 0,
  x = 0,
  y = 0,
  targetX = 0,
  targetY = 0,
  drag = null
const clamp = (n) => Math.max(-1, Math.min(1, n))
function schedule() {
  if (draw && visible && !document.hidden && !frame)
    frame = requestAnimationFrame(paint)
}
function paint() {
  frame = 0
  x += (targetX - x) * 0.19
  y += (targetY - y) * 0.19
  const settling = Math.abs(targetX - x) + Math.abs(targetY - y) > 0.002
  if (!settling) {
    x = targetX
    y = targetY
  }
  draw(x, y)
  stage.dataset.live = ''
  if (settling) schedule()
}
function aim(a, b, instant = false) {
  targetX = clamp(a)
  targetY = clamp(b)
  if (instant) {
    x = targetX
    y = targetY
  }
  schedule()
}
function resize() {
  const box = stage.getBoundingClientRect(),
    ratio = Math.min(devicePixelRatio || 1, 1.75)
  canvas.width = Math.max(1, Math.round(box.width * ratio))
  canvas.height = Math.max(1, Math.round(box.height * ratio))
  schedule()
}
function initialize() {
  try {
    draw = renderer(canvas)
  } catch {
    draw = null
  }
  if (draw) {
    stage.tabIndex = 0
    stage.setAttribute('aria-describedby', 'atlas-controls')
    resize()
  }
}
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  cancelAnimationFrame(frame)
  frame = 0
  draw = null
  delete stage.dataset.live
  stage.removeAttribute('tabindex')
  stage.removeAttribute('aria-describedby')
})
canvas.addEventListener('webglcontextrestored', initialize)
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting
  if (visible) schedule()
  else {
    cancelAnimationFrame(frame)
    frame = 0
  }
}).observe(stage)
new ResizeObserver(resize).observe(stage)
hero.addEventListener('pointermove', (e) => {
  if (reduced.matches || !draw) return
  const box = stage.getBoundingClientRect()
  if (e.pointerType === 'touch') {
    if (drag?.id === e.pointerId)
      aim(
        drag.x + ((e.clientX - drag.startX) * 3) / box.width,
        drag.y - ((e.clientY - drag.startY) * 2) / box.height,
      )
  } else
    aim(
      ((e.clientX - box.left) * 2) / box.width - 1,
      1 - ((e.clientY - box.top) * 2) / box.height,
    )
})
hero.addEventListener('pointerleave', (e) => {
  if (e.pointerType !== 'touch' && !reduced.matches) aim(0, 0)
})
stage.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch' && draw && !reduced.matches) {
    drag = { id: e.pointerId, startX: e.clientX, startY: e.clientY, x, y }
    stage.setPointerCapture(e.pointerId)
  }
})
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
  stage.addEventListener(name, () => {
    drag = null
  })
// Let vertical gestures scroll the page. Claim a horizontal orbit so the
// browser doesn't consume the next tap as an attempt to stop a fling.
stage.addEventListener(
  'touchmove',
  (event) => {
    if (!drag || event.touches.length !== 1 || !event.cancelable) return
    const touch = event.touches[0]
    if (
      Math.abs(touch.clientX - drag.startX) >
      Math.abs(touch.clientY - drag.startY)
    )
      event.preventDefault()
  },
  { passive: false },
)
stage.addEventListener('keydown', (e) => {
  const steps = {
    ArrowLeft: [-0.22, 0],
    ArrowRight: [0.22, 0],
    ArrowUp: [0, 0.22],
    ArrowDown: [0, -0.22],
    Home: [-targetX, -targetY],
  }
  if (!steps[e.key]) return
  e.preventDefault()
  const [dx, dy] = steps[e.key]
  aim(targetX + dx, targetY + dy, reduced.matches)
})
reduced.addEventListener('change', () => aim(0, 0, true))
document.addEventListener('visibilitychange', schedule)
initialize()
