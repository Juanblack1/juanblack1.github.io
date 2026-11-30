import { TorusKnotGeometry } from '../vendor/three/geometry.js'

const materials = {
  cobre: [255, 105, 27],
  prata: [190, 203, 216],
  azul: [67, 140, 248],
}
const knots = { trevo: [2, 3], anel: [2, 1], trama: [3, 4] }
const segments = 504,
  sides = 40
const cache = new Map()

function surface(shape) {
  if (cache.has(shape)) return cache.get(shape)
  const geometry = new TorusKnotGeometry(
    1,
    shape === 'trama' ? 0.22 : 0.285,
    segments,
    sides,
    ...knots[shape],
  )
  const positions = geometry.attributes.position.array
  const normals = geometry.attributes.normal.array
  const points = new Float32Array(positions.length)
  const lighting = new Float32Array(normals.length)
  for (let ring = 0; ring <= segments; ring++) {
    const rib = ring % 6
    for (let s = 0; s <= sides; s++) {
      const i = (ring * (sides + 1) + s) * 3
      const prev = (((ring + segments - 1) % segments) * (sides + 1) + s) * 3
      const next = (((ring + 1) % segments) * (sides + 1) + s) * 3
      const dx = positions[next] - positions[prev],
        dy = positions[next + 1] - positions[prev + 1],
        dz = positions[next + 2] - positions[prev + 2]
      const len = Math.hypot(dx, dy, dz) || 1
      const slope = [0, -3.4, -0.32, 0.32, 3.4, 0][rib] / len
      for (let k = 0; k < 3; k++) {
        points[i + k] =
          positions[i + k] +
          normals[i + k] * [-0.085, -0.075, 0.048, 0.048, -0.075, -0.085][rib]
        lighting[i + k] =
          normals[i + k] + (positions[next + k] - positions[prev + k]) * slope
      }
    }
  }
  const data = { points, lighting, indices: geometry.index.array }
  geometry.dispose()
  cache.set(shape, data)
  return data
}

export const initial = {
  shape: 'trevo',
  material: 'cobre',
  angle: -12,
  tilt: 32,
}

export function draw(canvas, state, width = 900, height = 730) {
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  const frame = context.createImageData(width, height)
  const depth = new Float32Array(width * height).fill(-Infinity)
  const { points, lighting, indices } = surface(state.shape)
  const coords = new Float32Array(points.length),
    colors = new Float32Array(points.length)
  const angle = (state.angle * Math.PI) / 180,
    tilt = (state.tilt * Math.PI) / 180
  const cy = Math.cos(angle),
    sy = Math.sin(angle),
    cx = Math.cos(tilt),
    sx = Math.sin(tilt)
  const scale = Math.min(width / 4.18, height / 3.9),
    color = materials[state.material]
  for (let i = 0; i < points.length; i += 3) {
    const x = points[i] * cy + points[i + 2] * sy,
      z = points[i + 2] * cy - points[i] * sy
    const y = points[i + 1] * cx - z * sx,
      v = points[i + 1] * sx + z * cx
    const perspective = 7.6 / (7.6 - v)
    coords[i] = width * 0.5 + x * scale * perspective
    coords[i + 1] = height * 0.5 - y * scale * perspective
    coords[i + 2] = v
    let nx = lighting[i] * cy + lighting[i + 2] * sy,
      nz = lighting[i + 2] * cy - lighting[i] * sy
    let ny = lighting[i + 1] * cx - nz * sx
    nz = lighting[i + 1] * sx + nz * cx
    const inv = 1 / Math.hypot(nx, ny, nz)
    nx *= inv
    ny *= inv
    nz *= inv
    const key = Math.max(0, -0.43 * nx + 0.74 * ny + 0.52 * nz)
    const strip = Math.pow(Math.max(0, -0.52 * nx + 0.38 * ny + 0.762 * nz), 15)
    const rim = Math.pow(Math.max(0, 0.86 * nx + 0.38 * ny + 0.34 * nz), 4)
    const shade = (0.29 + 0.7 * key + 0.4 * rim) * (0.87 + 0.09 * v)
    for (let k = 0; k < 3; k++)
      colors[i + k] = Math.min(
        255,
        color[k] * shade + strip * [116, 148, 125][k] + rim * [20, 18, 11][k],
      )
  }
  // Fit every orientation inside the preview and the transparent export.
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity
  for (let i = 0; i < coords.length; i += 3) {
    left = Math.min(left, coords[i])
    right = Math.max(right, coords[i])
    top = Math.min(top, coords[i + 1])
    bottom = Math.max(bottom, coords[i + 1])
  }
  const fit = 0.9 * Math.min(width / (right - left), height / (bottom - top))
  for (let i = 0; i < coords.length; i += 3) {
    coords[i] = (coords[i] - (left + right) / 2) * fit + width / 2
    coords[i + 1] = (coords[i + 1] - (top + bottom) / 2) * fit + height / 2
  }
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t] * 3,
      b = indices[t + 1] * 3,
      c = indices[t + 2] * 3
    const x = coords[a],
      y = coords[a + 1],
      ux = coords[b] - x,
      uy = coords[b + 1] - y,
      vx = coords[c] - x,
      vy = coords[c + 1] - y
    const area = ux * vy - uy * vx
    if (Math.abs(area) < 0.012) continue
    const left = Math.max(0, Math.floor(Math.min(x, x + ux, x + vx))),
      right = Math.min(width - 1, Math.ceil(Math.max(x, x + ux, x + vx)))
    const top = Math.max(0, Math.floor(Math.min(y, y + uy, y + vy))),
      bottom = Math.min(height - 1, Math.ceil(Math.max(y, y + uy, y + vy)))
    for (let py = top; py <= bottom; py++)
      for (let px = left; px <= right; px++) {
        const dx = px + 0.5 - x,
          dy = py + 0.5 - y,
          u = (dx * vy - dy * vx) / area,
          v = (ux * dy - uy * dx) / area,
          w = 1 - u - v
        if (u < 0 || v < 0 || w < 0) continue
        const at = py * width + px,
          z = w * coords[a + 2] + u * coords[b + 2] + v * coords[c + 2]
        if (z <= depth[at]) continue
        depth[at] = z
        for (let k = 0; k < 3; k++)
          frame.data[at * 4 + k] =
            w * colors[a + k] + u * colors[b + k] + v * colors[c + k]
        frame.data[at * 4 + 3] = 255
      }
  }
  context.putImageData(frame, 0, 0)
}

export function forma(mount, signal) {
  mount.innerHTML = `<div class="form-studio"><div class="studio-view"><canvas aria-label="Prévia da forma tridimensional"></canvas></div><form class="studio-controls"><h3>Estúdio de formas</h3><p>Combine geometria, material e rotação. Exporte a imagem com fundo transparente.</p><label>Geometria<select name="shape"><option value="trevo">Trevo</option><option value="anel">Anel</option><option value="trama">Trama</option></select></label><label>Material<select name="material"><option value="cobre">Cobre</option><option value="prata">Prata</option><option value="azul">Azul</option></select></label><label>Rotação<input type="range" name="angle" min="-180" max="180" value="-12"></label><label>Inclinação<input type="range" name="tilt" min="-85" max="85" value="32"></label><button type="button" class="btn btn-blue" data-export>Baixar PNG</button></form></div>`
  const canvas = mount.querySelector('canvas'),
    form = mount.querySelector('form')
  const state = { ...initial }
  let tick = 0
  function update() {
    draw(canvas, state, 640, 520)
    tick = 0
  }
  form.oninput = () => {
    for (const key of Object.keys(initial))
      state[key] =
        typeof initial[key] === 'number'
          ? Number(form.elements[key].value)
          : form.elements[key].value
    if (!tick) tick = requestAnimationFrame(update)
  }
  update()
  form.querySelector('[data-export]').onclick = () => {
    const output = document.createElement('canvas')
    draw(output, state, 1440, 1200)
    output.toBlob((blob) => {
      if (!blob || signal.aborted) return
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'forma-' + state.shape + '-' + state.material + '.png'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1500)
    })
  }
  signal.addEventListener('abort', () => cancelAnimationFrame(tick), {
    once: true,
  })
}
