// Runs inside the isolated design. Only the host owns the cart and order API.
export function hydrateCommerce(root, catalog, images, money, send, initial) {
  const el = (tag, label) => {
    const node = document.createElement(tag)
    if (label !== undefined) node.textContent = label
    return node
  }
  function button(label, action, id) {
    const node = el('button', label)
    node.type = 'button'
    node.dataset.shopAction = action
    if (id) node.dataset.id = id
    return node
  }
  function mount(slot, create) {
    for (const box of root.querySelectorAll('shop-' + slot))
      box.replaceChildren(create())
  }
  function productPhoto(p) {
    const img = el('img')
    img.src = images + p.photo + '.webp'
    img.alt = p.name
    return img
  }
  const fields = new Map()
  function field(key, title, choices) {
    mount(key, () => {
      const label = el('label', title)
      const input = el(choices ? 'select' : 'input')
      input.name = key
      if (choices)
        for (const [value, title] of choices)
          input.add(new Option(title, value))
      else {
        input.maxLength = 20
        input.autocomplete = 'off'
      }
      fields.set(key, input)
      input.addEventListener(choices ? 'change' : 'input', () =>
        send({ action: 'options', options: options() }),
      )
      label.append(input)
      return label
    })
  }
  function options() {
    return Object.fromEntries(
      [...fields].map(([key, input]) => [key, input.value]),
    )
  }
  const methods = []
  if (initial.pickup) methods.push(['retirada', 'Retirada grátis'])
  if (initial.shipping) methods.push(['entrega', 'Entrega simulada'])
  field('coupon', 'Cupom de desconto', null)
  field('delivery', 'Recebimento', methods)
  field('payment', 'Resultado do pagamento', [
    ['aprovar', 'Simular aprovação'],
    ['recusar', 'Simular recusa'],
  ])
  function update(s) {
    const p = catalog.find((x) => x.id === s.product)
    if (p) {
      mount('name', () => el('span', p.name))
      mount('description', () => el('p', p.description))
      mount('photo', () => productPhoto(p))
      mount('price', () => el('strong', money(p.price)))
      mount('buy', () => {
        const b = button('Adicionar à sacola', 'add', p.id)
        b.disabled = !s.canAdd
        return b
      })
    }
    mount('lines', () => {
      const list = el('div')
      if (!s.lines.length)
        list.append(
          el('p', 'Sua sacola está vazia.'),
          button('Explorar produtos', 'home'),
        )
      for (const row of s.lines) {
        const product = catalog.find((x) => x.id === row.id)
        if (!product) continue
        const item = el('article'),
          actions = el('div')
        const minus = button('−', 'minus', row.id),
          plus = button('+', 'add', row.id)
        minus.setAttribute('aria-label', 'Diminuir ' + product.name)
        plus.setAttribute('aria-label', 'Aumentar ' + product.name)
        plus.disabled = row.qty >= row.stock
        actions.append(minus, el('span', ' ' + row.qty + ' '), plus)
        item.append(
          productPhoto(product),
          el('strong', product.name),
          el('span', money(product.price * row.qty)),
          actions,
        )
        list.append(item)
      }
      return list
    })
    mount('totals', () => {
      const dl = el('dl')
      for (const [k, label] of Object.entries({
        subtotal: 'Subtotal',
        discount: 'Desconto',
        shipping: 'Frete',
        total: 'Total',
      })) {
        const row = el('div')
        row.append(
          el('dt', label),
          el(
            'dd',
            (k === 'discount' && s.totals[k] ? '− ' : '') + money(s.totals[k]),
          ),
        )
        dl.append(row)
      }
      return dl
    })
    for (const [name, input] of fields) {
      if (input !== document.activeElement && input.value !== s[name])
        input.value = s[name]
    }
    mount('continue', () => {
      const b = button('Ir para o checkout', 'checkout')
      b.disabled = !s.lines.length
      return b
    })
    mount('confirm', () => {
      const b = button('Revisar pedido de teste', 'review')
      b.disabled = !s.lines.length || s.pending
      return b
    })
  }
  update(initial)
  return { update, options }
}
