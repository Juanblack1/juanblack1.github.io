import { copy, download, esc, fold, num } from '../ui.js'
import {
  extractMarkdownSection,
  parseTaskBlock,
  splitTaskBlocks,
} from '../vendor/squads.js'
import {
  createMarkdown,
  DEFAULT_STYLE_PROPERTIES,
  detectDevice,
} from '../vendor/picker.js'

const initialTasks = `## Tarefas

### Criar formulário de pedido
- Owner: Frontend
- Dominio: interface
- Complexidade: media
- Entregaveis: formulário acessível, validação
- Testes e evidencias: enviar pedido válido

### Publicar rota de consulta
- Owner: Backend
- Dominio: API
- Complexidade: baixa
- Dependencias: criar contrato
- Entregaveis: endpoint de consulta
- Testes e evidencias: resposta com protocolo`
export function squads(slot) {
  slot.innerHTML = `<div class="tool"><div class="tool-grid"><form><h3>Leitor de tarefas da CLI</h3><p class="help">Edite um plano em Markdown. O módulo original de artefatos lê os cartões e extrai os responsáveis e as dependências.</p><label class="field"><span>Plano em Markdown</span><textarea name="plan" rows="13" maxlength="22000" required></textarea></label><button class="btn btn-blue">Ler plano</button></form><div class="output" id="task-cards" aria-live="polite"></div></div></div>`
  const form = slot.querySelector('form'),
    out = slot.querySelector('#task-cards')
  form.plan.value = initialTasks
  let cards = []
  function run() {
    const raw = form.plan.value,
      section =
        extractMarkdownSection(raw, 'Tarefas') ||
        extractMarkdownSection(raw, 'Tasks') ||
        raw
    cards = splitTaskBlocks(section).map(parseTaskBlock)
    if (!cards.length) {
      out.innerHTML =
        '<h3>Nenhuma tarefa encontrada</h3><p class="help">Use um título iniciado por ### para cada tarefa. Na linha seguinte, use “- Owner: Equipe”.</p>'
      return
    }
    out.innerHTML = `<span class="badge">${cards.length} ${cards.length === 1 ? 'tarefa lida' : 'tarefas lidas'}</span>${cards.map((c) => `<h4>${esc(c.title)}</h4><p>${esc(c.owner)} · ${esc(c.domain)}</p><p class="help">Entregáveis: ${esc(c.deliverables.join(', ') || 'sem registro')}<br>Dependências: ${esc(c.dependencies.join(', ') || 'nenhuma')}</p>`).join('')}<button class="btn btn-light" id="task-download">Exportar JSON</button>`
    out.querySelector('#task-download').onclick = () =>
      download(
        'squad-tarefas.json',
        JSON.stringify(cards, null, 2),
        'application/json',
      )
  }
  form.onsubmit = (e) => {
    e.preventDefault()
    run()
  }
  run()
}

export function picker(slot) {
  slot.innerHTML = `<div class="tool"><div class="tool-grid"><div><h3>Inspetor de interface</h3><p class="help">Selecione o título, a etiqueta ou o botão da amostra. O formatador da extensão prepara o contexto a partir do DOM desta página.</p><div class="picker-scene"><button class="sample-tag" data-pick>Design de produto</button><button class="sample-title" data-pick>Painel de pedidos</button><p>Consulte solicitações e acompanhe o trabalho da equipe.</p><button class="sample-button" data-pick>Abrir painel</button></div></div><div class="output"><h3>Contexto selecionado</h3><div id="selection-summary" aria-live="polite"></div><details><summary>Ver Markdown completo</summary><pre class="code" id="selection-output"></pre></details><div class="button-row"><button class="btn btn-blue" id="copy-selection">Copiar contexto</button><button class="btn btn-light" id="save-selection">Baixar Markdown</button></div><p class="status" role="status" id="selection-status"></p></div></div></div>`
  let markdown = ''
  function select(item) {
    const box = item.getBoundingClientRect(),
      style = getComputedStyle(item),
      selector = '.picker-scene .' + item.classList[0]
    const context = {
      sourceHierarchy: [],
      page: {
        pathname: location.pathname + location.hash,
        url: location.href,
        title: document.title,
        origin: location.origin,
      },
      viewport: {
        width: innerWidth,
        height: innerHeight,
        device: detectDevice(innerWidth),
        scrollX,
        scrollY,
      },
      element: {
        selector,
        tagName: item.tagName.toLowerCase(),
        className: item.className,
        text: item.textContent.trim(),
        outerHTML: item.outerHTML,
      },
      rect: box.toJSON(),
      styles: Object.fromEntries(
        DEFAULT_STYLE_PROPERTIES.map((p) => [p, style.getPropertyValue(p)]),
      ),
    }
    markdown = createMarkdown(context).replace(
      'Captura completa disponível em `.ai-picker/latest-selection.json`.',
      'Captura realizada no portfólio interativo.',
    )
    slot
      .querySelectorAll('[data-pick]')
      .forEach((b) => b.setAttribute('aria-pressed', String(b === item)))
    slot.querySelector('#selection-summary').innerHTML =
      `<p><b>${esc(item.textContent)}</b></p><code>${esc(selector)}</code><p class="help">${Math.round(box.width)} × ${Math.round(box.height)} px · fonte de ${esc(style.fontSize)}</p>`
    slot.querySelector('#selection-output').textContent = markdown
    slot.querySelector('#selection-status').textContent = ''
  }
  slot.onclick = async (e) => {
    const item = e.target.closest('[data-pick]')
    if (item) {
      select(item)
      return
    }
    if (e.target.id === 'save-selection')
      download(
        'contexto-do-elemento.md',
        markdown,
        'text/markdown;charset=utf-8',
      )
    if (e.target.id === 'copy-selection')
      slot.querySelector('#selection-status').textContent = (await copy(
        markdown,
      ))
        ? 'Contexto copiado.'
        : 'Use Baixar Markdown para salvar o contexto.'
  }
  select(slot.querySelector('.sample-title'))
}

const types = [
  '',
  'Normal',
  'Lutador',
  'Voador',
  'Veneno',
  'Terra',
  'Pedra',
  'Inseto',
  'Fantasma',
  'Aço',
  'Fogo',
  'Água',
  'Planta',
  'Elétrico',
  'Psíquico',
  'Gelo',
  'Dragão',
  'Sombrio',
  'Fada',
]
const stats = ['HP', 'Ataque', 'Defesa', 'Atq. esp.', 'Def. esp.', 'Velocidade']
let dexData
export async function pokemon(slot, signal) {
  if (!dexData) {
    const response = await fetch('./labs/dex.json', { signal })
    if (!response.ok) throw new Error('Catálogo indisponível')
    dexData = await response.json()
  }
  if (signal.aborted) return
  slot.innerHTML = `<div class="tool"><div class="tool-grid"><div><h3>PokéPlayDex</h3><p class="help">Pesquise entre ${num(dexData.length, 0)} espécies do catálogo integrado ao Pokémon Play. Os atributos são das formas padrão.</p><label class="field"><span>Nome ou número da espécie</span><input type="search" id="dex-search" placeholder="Pikachu ou 25"></label><label class="field"><span>Filtrar por tipo</span><select id="dex-type"><option value="0">Todos os tipos</option>${types
    .slice(1)
    .map((t, i) => `<option value="${i + 1}">${t}</option>`)
    .join(
      '',
    )}</select></label><p class="help" id="dex-count" role="status"></p><ul class="dex-list" aria-label="Espécies encontradas"></ul><button type="button" class="inline-link" id="dex-more">Mostrar mais espécies</button></div><div class="output" id="species" aria-live="polite"></div></div></div>`
  let limit = 25,
    selected = 25
  const search = slot.querySelector('#dex-search'),
    filter = slot.querySelector('#dex-type'),
    list = slot.querySelector('.dex-list'),
    species = slot.querySelector('#species'),
    more = slot.querySelector('#dex-more')
  function detail(p) {
    if (!p) {
      species.innerHTML =
        '<h3>Nenhuma espécie encontrada</h3><p>Altere a busca ou selecione outro tipo.</p>'
      return
    }
    species.innerHTML = `<span class="badge">Pokédex #${String(p.id).padStart(3, '0')} · Geração ${p.gen}</span><h3 style="margin-top:14px">${esc(p.name)}</h3><div class="chips">${p.types.map((t) => `<span class="chip">${esc(types[t])}</span>`).join('')}</div><div class="stats-row"><div class="stat"><small>Altura</small><strong>${num(p.height / 10)} m</strong></div><div class="stat"><small>Peso</small><strong>${num(p.mass / 10)} kg</strong></div></div><h4>Atributos base</h4><div class="dex-stats">${p.stats.map((v, i) => `<div><span>${stats[i]}</span><progress aria-label="${stats[i]}" max="255" value="${v}"></progress><b>${v}</b></div>`).join('')}</div>`
  }
  function render() {
    const q = fold(search.value.trim().replace(/^#/, '')),
      type = +filter.value
    const matches = dexData.filter(
      (p) =>
        (!type || p.types.includes(type)) &&
        (!q ||
          fold(p.name).includes(q) ||
          (/^\d+$/.test(q) && p.id === Number(q))),
    )
    const visible = matches.slice(0, limit)
    if (!visible.some((p) => p.id === selected)) selected = visible[0]?.id
    slot.querySelector('#dex-count').textContent =
      matches.length +
      ' ' +
      (matches.length === 1 ? 'espécie encontrada' : 'espécies encontradas')
    list.innerHTML = visible
      .map(
        (p) =>
          `<li><button data-id="${p.id}" aria-pressed="${p.id === selected}">#${p.id} · ${esc(p.name)}</button></li>`,
      )
      .join('')
    more.hidden = matches.length <= limit
    detail(visible.find((p) => p.id === selected))
  }
  search.oninput = filter.onchange = () => {
    limit = 25
    render()
  }
  more.onclick = () => {
    limit += 35
    render()
  }
  list.onclick = (e) => {
    const b = e.target.closest('[data-id]')
    if (b) {
      selected = +b.dataset.id
      list
        .querySelectorAll('button')
        .forEach((el) =>
          el.setAttribute('aria-pressed', String(+el.dataset.id === selected)),
        )
      detail(dexData.find((p) => p.id === selected))
    }
  }
  render()
}

const modules = [
  ['focus', 'Foco'],
  ['budget', 'Finanças'],
  ['github', 'GitHub'],
  ['csv', 'CSV'],
  ['logs', 'Logs'],
]
export function cinco(slot) {
  slot.innerHTML = `<div class="module-links" role="group" aria-label="Módulos do Five Projects Lab">${modules.map(([id, label], i) => `<button class="choice" data-module="${id}" aria-pressed="${i === 0}">${label}</button>`).join('')}</div><iframe class="demo-frame" title="Five Projects Lab, aplicação original" allow="clipboard-write" src="./vendor/cinco/index.html#focus"></iframe>`
  const frame = slot.querySelector('iframe')
  slot.onclick = (e) => {
    const b = e.target.closest('[data-module]')
    if (b) {
      frame.src = './vendor/cinco/index.html#' + b.dataset.module
      slot
        .querySelectorAll('[data-module]')
        .forEach((el) => el.setAttribute('aria-pressed', String(el === b)))
    }
  }
}
