import { download, num } from '../ui.js'

const columns = [38, 101, 162, 225, 296, 366, 433],
  rows = [38, 92, 148, 207, 262]
const nodes = rows.flatMap((y, r) =>
  columns.map((x, c) => [x + (r % 2) * 6, y + (c % 3) * 3]),
)
const closed = new Set([
  '2:9',
  '8:9',
  '11:18',
  '16:23',
  '24:25',
  '25:32',
  '27:34',
  '20:27',
])
const roads = []
for (let i = 0; i < nodes.length; i++) {
  if (i % 7 < 6 && !closed.has(i + ':' + (i + 1))) roads.push([i, i + 1])
  if (i < 28 && !closed.has(i + ':' + (i + 7))) roads.push([i, i + 7])
}
const stops = [
  { id: 'mercado', name: 'Mercado', node: 5 },
  { id: 'oficina', name: 'Oficina', node: 22 },
  { id: 'biblioteca', name: 'Biblioteca', node: 33 },
  { id: 'estacao', name: 'Estação', node: 9 },
  { id: 'escola', name: 'Escola', node: 13 },
  { id: 'parque', name: 'Parque', node: 28 },
]
const depot = 14,
  lookup = new Map(stops.map((s) => [s.id, s])),
  adjacency = nodes.map(() => [])
for (const [a, b] of roads) {
  const weight = Math.round(
    Math.hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1]) * 5,
  )
  adjacency[a].push([b, weight])
  adjacency[b].push([a, weight])
}
function shortest(start, end) {
  const dist = nodes.map(() => Infinity),
    prev = nodes.map(() => -1),
    visited = new Set()
  dist[start] = 0
  while (visited.size < nodes.length) {
    let current = -1
    for (let i = 0; i < nodes.length; i++)
      if (!visited.has(i) && (current < 0 || dist[i] < dist[current]))
        current = i
    if (current === end) break
    visited.add(current)
    for (const [next, w] of adjacency[current]) {
      if (dist[current] + w < dist[next]) {
        dist[next] = dist[current] + w
        prev[next] = current
      }
    }
  }
  const path = [end]
  while (path[0] !== start) path.unshift(prev[path[0]])
  return { distance: dist[end], path }
}
const places = [depot, ...stops.map((s) => s.node)]
const legs = new Map(
  places.flatMap((a) => places.map((b) => [a + ':' + b, shortest(a, b)])),
)
function tour(ids) {
  const points = [depot, ...ids.map((id) => lookup.get(id).node), depot]
  let distance = 0
  const path = [depot],
    segments = []
  for (let i = 1; i < points.length; i++) {
    const leg = legs.get(points[i - 1] + ':' + points[i])
    distance += leg.distance
    path.push(...leg.path.slice(1))
    segments.push(leg.distance)
  }
  return { distance, path, segments, ids: [...ids] }
}
function optimize(ids) {
  let best = tour(ids)
  function visit(prefix, rest) {
    if (rest.length === 0) {
      const candidate = tour(prefix)
      if (candidate.distance < best.distance) best = candidate
      return
    }
    for (const id of rest)
      visit(
        [...prefix, id],
        rest.filter((v) => v !== id),
      )
  }
  visit([], ids)
  return best
}
function mapView(trip) {
  const points = trip.path.map((i) => nodes[i].join(',')).join(' ')
  const squares = rows
    .slice(0, -1)
    .flatMap((y, r) =>
      columns.slice(0, -1).map((x, c) => {
        const col = ['#3450bd', '#2b47b6', '#4059c0'][(r + c) % 3]
        return `<rect x="${x + 12}" y="${y + 15}" width="38" height="29" rx="4" fill="${col}"/><rect x="${x + 16}" y="${y + 18}" width="16" height="9" rx="1.5" fill="#5369c9"/>`
      }),
    )
    .join('')
  const lines = roads
    .map(
      ([a, b]) =>
        `<path d="M${nodes[a]}L${nodes[b]}" fill="none" stroke="#8391d4" stroke-opacity=".67" stroke-width="3"/>`,
    )
    .join('')
  const markers = trip.ids
    .map((id, i) => {
      const [x, y] = nodes[lookup.get(id).node]
      return `<circle cx="${x}" cy="${y}" r="10" fill="#fff4df" stroke="#d9591c" stroke-width="2"/><text x="${x}" y="${y + 4}" text-anchor="middle" fill="#30251e" font-size="11" font-family="Arial" font-weight="700">${i + 1}</text>`
    })
    .join('')
  const [x, y] = nodes[depot]
  return `<svg data-testid="route-map" role="img" aria-label="Mapa da rota com ${trip.ids.length} paradas e retorno ao depósito" viewBox="0 0 475 303" class="plot"><rect width="475" height="303" fill="#19359e"/>${squares}${lines}<polyline points="${points}" fill="none" stroke="#ff9b4e" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>${markers}<rect x="${x - 8}" y="${y - 8}" width="16" height="16" rx="3" fill="#fff" stroke="#1b286b" stroke-width="3"/><text x="${x}" y="${y + 3.7}" text-anchor="middle" fill="#14276e" font-family="Arial" font-weight="700" font-size="10">D</text></svg>`
}
const distanceLabel = (meters) => num(meters / 1000, 2) + ' km'
export function atlas(slot) {
  let selected = ['mercado', 'oficina', 'biblioteca', 'estacao'],
    best = false
  slot.innerHTML = `<div class="tool"><div class="tool-grid"><div><h3>Planeje as entregas</h3><p class="help">Marque as paradas na ordem de visita. O percurso começa e termina no depósito D.</p><fieldset><legend>Paradas disponíveis</legend>${stops.map((s) => `<label class="check-row"><input type="checkbox" value="${s.id}" ${selected.includes(s.id) ? 'checked' : ''}> ${s.name}</label>`).join('')}</fieldset><div class="button-row"><button class="btn btn-blue" data-act="opt">Otimizar rota</button><button class="btn btn-light" data-act="reset">Restaurar</button></div><p class="help" style="margin-top:14px">Malha urbana simulada. O cálculo compara todas as ordens possíveis usando a distância pelas ruas.</p></div><div><div class="route-map" id="route-map"></div><div id="route-results" class="output" aria-live="polite"></div><div class="button-row"><button class="btn btn-light" data-act="csv">Exportar percurso</button></div></div></div></div>`
  function render() {
    const initial = tour(selected),
      trip = best ? optimize(selected) : initial
    slot.querySelector('#route-map').innerHTML = mapView(trip)
    const saved = initial.distance - trip.distance
    slot.querySelector('#route-results').innerHTML =
      `<h3>${best ? 'Rota otimizada' : 'Ordem de visita'}</h3><div class="stats-row"><div class="stat"><small>Distância total</small><strong>${distanceLabel(trip.distance)}</strong></div><div class="stat"><small>${best ? 'Distância poupada' : 'Paradas'}</small><strong>${best ? distanceLabel(saved) : selected.length}</strong></div></div><p class="help">${trip.ids.length ? ['Depósito', ...trip.ids.map((i) => lookup.get(i).name), 'Depósito'].join(' → ') : 'Selecione uma parada para traçar o percurso.'}</p>${best ? `<p class="status">${saved ? 'Trajeto reduzido em ' + num((100 * saved) / initial.distance) + '%.' : 'A ordem escolhida já tem a menor distância.'}</p>` : ''}`
    slot.querySelector('[data-act=opt]').disabled = selected.length < 2
    slot.querySelector('[data-act=csv]').disabled = selected.length === 0
    return trip
  }
  slot.onchange = (e) => {
    if (e.target.type !== 'checkbox') return
    const id = e.target.value
    selected = e.target.checked
      ? [...selected, id]
      : selected.filter((i) => i !== id)
    best = false
    render()
  }
  slot.onclick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act
    if (act === 'opt') {
      best = true
      render()
    }
    if (act === 'reset') {
      selected = ['mercado', 'oficina', 'biblioteca', 'estacao']
      best = false
      slot
        .querySelectorAll('input')
        .forEach((el) => (el.checked = selected.includes(el.value)))
      render()
    }
    if (act === 'csv') {
      const trip = render(),
        names = [
          'Depósito',
          ...trip.ids.map((i) => lookup.get(i).name),
          'Depósito',
        ]
      download(
        'atlas-percurso.csv',
        '\uFEFFOrigem;Destino;Distância (m)\r\n' +
          trip.segments
            .map((s, i) => [names[i], names[i + 1], s].join(';'))
            .join('\r\n'),
        'text/csv;charset=utf-8',
      )
    }
  }
  render()
}
