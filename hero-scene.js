import { makeWorldRenderer, worlds } from './orbits.js'
import {
  BoxGeometry,
  Euler,
  LatheGeometry,
  Matrix4,
  SphereGeometry,
  Vector2,
} from './vendor/three/scene-geometry.js'

function turned(profile, segments = 100) {
  return new LatheGeometry(
    profile.map(([r, h]) => new Vector2(r, h)),
    segments,
  )
}

// Round the edges of each plate while keeping the large faces flat.
function plate() {
  const geometry = new BoxGeometry(1.08, 0.135, 0.94, 12, 4, 12)
  const { position, normal } = geometry.attributes
  const radius = 0.055
  for (let i = 0; i < position.count; i++) {
    const xyz = [position.getX(i), position.getY(i), position.getZ(i)]
    const core = xyz.map((v, k) =>
      Math.max(
        -[0.54, 0.0675, 0.47][k] + radius,
        Math.min([0.54, 0.0675, 0.47][k] - radius, v),
      ),
    )
    const delta = xyz.map((v, k) => v - core[k])
    const len = Math.hypot(...delta) || 1
    const n = delta.map((v) => v / len)
    position.setXYZ(i, ...core.map((v, k) => v + radius * n[k]))
    normal.setXYZ(i, ...n)
  }
  return geometry
}
function buildScene() {
  // The annular section has rounded bevels and a cylindrical bore.
  const ring = turned([
    [0.55, -0.18],
    [0.89, -0.18],
    [0.96, -0.17],
    [1.01, -0.12],
    [1.025, -0.065],
    [1.025, 0.075],
    [1.01, 0.13],
    [0.96, 0.175],
    [0.89, 0.19],
    [0.56, 0.19],
    [0.505, 0.17],
    [0.48, 0.12],
    [0.48, -0.1],
    [0.5, -0.15],
    [0.55, -0.18],
  ])
  const cut = turned(
    [
      [0.01, -0.26],
      [0.31, -0.26],
      [0.49, -0.12],
      [0.53, 0.07],
      [0.39, 0.29],
      [0.26, 0.37],
      [0.01, 0.37],
    ],
    12,
  ).toNonIndexed()
  cut.computeVertexNormals()
  const flute = turned(
    [
      [0.001, -0.14],
      [0.38, -0.14],
      [0.48, -0.105],
      [0.51, -0.075],
      [0.51, 0.075],
      [0.48, 0.105],
      [0.38, 0.14],
      [0.001, 0.14],
    ],
    128,
  )
  const pos = flute.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      r = Math.hypot(x, z)
    if (r > 0.4) {
      const factor = 1 + 0.065 * Math.cos(32 * Math.atan2(x, z))
      pos.setXYZ(i, x * factor, pos.getY(i), z * factor)
    }
  }
  flute.computeVertexNormals()
  const silver = [0.68, 0.76, 0.85],
    ivory = [0.87, 0.79, 0.63]
  const sheet = plate()
  return [
    {
      name: 'anel',
      point: [-0.05, 0.09, 0.25],
      rotation: [1.02, -0.32, -0.6],
      depth: 0.95,
      parts: [{ g: ring, color: [0.95, 0.32, 0.115], metal: 0.56 }],
    },
    {
      name: 'placas',
      point: [-1.01, 1.04, -0.4],
      rotation: [0.46, -0.48, 0.32],
      depth: 0.57,
      parts: Array.from({ length: 4 }, (_, i) => ({
        g: sheet,
        color: i === 1 ? [0.47, 0.42, 0.33] : ivory,
        metal: 0.26,
        y: (i - 1.5) * 0.195,
        twist: i * 0.1,
      })),
    },
    {
      name: 'cristal',
      point: [1.14, 0.96, -0.22],
      rotation: [0.62, -0.31, -0.48],
      depth: 0.72,
      parts: [{ g: cut, color: [0.17, 0.32, 0.78], metal: 0.59 }],
    },
    {
      name: 'esfera',
      point: [-1.12, -0.91, 0.57],
      rotation: [0, 0, 0],
      depth: 1.16,
      parts: [
        { g: new SphereGeometry(0.44, 48, 28), color: silver, metal: 0.97 },
      ],
    },
    {
      name: 'medalha',
      point: [0.96, -1.1, -0.16],
      rotation: [0.78, 0.13, 0.74],
      depth: 0.71,
      parts: [{ g: flute, color: [0.91, 0.58, 0.22], metal: 0.72 }],
    },
  ]
}

const vertex = `
attribute vec3 position, normal;
uniform mat4 model, projection;
varying vec3 N, W;
void main(){vec4 w=model*vec4(position,1.);W=w.xyz;N=mat3(model)*normal;gl_Position=projection*vec4(w.xyz-vec3(0.,0.,8.5),1.);}
`
const fragment = `
precision mediump float;
varying vec3 N,W;
uniform vec3 base;
uniform float metal;
uniform vec2 pointer;
float boxlight(vec3 direction,vec3 source,float horizontal,float vertical){
  vec3 d=normalize(source);
  vec3 a=normalize(cross(d,vec3(0.,1.,0.)));
  vec3 b=cross(a,d);
  float forward=dot(direction,d);
  vec2 rect=abs(vec2(dot(direction,a),dot(direction,b)))/max(.01,forward);
  return (1.-smoothstep(.82,1.10,max(rect.x/horizontal,rect.y/vertical)))*step(0.,forward);
}
void main(){
  vec3 n=normalize(N),v=normalize(vec3(0.,0.,8.5)-W);
  vec3 r=reflect(-v,n);
  vec3 key=normalize(vec3(-.46+pointer.x*.19,.78+pointer.y*.10,.68));
  float diffuse=max(0.,dot(n,key));
  float fill=max(0.,dot(n,normalize(vec3(.72,.13,.42))));
  float edge=pow(1.-max(dot(n,v),0.),3.);
  float horizon=.5+.5*r.y;
  vec3 room=mix(vec3(.045,.048,.055),vec3(.66,.69,.74),smoothstep(.45,1.,horizon));
  room+=vec3(.15,.088,.061)*max(0.,-r.y);
  room+=vec3(1.17,1.10,.97)*boxlight(r,vec3(-.72+pointer.x*.18,1.05,1.1),.56,.80);
  room+=vec3(.77,.85,1.)*boxlight(r,vec3(.83,.57,-.17),.18,1.20);
  room+=vec3(.55,.40,.25)*boxlight(r,vec3(.05,-.68,1.),.77,.19);
  vec3 painted=base*(.27+.68*diffuse+.22*fill);
  vec3 coated=base*(.19+.26*diffuse)+room*(.17+.88*base);
  vec3 color=mix(painted,coated,metal)+vec3(.6,.58,.52)*(edge*.20+pow(max(dot(n,normalize(key+v)),0.),44.)*.32);
  gl_FragColor=vec4(pow(clamp(color,0.,1.),vec3(.84)),1.);
}`

function gpu(canvas, scene) {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: false,
    powerPreference: 'low-power',
  })
  if (!gl) return null
  const program = gl.createProgram()
  for (const [kind, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(kind)
    gl.shaderSource(shader, code)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw new Error('Shader indisponível')
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error('Renderizador indisponível')
  gl.useProgram(program)
  const attributes = ['position', 'normal'].map((name) =>
    gl.getAttribLocation(program, name),
  )
  attributes.forEach((i) => gl.enableVertexAttribArray(i))
  const uniforms = Object.fromEntries(
    ['model', 'projection', 'base', 'metal', 'pointer'].map((k) => [
      k,
      gl.getUniformLocation(program, k),
    ]),
  )
  const meshes = new Map()
  function upload(target, data) {
    const buffer = gl.createBuffer()
    gl.bindBuffer(target, buffer)
    gl.bufferData(target, data, gl.STATIC_DRAW)
    return buffer
  }
  for (const { parts } of scene)
    for (const { g } of parts) {
      if (meshes.has(g)) continue
      meshes.set(g, {
        buffers: ['position', 'normal'].map((n) =>
          upload(gl.ARRAY_BUFFER, g.attributes[n].array),
        ),
        index: g.index
          ? upload(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(g.index.array))
          : null,
        count: g.index?.count || g.attributes.position.count,
      })
    }
  gl.enable(gl.DEPTH_TEST)
  return (parts, projection, x, y) => {
    gl.useProgram(program)
    gl.enable(gl.DEPTH_TEST)
    attributes.forEach((i) => gl.enableVertexAttribArray(i))
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniformMatrix4fv(uniforms.projection, false, projection.elements)
    gl.uniform2f(uniforms.pointer, x, y)
    for (const { part, model } of parts) {
      const mesh = meshes.get(part.g)
      mesh.buffers.forEach((buf, i) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, buf)
        gl.vertexAttribPointer(attributes[i], 3, gl.FLOAT, false, 0, 0)
      })
      gl.uniformMatrix4fv(uniforms.model, false, model.elements)
      gl.uniform3fv(uniforms.base, part.color)
      gl.uniform1f(uniforms.metal, part.metal)
      if (mesh.index) {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index)
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0)
      } else gl.drawArrays(gl.TRIANGLES, 0, mesh.count)
    }
  }
}

// A painter's renderer keeps the same projected meshes interactive on devices without WebGL.
function software(canvas) {
  const ctx = canvas.getContext('2d')
  return (parts, projection, px, py) => {
    const w = canvas.width,
      h = canvas.height
    ctx.clearRect(0, 0, w, h)
    const faces = []
    for (const { part, model } of parts) {
      const g = part.g,
        P = g.attributes.position.array,
        N = g.attributes.normal.array,
        M = model.elements,
        J = projection.elements
      const screen = new Float32Array(P.length),
        normals = new Float32Array(N.length)
      for (let i = 0; i < P.length; i += 3) {
        const x = P[i],
          y = P[i + 1],
          z = P[i + 2]
        const depth = x * M[2] + y * M[6] + z * M[10] + M[14]
        const div = 8.5 - depth
        screen[i] =
          ((1 + (J[0] * (x * M[0] + y * M[4] + z * M[8] + M[12])) / div) * w) /
          2
        screen[i + 1] =
          ((1 - (J[5] * (x * M[1] + y * M[5] + z * M[9] + M[13])) / div) * h) /
          2
        screen[i + 2] = depth
        for (let k = 0; k < 3; k++)
          normals[i + k] =
            N[i] * M[k] + N[i + 1] * M[4 + k] + N[i + 2] * M[8 + k]
      }
      const idx = g.index?.array,
        count = idx?.length || P.length / 3
      for (let t = 0; t < count; t += 3) {
        const a = 3 * (idx ? idx[t] : t),
          b = 3 * (idx ? idx[t + 1] : t + 1),
          c = 3 * (idx ? idx[t + 2] : t + 2)
        if (
          (screen[b] - screen[a]) * (screen[c + 1] - screen[a + 1]) -
            (screen[b + 1] - screen[a + 1]) * (screen[c] - screen[a]) >=
          0
        )
          continue
        const nx = (normals[a] + normals[b] + normals[c]) / 3,
          ny = (normals[a + 1] + normals[b + 1] + normals[c + 1]) / 3,
          nz = (normals[a + 2] + normals[b + 2] + normals[c + 2]) / 3
        const diffuse = Math.max(
          0,
          nx * (-0.4 + 0.14 * px) + ny * (0.65 + 0.08 * py) + nz * 0.61,
        )
        const spec =
          Math.pow(Math.max(0, -0.31 * nx + 0.45 * ny + 0.83 * nz), 28) *
          (0.4 + part.metal * 0.6)
        const rgb = part.color.map((v) =>
          Math.round(
            255 *
              Math.pow(Math.min(1, v * (0.23 + 0.83 * diffuse) + spec), 0.84),
          ),
        )
        faces.push([
          screen[a + 2] + screen[b + 2] + screen[c + 2],
          screen[a],
          screen[a + 1],
          screen[b],
          screen[b + 1],
          screen[c],
          screen[c + 1],
          'rgb(' + rgb.join(',') + ')',
        ])
      }
    }
    faces.sort((a, b) => a[0] - b[0])
    ctx.lineWidth = 0.6
    for (const [, x1, y1, x2, y2, x3, y3, color] of faces) {
      ctx.fillStyle = color
      ctx.strokeStyle = color
      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
      ctx.lineTo(x3, y3)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
  }
}

function start() {
  const stage = document.querySelector('.forms-stage'),
    hero = stage?.closest('.orbit-lab')
  if (!hero) return
  const scene = buildScene(),
    canvas = document.createElement('canvas')
  let render
  try {
    render = gpu(canvas, scene)
  } catch {}
  const live = render ? canvas : document.createElement('canvas')
  const mode = render ? 'webgl' : 'canvas'
  render ||= software(live)
  live.setAttribute('aria-hidden', 'true')
  stage.append(live)
  const projection = new Matrix4(),
    reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let x = 0,
    y = 0,
    tx = 0,
    ty = 0,
    raf = 0,
    previous = 0,
    visible = true,
    lost = false
  let arrival = performance.now()
  let tick = 0
  let destination = 0
  let drawWorld
  function prepareWorlds() {
    try {
      drawWorld = makeWorldRenderer(live, mode, schedule)
    } catch {
      drawWorld = null
    }
  }
  prepareWorlds()
  const poster = stage.querySelector('img')
  const enter = document.querySelector('#enter-world')
  const choices = [...hero.querySelectorAll('[data-destination]')]
  for (const [index, button] of choices.entries()) {
    button.addEventListener('click', () => {
      if (index === destination) return
      destination = index
      arrival = performance.now()
      const world = worlds[index]
      choices.forEach((choice, i) =>
        choice.setAttribute('aria-pressed', String(i === index)),
      )
      poster.src = './assets/' + world.image + '.webp'
      poster.alt = world.description
      stage.setAttribute(
        'aria-label',
        world.description +
          ' Mova o ponteiro, arraste ou use as setas para girar.',
      )
      stage.removeAttribute('data-renderer')
      enter.href = '#projeto/' + world.id
      enter.querySelector('span').textContent = 'Testar ' + world.title
      if (!reduced.matches) {
        stage.getAnimations().forEach((animation) => animation.cancel())
        stage.animate(
          [
            { opacity: 0.14, transform: 'translateX(12px) scale(.965)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 420, easing: 'ease-out' },
        )
      }
      schedule()
    })
  }
  const clamp = (v) => Math.max(-1, Math.min(1, v))
  function paint(phase) {
    hero.style.setProperty('--sky-x', (x * 9).toFixed(2) + 'px')
    hero.style.setProperty('--sky-y', (-y * 6).toFixed(2) + 'px')
    if (destination < 2) {
      if (drawWorld?.(destination, x, y, phase)) stage.dataset.renderer = mode
      return
    }
    const w = live.width,
      h = live.height,
      aspect = w / h
    const halfY = (Math.max(1.98, 2.16 / aspect) * 0.5) / 8.5
    projection.makePerspective(
      -halfY * aspect,
      halfY * aspect,
      halfY,
      -halfY,
      0.5,
      30,
    )
    const parts = []
    for (const item of scene) {
      const [ax, ay, az] = item.rotation,
        d = item.depth
      const model = new Matrix4().makeRotationFromEuler(
        new Euler(
          ax - y * (0.34 + 0.14 * d),
          ay + x * (0.44 + 0.18 * d),
          az + x * y * 0.07,
        ),
      )
      model.setPosition(
        item.point[0] + x * d * 0.23,
        item.point[1] + y * d * 0.18,
        item.point[2] + (x * item.point[0] + y * item.point[1]) * 0.13,
      )
      for (const part of item.parts) {
        const local = new Matrix4().makeRotationY(part.twist || 0)
        local.setPosition(0, part.y || 0, 0)
        parts.push({ part, model: model.clone().multiply(local) })
      }
    }
    render(parts, projection, x, y)
    stage.dataset.renderer = mode
  }
  function frame(time) {
    raf = 0
    if (
      !visible ||
      document.hidden ||
      lost ||
      document.body.classList.contains('has-project')
    )
      return
    const step = reduced.matches
      ? 1
      : 1 - Math.exp(-Math.min(60, time - previous || 16) / 72)
    previous = time
    x += (tx - x) * step
    y += (ty - y) * step
    const settled = Math.abs(tx - x) + Math.abs(ty - y) < 0.002
    if (settled) {
      x = tx
      y = ty
    }
    const elapsed = Math.min(1, Math.max(0, (time - arrival) / 3400))
    const phase = reduced.matches ? 0 : 3.4 * (1 - (1 - elapsed) ** 2)
    paint(phase)
    if (!settled) raf = requestAnimationFrame(frame)
    else if (
      destination < 2 &&
      mode === 'webgl' &&
      !reduced.matches &&
      elapsed < 1
    )
      tick = setTimeout(schedule, 50)
  }
  function schedule() {
    clearTimeout(tick)
    if (!raf && visible && !document.hidden && !lost)
      raf = requestAnimationFrame(frame)
  }
  function aim(a, b) {
    tx = clamp(a)
    ty = clamp(b)
    schedule()
  }
  function resize() {
    const { width, height } = stage.getBoundingClientRect()
    if (!width || !height) return
    const dpr = Math.min(devicePixelRatio || 1, mode === 'webgl' ? 2 : 1.3)
    live.width = Math.max(1, Math.round(width * dpr))
    live.height = Math.max(1, Math.round(height * dpr))
    schedule()
  }
  new ResizeObserver(resize).observe(stage)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) schedule()
    else {
      cancelAnimationFrame(raf)
      raf = 0
    }
  }).observe(hero)
  new MutationObserver(schedule).observe(document.body, {
    attributes: true,
    attributeFilter: ['class'],
  })
  document.addEventListener('visibilitychange', schedule)
  let touch = null
  hero.addEventListener('pointermove', (e) => {
    if (reduced.matches) return
    const b = stage.getBoundingClientRect()
    if (e.pointerType === 'touch') {
      if (e.pointerId !== touch?.id) return
      aim(
        touch.x + (2.5 * (e.clientX - touch.startX)) / b.width,
        touch.y - (2.5 * (e.clientY - touch.startY)) / b.height,
      )
    } else {
      const r = hero.getBoundingClientRect()
      const acrossHero = clamp((2 * (e.clientX - r.left)) / r.width - 1)
      const acrossForms = clamp((2 * (e.clientX - b.left)) / b.width - 1)
      aim(
        0.26 * acrossHero + 0.74 * acrossForms,
        1 - (2 * (e.clientY - b.top)) / b.height,
      )
    }
  })
  hero.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'touch') aim(0, 0)
  })
  stage.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' && !reduced.matches) {
      touch = { id: e.pointerId, startX: e.clientX, startY: e.clientY, x, y }
      stage.setPointerCapture(e.pointerId)
    }
  })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    stage.addEventListener(type, () => {
      touch = null
    })
  stage.addEventListener('keydown', (e) => {
    const directions = {
      ArrowLeft: [-0.22, 0],
      ArrowRight: [0.22, 0],
      ArrowUp: [0, 0.22],
      ArrowDown: [0, -0.22],
      Home: [-tx, -ty],
    }
    const delta = directions[e.key]
    if (delta) {
      e.preventDefault()
      aim(tx + delta[0], ty + delta[1])
    }
  })
  reduced.addEventListener('change', () => aim(0, 0))
  live.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    lost = true
    cancelAnimationFrame(raf)
    raf = 0
    stage.removeAttribute('data-renderer')
  })
  live.addEventListener('webglcontextrestored', () => {
    render = gpu(live, scene)
    prepareWorlds()
    lost = false
    resize()
  })
  resize()
}

const laboratory = document.querySelector('.orbit-lab')
if (laboratory) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    observer.disconnect()
    start()
  }, { rootMargin: '350px' })
  observer.observe(laboratory)
}
