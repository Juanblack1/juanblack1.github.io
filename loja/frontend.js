// The preview and applied shop run the same document in an isolated origin.
function boot() {
  const payload = JSON.parse(document.getElementById('settings').textContent)
  const nonce = document.currentScript.nonce
  const channel = new MessageChannel()
  parent.postMessage('vjh-storefront-ready', '*', [channel.port2])
  const send = channel.port1.postMessage.bind(channel.port1)
  const products = payload.products
  const root = document.getElementById('store')
  const money = (value) =>
    (value / 100).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    })
  window.shop = { brand: payload.brand, products, money }
  const template = document.createElement('template')
  template.innerHTML = payload.frontend.html
  template.content
    .querySelectorAll('script,base,meta,link,iframe,object,embed')
    .forEach((el) => el.remove())
  root.append(template.content)
  for (const el of root.querySelectorAll('[data-brand]'))
    el.textContent = payload.brand
  function photo(el, key) {
    if (products.some((p) => p.photo === key))
      el.src = payload.images + key + '.webp'
  }
  for (const el of root.querySelectorAll('img[data-photo]'))
    photo(el, el.dataset.photo)
  for (const section of root.querySelectorAll('shop-products')) {
    for (const p of products) {
      const card = document.createElement('article')
      const img = document.createElement('img')
      img.alt = p.name
      photo(img, p.photo)
      const title = document.createElement('h3'),
        price = document.createElement('p'),
        add = document.createElement('button')
      title.textContent = p.name
      price.textContent = money(p.price)
      add.textContent = 'Adicionar à sacola'
      add.dataset.shopAction = 'add'
      add.dataset.id = p.id
      card.append(img, title, price, add)
      section.append(card)
    }
  }
  document.addEventListener(
    'click',
    (event) => {
      const control = event.target.closest?.('[data-shop-action]')
      if (control && event.isTrusted) {
        event.preventDefault()
        send({ action: control.dataset.shopAction, id: control.dataset.id })
      }
      const link = event.target.closest?.('a[href]')
      if (link && !link.getAttribute('href').startsWith('#'))
        event.preventDefault()
    },
    true,
  )
  const style = document.createElement('style')
  style.textContent = payload.frontend.css
  document.head.append(style)
  new ResizeObserver(() =>
    send({ height: Math.ceil(root.getBoundingClientRect().height) }),
  ).observe(root)
  const script = document.createElement('script')
  script.nonce = nonce
  script.textContent = payload.frontend.js
  document.body.append(script)
}

const pendingFrames = new WeakMap()

export function renderFrontend(root, config, onAction, preview = false) {
  const images = new URL('./imagens/', import.meta.url)
  const products = config.products.filter((p) => p.visible)
  const frame = document.createElement('iframe')
  frame.title = preview
    ? 'Prévia interativa da vitrine criada por IA'
    : 'Vitrine criada pelo lojista'
  frame.sandbox = 'allow-scripts'
  frame.referrerPolicy = 'no-referrer'
  frame.style.cssText =
    'display:block;width:100%;height:520px;border:0;background:white'
  // Viewport-sized sections need a stable frame height to avoid a resize feedback loop.
  const fixedViewport = /[0-9.](?:[sld]?vh|vmin|vmax)\b/i.test(
    config.frontend.css,
  )
  if (fixedViewport)
    frame.style.height = preview ? 'min(620px, 80dvh)' : 'max(360px, 90dvh)'
  pendingFrames.get(root)?.abort()
  const pending = new AbortController()
  pendingFrames.set(root, pending)
  const nonce = crypto.randomUUID().replaceAll('-', '')
  const payload = JSON.stringify({
    products,
    brand: config.brand,
    frontend: config.frontend,
    images: images.href,
  }).replaceAll('<', '\\u003c')
  const policy =
    "default-src 'none'; script-src 'nonce-" +
    nonce +
    "'; style-src 'unsafe-inline'; img-src " +
    images.href +
    " data:; base-uri 'none'; form-action 'none'; connect-src 'none'; frame-src 'none'"
  const allowed = new Set(['cart', 'assistant', 'orders', 'add', 'details'])
  function handshake(e) {
    if (
      e.source !== frame.contentWindow ||
      e.origin !== 'null' ||
      e.data !== 'vjh-storefront-ready' ||
      !e.ports[0]
    )
      return
    pending.abort()
    e.ports[0].onmessage = ({ data }) => {
      if (!frame.isConnected || !data || typeof data !== 'object') return
      if (Number.isFinite(data.height)) {
        if (fixedViewport) return
        frame.style.height =
          Math.min(preview ? 620 : 12000, Math.max(360, data.height)) + 'px'
      } else if (
        allowed.has(data.action) &&
        (!['add', 'details'].includes(data.action) ||
          products.some((p) => p.id === data.id))
      ) {
        onAction(data.action, data.id)
      }
    }
  }
  window.addEventListener('message', handshake, { signal: pending.signal })
  frame.srcdoc = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;font:16px/1.45 system-ui}#store{display:flow-root}img{max-width:100%}button{font:inherit;cursor:pointer}shop-products{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(190px,100%),1fr));gap:1rem}shop-products img{width:100%;aspect-ratio:1;object-fit:cover}</style></head><body><main id="store"></main><script id="settings" type="application/json">${payload}</script><script nonce="${nonce}">(${boot.toString()})()</script></body></html>`
  root.replaceChildren(frame)
}
