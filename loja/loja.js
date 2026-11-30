import { mergeSelection, mountPageTool } from './page-tools.js'
import { read, save, request, visitorState, ink } from './client.js?v=studio4'
import { priceTotals } from './pricing.js'
import { renderFrontend, renderShopPage } from './frontend.js?v=flow4'
const $ = (s) => document.querySelector(s)
const money = (n) =>
  (n / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const safe = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  )
function stored(key, initial) {
  try {
    return JSON.parse(read(key)) ?? initial
  } catch {
    return initial
  }
}
let token = read('visitor') || '',
  catalog = [],
  items = {},
  cart = stored('cart', {}),
  category = 'Todos',
  query = ''
let coupon = read('coupon') || '',
  delivery = read('delivery') || 'retirada',
  payment = 'aprovar',
  orderKey = read('orderKey') || ''
let snapshot = { stock: {}, orders: [], quota: null, history: [] },
  ready,
  pending = false,
  asking = false
const chat = $('#assistant'),
  detail = $('#product-detail')
function announce(message) {
  const node = $('#notice')
  node.textContent = message
  node.className = message ? 'notice-live' : ''
}
async function api(route, body) {
  try {
    return await request(route, body, token)
  } catch (e) {
    if (e.status === 401) ready = null
    throw e
  }
}
async function connect() {
  const session = await visitorState()
  token = session.token
  snapshot = session.state
  if (session.renewed) {
    cart = {}
    save('cart', '{}')
    invalidate()
  }
  if (snapshot.shop) applyShop(snapshot.shop)
  showView()
}
function ensure() {
  if (!ready)
    ready = connect().catch((e) => {
      ready = null
      throw e
    })
  return ready
}
function invalidate() {
  orderKey = ''
  save('orderKey', '')
}
function currentLines() {
  return Object.entries(cart)
    .filter(([id, q]) => items[id] && Number.isInteger(q) && q > 0)
    .map(([id, qty]) => ({ id, qty }))
}
function available(id) {
  return snapshot.stock[id] ?? items[id].stock
}
function change(id, step) {
  if (pending) return
  if (step > 0 && (cart[id] || 0) >= available(id)) {
    announce('Você já adicionou todo o estoque disponível deste produto.')
    return
  }
  const qty = Math.max(0, (cart[id] || 0) + step)
  if (qty) cart[id] = qty
  else delete cart[id]
  save('cart', JSON.stringify(cart))
  invalidate()
  paint()
  announce(
    step > 0
      ? items[id].name + ' adicionado à sacola.'
      : 'Quantidade atualizada.',
  )
}
function designRoute() {
  const hash = location.hash.slice(1)
  if (
    hash.startsWith('produto/') &&
    settings.pages?.product &&
    items[hash.slice('produto/'.length)]?.visible
  )
    return 'product'
  if (hash === 'sacola' && settings.pages?.cart) return 'cart'
  if (hash === 'checkout' && settings.pages?.checkout) return 'checkout'
  return null
}
function view() {
  if (designRoute()) return 'designed'
  if (location.hash === '#checkout') return 'sacola'

  return ['sacola', 'pedidos'].includes(location.hash.slice(1))
    ? location.hash.slice(1)
    : 'vitrine'
}
function showView() {
  const id = view()
  for (const node of document.querySelectorAll('.view'))
    node.hidden = node.id !== id
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === '#' + id) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
  }
  window.scrollTo(0, 0)
  paint()
}
let settings = {
  coupon: 'ORBITA10',
  percent: 10,
  shipping: true,
  pickup: true,
  freight: 1490,
  freeFrom: 25000,
}
function applyShop(shop) {
  const cfg = shop.config
  settings = cfg
  catalog = cfg.products.filter((p) => p.visible)
  items = Object.fromEntries(cfg.products.map((p) => [p.id, p]))
  for (const key of Object.keys(cart))
    if (!items[key]?.visible) delete cart[key]
  if (!cfg.pickup) delivery = 'entrega'
  if (!cfg.shipping) delivery = 'retirada'
  $('#filters').innerHTML = [
    'Todos',
    ...new Set(catalog.map((p) => p.category)),
  ]
    .map((c) => `<button data-cat="${safe(c)}">${safe(c)}</button>`)
    .join('')
  const generated = $('#generated-view')
  generated.hidden = !cfg.frontend
  for (const section of $('#vitrine').children)
    if (section !== generated) section.hidden = !!cfg.frontend
  if (cfg.frontend) renderFrontend(generated, cfg, shopAction)
  if (!shop.version) return
  document.title = cfg.brand + ' · Homologação'
  document.body.classList.add('custom-store')
  for (const [k, v] of Object.entries({
    '--shop-accent': cfg.accent,
    '--shop-bg': cfg.background,
    '--shop-ink': ink(cfg.accent),
    '--shop-bg-ink': ink(cfg.background),
  }))
    document.body.style.setProperty(k, v)
  $('.brand').textContent = cfg.brand
  $('.hero h1').textContent = cfg.headline
  $('.hero-copy > p:not(.overline)').textContent = cfg.description
  $('footer span').textContent = cfg.brand + ' · VJHTECH'
  const feature = items[cfg.featured],
    pic = $('.hero-photo img')
  pic.src = './imagens/' + feature.photo + '.webp'
  pic.alt = feature.name
  $('.hero-photo > span').textContent = feature.name
  $('#products').classList.toggle('list-layout', cfg.layout === 'lista')
}
function filterProducts() {
  const norm = (v) =>
    v
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
  const visible = catalog.filter(
    (p) =>
      (category === 'Todos' || p.category === category) &&
      norm(p.name + ' ' + p.description).includes(norm(query.trim())),
  )
  $('#item-count').textContent =
    visible.length + (visible.length === 1 ? ' produto' : ' produtos')
  $('#products').innerHTML =
    visible
      .map(
        (p) =>
          `<article class="product"><button class="product-photo" type="button" data-detail="${p.id}" aria-label="Detalhes de ${safe(p.name)}"><img loading="lazy" width="512" height="512" src="./imagens/${p.photo || p.id}.webp" alt="${safe(p.name)}"></button><div class="product-body"><small>${safe(p.category)}</small><h3>${safe(p.name)}</h3><div class="split"><strong>${money(p.price)}</strong><button class="add" data-add="${p.id}" aria-label="Adicionar ${safe(p.name)}" ${(cart[p.id] || 0) >= available(p.id) ? 'disabled' : ''}>+</button></div></div></article>`,
      )
      .join('') || '<p class="empty">Nenhum produto combina com essa busca.</p>'
  for (const b of $('#filters').children)
    b.setAttribute('aria-pressed', String(b.dataset.cat === category))
}
async function showDetail(id) {
  if (!snapshot.shop) {
    try { await ensure() } catch (error) { announce(error.message); return }
  }
  if (!items[id]?.visible) return
  if (settings.pages?.product) {
    location.hash = 'produto/' + id
    return
  }
  const p = items[id]
  $('#detail').innerHTML =
    `<button type="button" class="detail-x" aria-label="Fechar detalhes" data-close-detail>×</button><img class="detail-img" src="./imagens/${p.photo || id}.webp" alt="${safe(p.name)}"><div class="detail-text"><small>${safe(p.category)}</small><h2 id="detail-title">${safe(p.name)}</h2><p>${safe(p.description)}</p><div class="split"><strong>${money(p.price)}</strong><button class="dark" data-detail-add="${id}" ${(cart[id] || 0) >= available(id) ? 'disabled' : ''}>Adicionar à sacola</button></div><p class="note">${available(id)} disponíveis no seu estoque de teste.</p></div>`
  detail.showModal()
}
function totals() {
  const subtotal = currentLines().reduce(
    (n, l) => n + items[l.id].price * l.qty,
    0,
  )
  return priceTotals(subtotal, settings, coupon, delivery)
}
function setOptions(options) {
  if (!options || typeof options !== 'object' || pending) return
  const next =
    typeof options.coupon === 'string'
      ? options.coupon.trim().toUpperCase().slice(0, 20)
      : coupon
  const method =
    (options.delivery === 'entrega' && settings.shipping) ||
    (options.delivery === 'retirada' && settings.pickup)
      ? options.delivery
      : delivery
  const result = ['aprovar', 'recusar'].includes(options.payment)
    ? options.payment
    : payment
  if (coupon !== next || delivery !== method || payment !== result) invalidate()
  coupon = next
  delivery = method
  payment = result
  save('coupon', coupon)
  save('delivery', delivery)
}
function shopAction(action, id, options) {
  if (action === 'details' && items[id]?.visible) return showDetail(id)
  if (action === 'add' && items[id]?.visible) return change(id, 1)
  if (action === 'minus' && items[id]?.visible) return change(id, -1)
  if (action === 'assistant') return openChat()
  const routes = {
    cart: 'sacola',
    home: 'vitrine',
    orders: 'pedidos',
    checkout: 'checkout',
  }
  if (Object.hasOwn(routes, action)) {
    location.hash = routes[action]
    return
  }
  if (designRoute() !== 'checkout' || pending) return
  setOptions(options)
  if (action === 'options') return paint()
  if (action !== 'review' || !currentLines().length) return
  if (coupon && coupon !== settings.coupon) {
    announce('Cupom inválido. Confira o código ou remova o cupom.')
    return
  }
  $('#review-items').textContent = currentLines()
    .map((l) => l.qty + ' × ' + items[l.id].name)
    .join(' · ')
  $('#review-totals').innerHTML = costRows(totals())
  $('#review-method').textContent =
    (delivery === 'retirada' ? 'Retirada' : 'Entrega simulada') +
    ' · ' +
    (payment === 'aprovar' ? 'Simular aprovação' : 'Simular recusa')
  $('#review-order').showModal()
}
let currentTools
function paintTools(page, product) {
  const host = $('#purchase-tools')
  const used = Object.fromEntries(currentLines().map(l => [l.id,l.qty]))
  const entries = catalog.map(p => ({id:p.id,name:p.name,price:p.price,stock:available(p.id)}))
  const features = (settings.pageFeatures || []).filter(f => f.page === page)
  const signature = JSON.stringify([page,product,features,entries])
  if (currentTools?.signature === signature) { currentTools.updates.forEach(update=>update(used)); return }
  host.replaceChildren()
  const updates = features.map(feature=>{
    const slot=document.createElement('div');host.append(slot)
    return mountPageTool(slot,feature,entries,used,selection=>{
      if(pending) throw Error('Aguarde a operação atual.')
      const next=mergeSelection(currentLines(),selection,catalog.map(p=>({...p,stock:available(p.id)})))
      cart=Object.fromEntries(next.map(l=>[l.id,l.qty]))
      save('cart',JSON.stringify(cart)); invalidate(); paint()
      announce('Kit adicionado à sacola.')
    })
  })
  currentTools={signature,updates}
}
function paintDesign() {
  const page = designRoute()
  const product =
    page === 'product' ? location.hash.slice('#produto/'.length) : null
  paintTools(page,product)
  renderShopPage(
    $('#purchase-page'),
    settings,
    page,
    {
      product,
      canAdd: product && (cart[product] || 0) < available(product),
      lines: currentLines().map((l) => ({ ...l, stock: available(l.id) })),
      totals: totals(),
      coupon,
      delivery,
      payment,
      pickup: settings.pickup,
      shipping: settings.shipping,
      pending,
    },
    shopAction,
  )
}
function costRows(t) {
  return `<div class="line-total"><span>Subtotal</span><span>${money(t.subtotal)}</span></div><div class="line-total"><span>Desconto</span><span>− ${money(t.discount)}</span></div><div class="line-total"><span>Frete</span><span>${t.shipping ? money(t.shipping) : 'Grátis'}</span></div><div class="line-total total"><b>Total</b><b>${money(t.total)}</b></div>`
}
function empty(msg) {
  return `<div class="empty"><p>${msg}</p><a class="dark" href="#vitrine">Explorar a vitrine</a></div>`
}
function basket() {
  const ls = currentLines()
  if (!ls.length) {
    $('#basket').innerHTML = empty(
      'Sua sacola está vazia. Escolha um produto para começar.',
    )
    return
  }
  $('#basket').innerHTML =
    `<div class="basket-layout"><div><h2>Produtos</h2>${ls.map((l) => `<div class="line-item"><img src="./imagens/${items[l.id].photo || l.id}.webp" alt=""><div><strong>${safe(items[l.id].name)}</strong><small>${money(items[l.id].price)} por unidade</small></div><div class="stepper"><button data-minus="${l.id}" aria-label="Diminuir ${safe(items[l.id].name)}">−</button><span>${l.qty}</span><button data-add="${l.id}" aria-label="Aumentar ${safe(items[l.id].name)}" ${l.qty >= available(l.id) ? 'disabled' : ''}>+</button></div></div>`).join('')}<p class="note">${settings.coupon ? 'Cupom <b>' + safe(settings.coupon) + '</b> · ' + settings.percent + '% de desconto.' : 'Sem cupom ativo.'}</p></div><form class="panel checkout" id="checkout"><h2>Finalizar teste</h2><label for="coupon">Cupom</label><input id="coupon" maxlength="20" value="${safe(coupon)}" placeholder="Inserir cupom"><label for="delivery">Recebimento</label><select id="delivery"><option value="retirada">Retirada grátis</option><option value="entrega">Entrega simulada</option></select><label for="payment">Resultado do pagamento</label><select id="payment"><option value="aprovar">Simular aprovação</option><option value="recusar">Simular recusa</option></select><div id="costs">${costRows(totals())}</div><button class="dark" ${pending ? 'disabled' : ''}>${pending ? 'Confirmando…' : 'Confirmar pedido de teste'}</button><p class="note" role="status" id="checkout-note">${settings.shipping ? 'Entrega de ' + money(settings.freight) + ', grátis a partir de ' + money(settings.freeFrom) + '.' : 'Retirada gratuita.'} Compra simulada.</p></form></div>`
  if (!settings.pickup) $('#delivery option[value=retirada]').remove()
  if (!settings.shipping) $('#delivery option[value=entrega]').remove()
  $('#delivery').value = delivery
  $('#payment').value = payment
}
function orders() {
  $('#orders').innerHTML = snapshot.orders.length
    ? snapshot.orders
        .map(
          (o) =>
            `<article class="order"><div class="split"><h2>${safe(o.id)}</h2><span class="status">${safe(o.status)}</span></div><small>${new Date(o.at * 1000).toLocaleString('pt-BR')} · ${o.delivery === 'retirada' ? 'Retirada' : 'Entrega simulada'}</small><ul>${o.lines.map((l) => `<li>${l.qty} × ${safe(l.name || items[l.id]?.name || l.id)}</li>`).join('')}</ul>${costRows(o)}${o.status === 'Confirmado' ? `<button class="dark" data-order="${o.id}" data-action="enviar">${o.delivery === 'retirada' ? 'Simular liberação para retirada' : 'Simular envio'}</button><button class="outline" data-order="${o.id}" data-action="cancelar">Cancelar pedido</button>` : ''}</article>`,
        )
        .join('')
    : empty('Você ainda não fez um pedido de teste.')
}
function quota() {
  const q = snapshot.quota
  $('#quota').textContent = q
    ? `${q.remaining} de ${q.limit} mensagens disponíveis · renova às ${new Date(q.reset * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
    : 'Cota de até 12 mensagens por dia'
  $('#send').disabled = asking || q?.remaining === 0
  for (const b of $('#suggestions').children) b.disabled = $('#send').disabled
}
function paint() {
  if (!catalog.length) return
  const ls = currentLines()
  $('#bag-count').textContent = ls.reduce((n, l) => n + l.qty, 0)
  filterProducts()
  if (view() === 'designed') paintDesign()
  if (view() === 'sacola') {
    basket()
    if (settings.pages?.checkout && $('#checkout')) {
      const go = document.createElement('button')
      go.className = 'dark'
      go.textContent = 'Ir para o checkout'
      go.onclick = () => {
        location.hash = 'checkout'
      }
      $('#checkout').replaceWith(go)
    }
  }
  if (view() === 'pedidos') orders()
  quota()
}
function bubble(text, cls = '') {
  const div = document.createElement('p')
  div.className = 'bubble ' + cls
  div.textContent = text
  $('#messages').append(div)
  $('#chat-main').scrollTop = $('#chat-main').scrollHeight
}
function drawHistory() {
  $('#messages').replaceChildren()
  for (const turn of snapshot.history) {
    bubble(turn.question, 'user')
    bubble(turn.answer)
  }
}
async function openChat() {
  chat.showModal()
  $('#close-ai').focus()
  try {
    await ensure()
    if (!asking) drawHistory()
  } catch (e) {
    bubble(e.message, 'error')
  }
  quota()
}
let retryPrompt
async function ask(e) {
  e.preventDefault()
  if (asking) return
  const q = $('#prompt').value.trim()
  if (q.length < 2) {
    $('#prompt').focus()
    return
  }
  asking = true
  quota()
  bubble(q, 'user')
  const wait = document.createElement('p')
  wait.className = 'bubble'
  wait.textContent = 'Consultando a IA da VJHTECH…'
  $('#messages').append(wait)
  $('#chat-main').scrollTop = $('#chat-main').scrollHeight
  try {
    await ensure()
    const activeCart = currentLines()
    const signature = JSON.stringify([token, q, activeCart])
    if (retryPrompt?.signature !== signature)
      retryPrompt = { signature, id: crypto.randomUUID() }
    const data = await api('chat', {
      requestId: retryPrompt.id,
      question: q,
      cart: activeCart,
    })
    retryPrompt = null
    snapshot.quota = data.quota
    snapshot.history.push({ question: q, answer: data.answer })
    bubble(data.answer)
    $('#prompt').value = ''
  } catch (e) {
    bubble(e.message, 'error')
    try {
      const live = await api('state')
      snapshot.quota = live.quota
    } catch {}
  } finally {
    wait.remove()
    asking = false
    quota()
  }
}
async function submitOrder(e) {
  e.preventDefault()
  if (pending) return
  if (coupon && coupon !== settings.coupon) {
    $('#checkout-note').textContent =
      'Cupom inválido. Confira o código ou remova o cupom.'
    $('#coupon').focus()
    return
  }
  pending = true
  const selected = $('#checkout button') || $('#confirm-reviewed')
  selected.disabled = true
  selected.textContent = 'Confirmando…'
  try {
    await ensure()
    if (!orderKey) {
      orderKey = crypto.randomUUID()
      save('orderKey', orderKey)
    }
    const data = await api('orders', {
      requestId: orderKey,
      version: snapshot.shop?.version || 0,
      cart: currentLines(),
      coupon,
      delivery,
      payment,
    })
    snapshot = data
    cart = {}
    save('cart', '{}')
    coupon = ''
    save('coupon', '')
    invalidate()
    location.hash = 'pedidos'
    announce(
      'Pedido ' + data.order.id + ' confirmado. Nenhum valor foi cobrado.',
    )
  } catch (err) {
    if (err.status === 409) {
      await connect()
      invalidate()
    }
    if ($('#checkout-note')) $('#checkout-note').textContent = err.message
    announce(err.message)
  } finally {
    pending = false
    for (const submit of document.querySelectorAll(
      '#checkout button, #confirm-reviewed',
    )) {
      submit.disabled = false
      submit.textContent = 'Confirmar pedido de teste'
    }
    if (designRoute() === 'checkout') paintDesign()
  }
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button')
  if (!b) return
  if (b.hasAttribute('data-ask')) return openChat()
  if (b.id === 'close-ai') return chat.close()
  if (b.hasAttribute('data-close-detail')) return detail.close()
  if (b.dataset.detail) return showDetail(b.dataset.detail)
  if (b.dataset.detailAdd) {
    change(b.dataset.detailAdd, 1)
    detail.close()
    return
  }
  if (b.dataset.add) return change(b.dataset.add, 1)
  if (b.dataset.minus) return change(b.dataset.minus, -1)
  if (b.dataset.cat) {
    category = b.dataset.cat
    filterProducts()
    return
  }
  if (b.closest('#suggestions')) {
    $('#prompt').value = b.textContent
    $('#prompt').focus()
    return
  }
  if (b.dataset.order && !pending) {
    pending = true
    b.disabled = true
    try {
      snapshot = await api('order-action', {
        id: b.dataset.order,
        action: b.dataset.action,
      })
      announce('Pedido atualizado.')
      paint()
    } catch (err) {
      announce(err.message)
    } finally {
      pending = false
      b.disabled = false
    }
  }
})
document.addEventListener('submit', (e) => {
  if (e.target.id === 'checkout') submitOrder(e)
})
$('#ask-form').addEventListener('submit', ask)
$('#search').oninput = (e) => {
  query = e.target.value
  filterProducts()
}
document.addEventListener('input', (e) => {
  if (e.target.id === 'coupon') {
    coupon = e.target.value.trim().toUpperCase()
    save('coupon', coupon)
    invalidate()
    $('#costs').innerHTML = costRows(totals())
  }
})
document.addEventListener('change', (e) => {
  if (e.target.id === 'delivery') {
    delivery = e.target.value
    save('delivery', delivery)
    invalidate()
    $('#costs').innerHTML = costRows(totals())
  }
  if (e.target.id === 'payment') {
    payment = e.target.value
    invalidate()
  }
})
$('#confirm-reviewed').onclick = (event) => {
  $('#review-order').close()
  submitOrder(event)
}
window.addEventListener('hashchange', () => {
  if ($('#review-order').open) $('#review-order').close()
  showView()
})
try {
  catalog = await (await fetch('./catalogo.json')).json()
  items = Object.fromEntries(catalog.map((p) => [p.id, p]))
  if (!cart || typeof cart !== 'object' || Array.isArray(cart)) cart = {}
  $('#filters').innerHTML = [
    'Todos',
    ...new Set(catalog.map((p) => p.category)),
  ]
    .map((c) => `<button data-cat="${c}">${c}</button>`)
    .join('')
  showView()
  await ensure()
} catch (e) {
  announce(e.message)
}
