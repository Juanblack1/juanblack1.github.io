import { projects, experiments, profile } from './catalog.js?v=atelie-1'
import { icons, icon, fold, esc, copy } from './ui.js'
import { graphic } from './labs/graphics.js'

const filterNames = ['Todos', 'Aplicações', 'IA e automação', 'Ferramentas']
const catalog = document.querySelector('#catalog'),
  filters = document.querySelector('#filters'),
  search = document.querySelector('#search')
let category = 'Todos'

function projectCard(project, featured) {
  const action = featured
    ? '<span class="work-open">Abrir aplicativo ' + icon('upRight') + '</span>'
    : '<span class="row-open" aria-hidden="true">' + icon('upRight') + '</span>'
  const file = project.id === 'hellen' ? 'hellen-screen' : project.image
  return `<a class="project-card ${featured ? 'work-feature' : 'work-row'}" href="${project.official || '#projeto/' + project.id}" ${project.official ? 'target="_blank" rel="noopener"' : ''} aria-label="${project.official ? 'Abrir site oficial de' : 'Testar'} ${esc(project.name)}${project.official ? ' (nova aba)' : ''}"  style="--mat:${project.color}"><div class="work-picture"><img loading="lazy" src="./assets/${file}.webp" alt="" width="900" height="550"></div><div class="work-name"><span class="work-meta">${esc(featured ? project.group : project.tech)}</span><h3>${esc(project.name)}</h3></div><p class="work-desc">${esc(project.desc)}</p>${action}</a>`
}
function renderCatalog() {
  const term = fold(search.value.trim())
  const matches = projects.filter(
    (p) =>
      (category === 'Todos' || p.group === category) &&
      fold([p.name, p.repo, p.desc, p.tech, p.group].join(' ')).includes(term),
  )
  const showcase = !term && category === 'Todos'
  catalog.innerHTML = matches
    .map((p, i) => projectCard(p, showcase && i < 2))
    .join('')
  if (!matches.length)
    catalog.innerHTML =
      '<div class="empty"><h3>Nenhum projeto encontrado</h3><p>Tente outro termo ou escolha uma área diferente.</p><button class="ink-link" id="clear-search">Limpar filtros</button></div>'
  document.querySelector('#result-status').textContent =
    matches.length + ' de ' + projects.length + ' projetos exibidos.'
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
    renderCatalog()
    search.focus()
  }
})
function labVisual(p) {
  if (p.id === 'estudio-de-formas')
    return '<img src="./assets/forma-cobre.webp" alt="" width="180" height="180" loading="lazy">'
  if (p.id === 'atlas-de-rotas')
    return '<img src="./assets/atlas-small.webp" alt="" width="290" height="190" loading="lazy">'
  return graphic(p.id)
}
document.querySelector('#lab-cards').innerHTML = experiments
  .map(
    (p) =>
      `<a href="#projeto/${p.id}" class="lab-card experiment" aria-label="Testar ${esc(p.name)}"><div class="experiment-art art-${p.id}">${labVisual(p)}</div><div class="experiment-title"><h3>${esc(p.name)}</h3>${icon('upRight')}</div><p>${esc(p.desc)}</p></a>`,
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
  'estudio-de-formas': () => import('./labs/forma.js').then((m) => m.forma),
  'atlas-de-rotas': () => import('./labs/atlas.js').then((m) => m.atlas),
  'pulso-de-caixa': () => import('./labs/caixa.js').then((m) => m.caixa),
  'brief-de-produto': () => import('./labs/brief.js').then((m) => m.brief),
  picker: () => import('./labs/ferramentas.js').then((m) => m.picker),
  squadscli: () => import('./labs/ferramentas.js').then((m) => m.squads),
  pokemonplay: () => import('./labs/ferramentas.js').then((m) => m.pokemon),
  cinco: () => import('./labs/ferramentas.js').then((m) => m.cinco),
}
let activeId = null,
  controller = null,
  lastTrigger = null
async function selectView(p) {
  controller?.abort()
  controller = new AbortController()
  const { signal } = controller
  const area = body.querySelector('.demo-mount')
  area.replaceChildren()
  const source = p.embed || (p.url && p.id !== 'cinco' ? p.url : null)
  dialog.classList.toggle('app-player', Boolean(source))
  if (p.official) {
    area.innerHTML = `<div class="tool"><h3>${esc(p.name)}</h3><p>${esc(p.desc)}</p><a class="btn btn-blue" href="${esc(p.official)}" target="_blank" rel="noopener">Visitar site oficial ↗</a></div>`
    return
  }
  if (source) {
    const frame = document.createElement('iframe')
    frame.className = 'demo-frame'
    frame.title = p.name + ' · aplicativo'
    frame.allow = 'clipboard-write; microphone'
    frame.referrerPolicy = 'strict-origin-when-cross-origin'
    frame.src = source
    if (p.id === 'projectchat') {
      const invite = location.hash.match(
        /^#projeto\/projectchat\/convite\/([a-f0-9]{64}\.[a-f0-9-]{36})$/,
      )
      if (invite) frame.src = source + '#join=' + invite[1]
    }
    const loading = document.createElement('div')
    loading.className = 'app-loading'
    loading.setAttribute('role', 'status')
    loading.innerHTML =
      '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Abrindo ' +
      esc(p.name) +
      '…'
    frame.addEventListener('load', () => {
      loading.remove()
      try {
        frame.contentDocument?.addEventListener('keydown', (event) => {
          if (
            event.key === 'Escape' &&
            !event.defaultPrevented &&
            !frame.contentDocument.querySelector(
              'dialog[open], [aria-modal="true"]',
            )
          ) {
            event.preventDefault()
            close()
          }
        })
      } catch {
        /* The external application owns its keyboard events. */
      }
    })
    area.append(loading, frame)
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
    mount.querySelector('button').onclick = () => selectView(p)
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
    : profile + 'juanblack1.github.io/blob/main/' + p.source
  body.innerHTML = `<div class="player-tools"><span class="player-context">${esc(p.tech)}</span><div class="player-actions"><a class="btn btn-outline-secondary btn-sm" href="${p.official || repo}" target="_blank" rel="noopener">${p.official ? 'Site oficial ↗' : icon('github') + ' Código'}</a>${p.extra ? `<a class="btn btn-outline-secondary btn-sm" href="${p.extra[1]}" target="_blank" rel="noopener">Windows ↗</a>` : ''}<button type="button" class="btn btn-outline-secondary btn-sm" id="share-project">${icon('copy')} Copiar link</button></div><span class="sr-only" role="status" id="share-status"></span></div><div class="demo-mount"></div>`
  const shareStatus = body.querySelector('#share-status')
  body.querySelector('#share-project').onclick = async () => {
    const ok = await copy(new URL('#projeto/' + p.id, location.href).href)
    if (ok) {
      const button = body.querySelector('#share-project')
      button.textContent = 'Link copiado'
      setTimeout(() => {
        if (button.isConnected) button.innerHTML = icon('copy') + ' Copiar link'
      }, 2000)
    }
    shareStatus.textContent = ok
      ? 'Link copiado.'
      : 'Copie o endereço na barra do navegador.'
  }
  if (!dialog.open) dialog.showModal()
  document.body.classList.add('has-project')
  title.focus({ preventScroll: true })
  body.scrollTop = 0
  selectView(p)
}
function route() {
  const hash = location.hash.slice(1),
    p = all.find(
      (item) =>
        hash === 'projeto/' + item.id ||
        (item.id === 'projectchat' &&
          hash.startsWith('projeto/projectchat/convite/')),
    )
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
  const target = experiments.some((p) => p.id === activeId)
    ? 'laboratorio'
    : 'projetos'
  const origin = history.state?.fromPortfolio
  const trigger = lastTrigger
  history.replaceState(null, '', origin || '#' + target)
  route()
  if (trigger?.isConnected) trigger.scrollIntoView({ block: 'nearest' })
  else {
    const section = document.getElementById(target)
    const heading = section?.querySelector('h2')
    if (heading) {
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
    }
    section?.scrollIntoView()
  }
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
  history.pushState(
    { fromPortfolio: '#' + (link.closest('section[id]')?.id || 'inicio') },
    '',
    link.getAttribute('href'),
  )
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
