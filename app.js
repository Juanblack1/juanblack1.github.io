import { projects, experiments, profile } from './catalog.js'
import { icons, icon, fold, esc, copy } from './ui.js'
import { graphic } from './labs/graphics.js'

const filterNames = ['Todos', 'Aplicações', 'IA e automação', 'Ferramentas']
const catalog = document.querySelector('#catalog'),
  filters = document.querySelector('#filters'),
  search = document.querySelector('#search'),
  end = document.querySelector('#catalog-end')
let category = 'Todos',
  expanded = false
function renderCatalog() {
  const term = fold(search.value.trim())
  const matches = projects.filter(
    (p) =>
      (category === 'Todos' || p.group === category) &&
      fold([p.name, p.repo, p.desc, p.tech, p.group].join(' ')).includes(term),
  )
  const limit = expanded || term || category !== 'Todos' ? matches.length : 3,
    visible = matches.slice(0, limit)
  catalog.innerHTML = visible
    .map(
      (p) =>
        `<a class="project-card" href="#projeto/${p.id}" aria-label="Testar ${esc(p.name)}"><div class="card-visual" style="--card-bg:${p.color}"><img src="./assets/${p.id === 'hellen' ? 'hellen-screen' : p.image}.webp" alt="" width="820" height="540" loading="lazy"></div><div class="card-copy"><span class="mono">${p.tech}</span><h3>${p.name}</h3><p>${p.desc}</p><span class="card-link">Testar projeto ${icon('arrow')}</span></div></a>`,
    )
    .join('')
  if (!matches.length)
    catalog.innerHTML =
      '<div class="empty"><h3>Nenhum projeto encontrado</h3><p>Tente outro nome, tecnologia ou área.</p><button class="btn btn-light" id="clear-search">Limpar filtros</button></div>'
  end.innerHTML =
    category === 'Todos' && !term
      ? `<button class="btn btn-light" id="expand-catalog" aria-expanded="${expanded}" aria-controls="catalog">${expanded ? 'Mostrar destaques' : 'Ver todos os ' + projects.length + ' projetos'} ${icon(expanded ? 'up' : 'down')}</button>`
      : ''
  document.querySelector('#result-status').textContent =
    visible.length + ' de ' + matches.length + ' projetos exibidos.'
  filters
    .querySelectorAll('button')
    .forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.group === category)),
    )
}
filters.innerHTML = filterNames
  .map(
    (g) =>
      `<button type="button" class="filter" data-group="${g}">${g}</button>`,
  )
  .join('')
filters.onclick = (e) => {
  const b = e.target.closest('[data-group]')
  if (b) {
    category = b.dataset.group
    renderCatalog()
  }
}
search.oninput = renderCatalog
catalog.addEventListener('click', (e) => {
  if (e.target.closest('#clear-search')) {
    category = 'Todos'
    search.value = ''
    expanded = false
    renderCatalog()
    search.focus()
  }
})
end.onclick = () => {
  const before = expanded
  expanded = !expanded
  renderCatalog()
  if (before) {
    filters.querySelector('button').focus()
    filters.scrollIntoView({ block: 'center' })
  } else {
    catalog.children[3]?.focus()
  }
}
document.querySelector('#lab-cards').innerHTML = experiments
  .map(
    (p) =>
      `<a href="#projeto/${p.id}" class="lab-card" aria-label="Testar ${p.name}"><div class="lab-graphic">${graphic(p.id)}</div><div class="lab-body"><span class="mono">${p.tech}</span><h3>${p.name}</h3><p>${p.desc}</p><span class="card-link">Abrir ferramenta ${icon('arrow')}</span></div></a>`,
  )
  .join('')
icons()
renderCatalog()

const menu = document.querySelector('#toggle-menu'),
  nav = document.querySelector('#topnav')
function toggleMenu(open) {
  menu.setAttribute('aria-expanded', String(open))
  menu.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu')
  menu.innerHTML = icon(open ? 'close' : 'menu')
  nav.classList.toggle('open', open)
}
menu.onclick = () => toggleMenu(menu.getAttribute('aria-expanded') === 'false')
nav.onclick = () => toggleMenu(false)
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    toggleMenu(false)
    menu.focus()
  }
})
document.addEventListener('click', (e) => {
  if (
    nav.classList.contains('open') &&
    !e.composedPath().includes(menu) &&
    !e.composedPath().includes(nav)
  )
    toggleMenu(false)
})
document.querySelector('.copy-email').onclick = async (e) => {
  const ok = await copy('veronezjuan@gmail.com'),
    button = document.querySelector('.copy-email')
  document.querySelector('#copy-status').textContent = ok
    ? 'E-mail copiado.'
    : 'Selecione o endereço para copiá-lo.'
  button.innerHTML = icon(ok ? 'check' : 'copy')
  setTimeout(() => (button.innerHTML = icon('copy')), 1700)
}

const dialog = document.querySelector('#workspace'),
  body = document.querySelector('#demo-content'),
  title = document.querySelector('#demo-title')
const all = [...projects, ...experiments],
  pageTitle = document.title
const apps = {
  'atlas-de-rotas': () => import('./labs/atlas.js').then((m) => m.atlas),
  'pulso-de-caixa': () => import('./labs/caixa.js').then((m) => m.caixa),
  'brief-de-produto': () => import('./labs/brief.js').then((m) => m.brief),
  'motoboy-manager': () =>
    import('./labs/aplicacoes.js').then((m) => m.motoboy),
  lumikids: () => import('./labs/aplicacoes.js').then((m) => m.lumikids),
  agentops: () => import('./labs/aplicacoes.js').then((m) => m.agentops),
  projectchat: () => import('./labs/aplicacoes.js').then((m) => m.projectchat),
  chamados: () => import('./labs/aplicacoes.js').then((m) => m.chamados),
  hellen: () => import('./labs/aplicacoes.js').then((m) => m.hellen),
  picker: () => import('./labs/ferramentas.js').then((m) => m.picker),
  squadscli: () => import('./labs/ferramentas.js').then((m) => m.squads),
  pokemonplay: () => import('./labs/ferramentas.js').then((m) => m.pokemon),
  cinco: () => import('./labs/ferramentas.js').then((m) => m.cinco),
}
let activeId = null,
  controller = null,
  lastTrigger = null
async function selectView(p, view) {
  controller?.abort()
  controller = new AbortController()
  const { signal } = controller
  body
    .querySelectorAll('[data-view]')
    .forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.view === view)),
    )
  const area = body.querySelector('.demo-mount')
  area.replaceChildren()
  if (view === 'original') {
    area.innerHTML = `<p class="frame-hint">Aplicação hospedada pelo projeto. Se o navegador restringir o login incorporado, use “Abrir site original”.</p><iframe class="demo-frame" title="${esc(p.name)} — aplicação publicada" src="${p.url}" referrerpolicy="strict-origin-when-cross-origin"></iframe>`
    return
  }
  const mount = document.createElement('div')
  mount.className = 'demo-body'
  area.append(mount)
  mount.innerHTML = '<p class="help" role="status">Abrindo a experiência…</p>'
  try {
    const render = await apps[p.id]()
    if (!signal.aborted) await render(mount, signal)
  } catch (error) {
    if (signal.aborted) return
    mount.innerHTML =
      '<div class="tool"><h3>Não foi possível carregar esta experiência</h3><p>Confira sua conexão e tente abrir o projeto novamente.</p><button class="btn btn-blue" id="retry-demo">Tentar novamente</button></div>'
    mount.querySelector('button').onclick = () => selectView(p, view)
  }
}
function open(p) {
  if (activeId === p.id && dialog.open) return
  activeId = p.id
  document.title = p.name + ' — Juan Veronez'
  title.textContent = p.name
  document.querySelector('#demo-kind').textContent = p.mode
  const repo = p.repo
      ? profile + p.repo
      : profile + 'juanblack1.github.io/blob/main/' + p.source,
    embed = p.url && !p.noFrame && p.id !== 'cinco'
  const notes = {
    squadscli:
      'Esta versão executa o leitor de artefatos da CLI no navegador. A orquestração completa está no repositório.',
    picker:
      'O modo de teste usa o formatador original com os elementos desta página. A extensão completa está no repositório.',
    pokemonplay:
      'Explore a Pokédex no navegador. O launcher e as integrações com emuladores são aplicativos de Windows.',
    projectchat:
      'A conversa de teste usa dois perfis locais. O site original oferece autenticação e mensagens entre contas.',
    chamados:
      'A demonstração usa uma fila local. A aplicação original reúne os perfis de solicitante, analista e administrador.',
    agentops:
      'A consulta demonstrativa usa três artigos locais e revisão humana. A aplicação original reúne os agentes e as integrações da plataforma.',
  }
  body.innerHTML = `<div class="demo-intro"><p>${notes[p.id] || p.desc}</p><div class="demo-links"><a href="${repo}" target="_blank" rel="noopener">${icon('github')} Ver código</a>${p.url ? `<a href="${p.url}" target="_blank" rel="noopener">Abrir site original ${icon('upRight', true)}</a>` : ''}${p.extra ? `<a href="${p.extra[1]}" target="_blank" rel="noopener">${p.extra[0]} ${icon('upRight', true)}</a>` : ''}<button type="button" id="share-project">${icon('copy')} Copiar link</button><span class="status" role="status" id="share-status"></span></div></div>${embed ? '<div class="demo-tabs" role="group" aria-label="Versão do projeto"><button data-view="quick">Teste rápido</button><button data-view="original">Aplicação original</button></div>' : ''}<div class="demo-mount"></div>`
  body
    .querySelectorAll('[data-view]')
    .forEach((b) => (b.onclick = () => selectView(p, b.dataset.view)))
  const shareStatus = body.querySelector('#share-status')
  body.querySelector('#share-project').onclick = async () => {
    const ok = await copy(location.href)
    shareStatus.textContent = ok
      ? 'Link copiado.'
      : 'Copie o endereço na barra do navegador.'
  }
  if (!dialog.open) dialog.showModal()
  document.body.classList.add('has-project')
  title.focus({ preventScroll: true })
  body.scrollTop = 0
  selectView(p, 'quick')
}
function route() {
  const hash = location.hash.slice(1),
    p = all.find((item) => hash === 'projeto/' + item.id)
  if (p) {
    open(p)
    return
  }
  if (dialog.open) {
    controller?.abort()
    dialog.close()
    body.replaceChildren()
    activeId = null
    document.title = pageTitle
    document.body.classList.remove('has-project')
    if (lastTrigger?.isConnected) lastTrigger.focus({ preventScroll: true })
    lastTrigger = null
  }
}
function close() {
  if (history.state?.portfolioDialog) {
    history.back()
    return
  }
  const target = experiments.some((p) => p.id === activeId)
    ? 'laboratorio'
    : 'projetos'
  history.replaceState(null, '', '#' + target)
  route()
  document.querySelector('#' + target)?.scrollIntoView()
}
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="#projeto/"]')
  if (
    !link ||
    e.defaultPrevented ||
    e.ctrlKey ||
    e.metaKey ||
    e.shiftKey ||
    e.altKey ||
    e.button !== 0
  )
    return
  e.preventDefault()
  lastTrigger = link
  history.pushState({ portfolioDialog: true }, '', link.getAttribute('href'))
  route()
})
dialog.addEventListener('cancel', (e) => {
  e.preventDefault()
  close()
})
document.querySelector('#close-project').onclick = close
document
  .querySelector('#close-project')
  .setAttribute('aria-label', 'Voltar ao portfólio')
window.addEventListener('hashchange', route)
window.addEventListener('popstate', route)
route()
