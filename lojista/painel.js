import { mountPageTool, mergeSelection } from '../loja/page-tools.js'
import { request, visitorState, ink } from '../loja/client.js?v=studio4'
import { renderFrontend, renderShopPage } from '../loja/frontend.js?v=flow4'
import { priceTotals } from '../loja/pricing.js'
const $ = (s) => document.querySelector(s)
const escape = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  )
const money = (v) =>
  (v / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const images = {
  arco: 'Fone',
  tecla: 'Teclado',
  pulso: 'Caixa de som',
  lua: 'Luminária',
  eixo: 'Mouse',
  estojo: 'Estojo',
}
const labels = {
  brand: 'Nome da loja',
  headline: 'Título da capa',
  description: 'Descrição',
  background: 'Fundo da capa',
  accent: 'Cor dos botões',
  layout: 'Layout',
  featured: 'Destaque',
  coupon: 'Cupom',
  percent: 'Desconto (%)',
  freight: 'Frete (R$)',
  freeFrom: 'Frete grátis a partir de (R$)',
  pickup: 'Retirada',
  shipping: 'Entrega',
  name: 'Nome do produto',
  category: 'Categoria',
  price: 'Preço (R$)',
  stock: 'Estoque inicial',
  photo: 'Imagem',
  visible: 'Exibir na vitrine',
}
let retryProposal
let token,
  saved,
  draft,
  quota,
  orders = [],
  selection = '',
  busy = false,
  tab = 'ai'
const notice = (t) => ($('#notice').textContent = t)
const cloned = (o) => structuredClone(o)
const cashKeys = ['freight', 'freeFrom', 'price']
function field(key, obj, options = {}) {
  const v = obj[key],
    label = labels[key],
    id = 'field-' + key
  let control
  if (options.choices)
    control =
      '<select id="' +
      id +
      '" data-key="' +
      key +
      '">' +
      Object.entries(options.choices)
        .map(
          ([k, n]) =>
            '<option value="' +
            escape(k) +
            '" ' +
            (v === k ? 'selected' : '') +
            '>' +
            escape(n) +
            '</option>',
        )
        .join('') +
      '</select>'
  else if (typeof v === 'boolean')
    control =
      '<input type="checkbox" id="' +
      id +
      '" data-key="' +
      key +
      '" ' +
      (v ? 'checked' : '') +
      '>'
  else if (key === 'description')
    control =
      '<textarea id="' +
      id +
      '" maxlength="250" data-key="' +
      key +
      '">' +
      escape(v) +
      '</textarea>'
  else {
    const type =
      typeof v === 'number'
        ? 'number'
        : ['accent', 'background'].includes(key)
          ? 'color'
          : 'text'
    control =
      '<input type="' +
      type +
      '" id="' +
      id +
      '" data-key="' +
      key +
      '" value="' +
      escape(cashKeys.includes(key) ? v / 100 : v) +
      '" ' +
      (type === 'number'
        ? 'min="0" step="' + (cashKeys.includes(key) ? '0.01' : '1') + '"'
        : 'maxlength="' +
          ({ brand: 60, headline: 95, name: 70, coupon: 20, category: 32 }[
            key
          ] || 95) +
          '"') +
      '>'
  }
  return (
    '<div class="' +
    (options.full ? 'full' : '') +
    '"><label for="' +
    id +
    '">' +
    label +
    '</label>' +
    control +
    '</div>'
  )
}
function renderEditor() {
  if (!draft) return
  for (const el of document.querySelectorAll('.pane')) el.hidden = el.id !== tab
  for (const b of document.querySelectorAll('[data-tab]'))
    b.setAttribute('aria-pressed', String(b.dataset.tab === tab))
  const c = draft
  if (tab === 'design')
    $('#design').innerHTML =
      '<h2>Identidade da loja</h2><div class="form-grid">' +
      field('brand', c, { full: true }) +
      field('headline', c, { full: true }) +
      field('description', c, { full: true }) +
      field('accent', c) +
      field('background', c) +
      field('layout', c, { choices: { grade: 'Grade', lista: 'Lista' } }) +
      field('featured', c, {
        choices: Object.fromEntries(
          c.products.filter((p) => p.visible).map((p) => [p.id, p.name]),
        ),
      }) +
      '</div>'
  if (tab === 'rules')
    $('#rules').innerHTML =
      '<h2>Condições de venda</h2><p class="hint">O checkout da sua loja usa estas regras após a aplicação.</p><div class="form-grid">' +
      ['coupon', 'percent', 'freight', 'freeFrom', 'pickup', 'shipping']
        .map((k) => field(k, c))
        .join('') +
      '</div>'
  if (tab === 'catalog') {
    const p = c.products.find((p) => p.id === selection) || c.products[0]
    selection = p.id
    $('#catalog').innerHTML =
      '<h2>Catálogo</h2><div class="product-tools"><div><label for="pick">Editar produto</label><select id="pick">' +
      c.products
        .map(
          (x) =>
            '<option value="' +
            x.id +
            '" ' +
            (x.id === p.id ? 'selected' : '') +
            '>' +
            escape(x.name) +
            '</option>',
        )
        .join('') +
      '</select></div><button id="new-product">Novo produto</button></div><div class="form-grid">' +
      field('name', p) +
      field('category', p) +
      field('description', p, { full: true }) +
      field('price', p) +
      field('stock', p) +
      field('photo', p, { choices: images }) +
      field('visible', p) +
      '</div>'
  }
  if (tab === 'orders')
    $('#orders').innerHTML =
      '<h2>Pedidos da sua loja</h2>' +
      (orders.length
        ? orders
            .map(
              (o) =>
                '<div class="order-row"><div><b>' +
                escape(o.id) +
                ' · ' +
                money(o.total) +
                '</b><small>' +
                escape(o.status) +
                '</small></div>' +
                (o.status === 'Confirmado'
                  ? '<button data-order="' +
                    o.id +
                    '" data-action="enviar">Liberar ' +
                    (o.delivery === 'retirada' ? 'retirada' : 'envio') +
                    '</button><button data-order="' +
                    o.id +
                    '" data-action="cancelar">Cancelar pedido</button>'
                  : '') +
                '</div>',
            )
            .join('')
        : '<p class="hint">Faça uma compra de teste em “Ver loja aplicada”. O pedido aparece aqui.</p>')
}
function differences() {
  const before = saved.config,
    result = []
  for (const key of Object.keys(labels)) {
    if (!(key in before) || before[key] === draft[key]) continue
    const fmt = (v) =>
      cashKeys.includes(key)
        ? money(v)
        : typeof v === 'boolean'
          ? v
            ? 'sim'
            : 'não'
          : v || 'desativado'
    result.push(labels[key] + ': ' + fmt(before[key]) + ' → ' + fmt(draft[key]))
  }
  for (const p of draft.products) {
    const old = before.products.find((x) => x.id === p.id)
    if (!old) result.push('Novo produto: ' + p.name + ' · ' + money(p.price))
    else
      for (const k of Object.keys(p))
        if (p[k] !== old[k])
          result.push(
            p.name +
              ' · ' +
              labels[k] +
              ': ' +
              (k === 'price'
                ? money(p[k])
                : typeof p[k] === 'boolean'
                  ? p[k]
                    ? 'sim'
                    : 'não'
                  : p[k]),
          )
  }
  if (JSON.stringify(before.frontend) !== JSON.stringify(draft.frontend))
    result.unshift('Nova estrutura, estilos e interações da vitrine')
  for (const [key, name] of Object.entries({
    product: 'Produto',
    cart: 'Sacola',
    checkout: 'Checkout',
  }))
    if (
      JSON.stringify(before.pages?.[key]) !== JSON.stringify(draft.pages?.[key])
    )
      result.push(name + ' · novo design')
  if (JSON.stringify(before.pageFeatures) !== JSON.stringify(draft.pageFeatures)) result.push("Funcionalidades interativas atualizadas")
  return result
}
let previewProduct,
  previewCart = null,
  previewOptions = {}
$('#preview-page').onchange = () => preview()
function previewAction(action, id, options) {
  const picker = $('#preview-page')
  if (action === 'options') {
    previewOptions = options
    preview()
    return
  }
  if (action === 'add') {
    previewProduct = id
    previewCart[id] = (previewCart[id] || 0) + 1
    notice('Produto adicionado à sacola de prévia.')
  }
  if (action === 'minus') previewCart[id] = Math.max(0,(previewCart[id]||0)-1)
  if (action === 'details') {
    previewProduct = id
    if (draft.pages?.product) picker.value = 'product'
  }
  if (
    ['cart', 'checkout', 'home'].includes(action) &&
    (action === 'home' || draft.pages?.[action])
  )
    picker.value = action
  if (action === 'review')
    notice('Abra a loja aplicada para confirmar uma compra de homologação.')
  preview()
}
function preview() {
  const c = draft
  if (!c) return
  const p =
    c.products.find((p) => p.id === c.featured && p.visible) ||
    c.products.find((p) => p.visible) ||
    c.products[0]
  const src = (id) => '../loja/imagens/' + (images[id] ? id : 'arco') + '.webp'
  const root = $('#shop-preview')
  const picker = $('#preview-page')
  $('#preview-picker').hidden = !Object.keys(c.pages || {}).length
  for (const option of picker.options)
    option.disabled = option.value !== 'home' && !c.pages?.[option.value]
  if (picker.selectedOptions[0]?.disabled) picker.value = 'home'
  const page = picker.value
  if (previewCart === null) previewCart = {[p.id]: Math.min(1,p.stock)}
  const demoCatalog=c.products.filter(x=>x.visible)
  const demoLines=demoCatalog.map(x=>({id:x.id,qty:Math.min(x.stock,previewCart[x.id]||0),stock:x.stock})).filter(x=>x.qty>0)
  const tools=$('#preview-tools')
  tools.replaceChildren()
  for (const feature of (c.pageFeatures||[]).filter(f=>f.page===page)){
    const slot=document.createElement('div');tools.append(slot)
    mountPageTool(slot,feature,demoCatalog,previewCart,selection=>{
      previewCart=Object.fromEntries(mergeSelection(demoLines,selection,demoCatalog).map(x=>[x.id,x.qty]))
      notice('Kit adicionado à sacola da prévia.');preview()
    })
  }
  if (page !== 'home') {
    const item =
      c.products.find((x) => x.visible && x.id === previewProduct) || p
    const qty = Math.min(previewCart[item.id]||0, item.stock)
    const delivery =
      (previewOptions.delivery === 'entrega' && c.shipping) || !c.pickup
        ? 'entrega'
        : 'retirada'
    const coupon = (previewOptions.coupon || '').trim().toUpperCase()
    renderShopPage(
      root,
      c,
      page,
      {
        product: item.id,
        canAdd: qty < item.stock,
        lines: demoLines,
        coupon,
        delivery,
        payment: previewOptions.payment || 'aprovar',
        pickup: c.pickup,
        shipping: c.shipping,
        totals: priceTotals(demoLines.reduce((n,l)=>n+l.qty*c.products.find(x=>x.id===l.id).price,0), c, coupon, delivery),
        pending: false,
      },
      previewAction,
      true,
    )
  } else if (c.frontend) {
    renderFrontend(root, c, previewAction, true)
  } else {
    root.innerHTML =
      '<div class="preview-brand"><strong>' +
      escape(c.brand) +
      '</strong><small>Sacola</small></div><div class="preview-hero"><div class="preview-copy"><h2>' +
      escape(c.headline) +
      '</h2><p>' +
      escape(c.description) +
      '</p><span class="preview-cta">Perguntar à IA</span></div><img src="' +
      src(p.photo) +
      '" alt="' +
      escape(p.name) +
      '"></div><div class="preview-list ' +
      (c.layout === 'lista' ? 'list' : '') +
      '">' +
      c.products
        .filter((p) => p.visible)
        .slice(0, 6)
        .map(
          (p) =>
            '<article><img src="' +
            src(p.photo) +
            '" alt=""><div><strong>' +
            escape(p.name) +
            '</strong><small>' +
            money(p.price) +
            '</small></div></article>',
        )
        .join('') +
      '</div><div class="preview-rule">' +
      (c.shipping
        ? 'Frete ' +
          money(c.freight) +
          ' · grátis a partir de ' +
          money(c.freeFrom)
        : 'Retirada na loja') +
      (c.coupon ? ' · ' + escape(c.coupon) + ' −' + c.percent + '%' : '') +
      '</div>'
    const hero = root.querySelector('.preview-hero'),
      cta = root.querySelector('.preview-cta')
    hero.style.background = c.background
    hero.style.color = ink(c.background)
    cta.style.background = c.accent
    cta.style.color = ink(c.accent)
  }
  const changes = differences()
  $('#changes').hidden = !changes.length
  $('#diff').innerHTML = changes
    .map((s) => '<li>' + escape(s) + '</li>')
    .join('')
  $('#version').textContent = changes.length
    ? 'Alterações pendentes'
    : 'Versão ' + saved.version + ' aplicada'
}
function controls() {
  $('#generate').disabled = busy || !draft || !quota?.remaining
  for (const el of document.querySelectorAll(
    '#apply,#discard,.pane:not(#ai) input,.pane:not(#ai) select,.pane:not(#ai) textarea,#new-product,[data-order]',
  ))
    el.disabled = busy
  $('#quota').textContent = quota
    ? quota.remaining + ' de ' + quota.limit + ' mensagens disponíveis hoje'
    : 'Consultando cota…'
}
async function perform(job) {
  if (busy) return
  busy = true
  controls()
  try {
    await job()
  } catch (e) {
    notice(
      e.message +
        (e.status === 409
          ? ' Recarregue a página para usar a versão atual.'
          : ''),
    )
  } finally {
    busy = false
    controls()
  }
}
async function start() {
  const session = await visitorState()
  token = session.token
  saved = session.state.shop
  quota = session.state.quota
  orders = session.state.orders
  if (!saved)
    throw Error(
      'O painel ainda não recebeu a configuração da loja. Recarregue para tentar novamente.',
    )
  draft = cloned(saved.config)
  renderEditor()
  preview()
  controls()
  notice('')
}
$('#ask').onsubmit = (e) => {
  e.preventDefault()
  const question = $('#prompt').value.trim()
  if (question.length < 2) return
  perform(async () => {
    notice('Preparando sua proposta com a IA da VJHTECH…')
    const signature = JSON.stringify([
      token,
      saved.version,
      question,
      draft,
      $('#design-mode').checked,
    ])
    if (retryProposal?.signature !== signature)
      retryProposal = { signature, id: crypto.randomUUID() }
    let r = await request(
      'merchant-ai',
      {
        requestId: retryProposal.id,
        version: saved.version,
        base: draft,
        defer: true,
        design: $('#design-mode').checked,
        question,
      },
      token,
    )
    const deadline = Date.now() + 230000
    while (r.pending) {
      if (Date.now() >= deadline)
        throw Error(
          'A proposta ainda está em processamento. Tente consultar novamente.',
        )
      await new Promise((resolve) => setTimeout(resolve, 1800))
      r = await request(
        'merchant-result',
        { requestId: retryProposal.id },
        token,
      )
    }
    retryProposal = null
    draft = r.config
    quota = r.quota
    renderEditor()
    preview()
    notice('Proposta da IA: ' + r.message)
    $('#prompt').value = ''
  })
}
document.addEventListener('input', (e) => {
  const k = e.target.dataset.key
  if (!k || busy) return
  const obj =
    tab === 'catalog' ? draft.products.find((x) => x.id === selection) : draft
  const raw = e.target.value
  obj[k] =
    e.target.type === 'checkbox'
      ? e.target.checked
      : e.target.type === 'number'
        ? Math.round(Number(raw) * (cashKeys.includes(k) ? 100 : 1))
        : k === 'coupon'
          ? raw.toUpperCase()
          : raw
  preview()
})
document.addEventListener('change', (e) => {
  if (e.target.id === 'pick') {
    selection = e.target.value
    renderEditor()
  }
})
document.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  if (b.dataset.tab) {
    if (busy || !draft) return
    tab = b.dataset.tab
    renderEditor()
    controls()
    if (tab === 'orders')
      perform(async () => {
        const r = await request('state', undefined, token)
        orders = r.orders
        renderEditor()
      })
  } else if (b.dataset.example) {
    $('#design-mode').checked = b.hasAttribute('data-redesign')
    $('#prompt').value = b.dataset.example
    $('#prompt').focus()
  } else if (b.id === 'new-product') {
    if (draft.products.length >= 18) {
      notice('O catálogo comporta até 18 produtos.')
      return
    }
    const id = 'item-' + crypto.randomUUID().slice(0, 8)
    draft.products.push({
      id,
      name: 'Novo produto',
      description: 'Descrição do produto',
      category: 'Acessórios',
      price: 9900,
      stock: 10,
      photo: 'estojo',
      visible: true,
    })
    selection = id
    renderEditor()
    preview()
  } else if (b.id === 'discard') {
    draft = cloned(saved.config)
    renderEditor()
    preview()
    notice('A prévia voltou à versão aplicada.')
  } else if (b.id === 'apply')
    perform(async () => {
      const r = await request(
        'merchant-save',
        { version: saved.version, config: draft },
        token,
      )
      saved = r
      draft = cloned(r.config)
      renderEditor()
      preview()
      notice(
        'Alterações aplicadas. Abra “Ver loja aplicada” para testar a compra.',
      )
    })
  else if (b.dataset.order)
    perform(async () => {
      const r = await request(
        'order-action',
        { id: b.dataset.order, action: b.dataset.action },
        token,
      )
      orders = r.orders
      renderEditor()
      notice('Pedido atualizado.')
    })
})
start().catch((e) => notice(e.message))
