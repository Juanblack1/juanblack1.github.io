import { brl, download, num } from '../ui.js'
const defaults = { opening: 20000, income: 14000, cost: 15500, growth: 3 }
export function forecast({ opening, income, cost, growth }) {
  let balance = opening
  return Array.from({ length: 6 }, (_, i) => {
    const revenue = Math.round(income * (1 + growth / 100) ** i * 100) / 100
    balance = Math.round((balance + revenue - cost) * 100) / 100
    return { month: i + 1, revenue, cost, balance }
  })
}
function chart(base, current) {
  const series = [base, ...(current ? [current] : [])],
    xs = [43, 110, 177, 244, 311, 378, 445]
  const vals = series.flatMap((s) => s.map((p) => p.balance)),
    lo = Math.min(0, ...vals),
    hi = Math.max(...vals, 1)
  const y = (n) => 144 - (112 * (n - lo)) / (hi - lo)
  const path = (s) =>
    s.map((m, i) => xs[i] + ',' + y(m.balance).toFixed(2)).join(' ')
  return `<svg role="img" aria-label="Evolução do saldo do mês zero ao sexto mês. Os valores também estão na tabela." viewBox="0 0 480 181" class="plot"><rect rx="8" width="480" height="181" fill="#eef3e9"/>${[0, 0.5, 1].map((f) => `<path d="M32 ${32 + 112 * f}H460" stroke="#ced9c9" stroke-dasharray="4 4"/>`).join('')}<path d="M32 ${y(0)}H460" stroke="#909b8f"/><polyline points="${path(base)}" fill="none" stroke="#526558" stroke-width="3" stroke-dasharray="5 4"/>${current ? `<polyline points="${path(current)}" fill="none" stroke="#2444d6" stroke-width="4"/>${current.map((p, i) => `<circle cx="${xs[i]}" cy="${y(p.balance)}" r="3.5" fill="#2444d6"/>`).join('')}` : ''}${xs.map((x, i) => `<text x="${x}" y="165" fill="#39473c" text-anchor="middle" font-family="monospace" font-size="11">M${i}</text>`).join('')}</svg>`
}
export function caixa(slot) {
  const fields = [
    ['opening', 'Saldo inicial (R$)', -1000000000, 1000000000, '.01'],
    ['income', 'Receita do primeiro mês (R$)', 0, 1000000000, '.01'],
    ['cost', 'Custo mensal (R$)', 0, 1000000000, '.01'],
    ['growth', 'Variação mensal da receita (%)', -100, 100, '.1'],
  ]
  let baseline = { ...defaults },
    current = { ...defaults },
    data = []
  slot.innerHTML = `<div class="tool"><div class="tool-grid"><form id="scenario"><h3>Premissas do cenário</h3><p class="help">O custo permanece fixo por seis meses. A variação de receita se acumula a cada mês.</p>${fields.map(([id, label, min, max, step]) => `<label class="field"><span>${label}</span><input type="number" name="${id}" min="${min}" max="${max}" step="${step}" required value="${defaults[id]}"></label>`).join('')}<div class="button-row"><button type="button" class="btn btn-light" id="baseline">Fixar cenário base</button><button type="button" class="inline-link" id="reset-cash">Restaurar</button></div><p class="status" id="cash-status" role="status"></p></form><div><div id="cash-result" aria-live="polite"></div><div class="button-row"><button type="button" class="btn btn-light" id="cash-csv">Exportar tabela</button></div></div></div></div>`
  const form = slot.querySelector('form'),
    result = slot.querySelector('#cash-result'),
    status = slot.querySelector('#cash-status'),
    csv = slot.querySelector('#cash-csv')
  function render() {
    if (!form.checkValidity()) {
      csv.disabled = true
      slot.querySelector('#baseline').disabled = true
      result.innerHTML =
        '<p class="status error">Preencha todos os valores dentro dos limites dos campos para calcular.</p>'
      return
    }
    csv.disabled = false
    slot.querySelector('#baseline').disabled = false
    current = Object.fromEntries(
      fields.map(([key]) => [key, form.elements[key].valueAsNumber]),
    )
    const inception = (x) => [{ balance: x.opening }, ...forecast(x)],
      initial = inception(baseline),
      next = inception(current)
    data = next.slice(1)
    const delta = data.at(-1).balance - initial.at(-1).balance
    result.innerHTML = `<div class="output"><p class="mini-label">Saldo ao final de seis meses</p><div class="result-big">${brl(data.at(-1).balance)}</div><p class="help">Diferença em relação à base: ${brl(delta)}</p>${chart(initial, next)}<p class="help">Linha azul contínua · cenário atual<br>Linha cinza tracejada · cenário base</p></div><details><summary>Ver valores por mês</summary><table><thead><tr><th>Mês</th><th>Receita</th><th>Saldo</th></tr></thead><tbody>${data.map((x) => `<tr><td>${x.month}</td><td>${brl(x.revenue)}</td><td>${brl(x.balance)}</td></tr>`).join('')}</tbody></table></details>`
  }
  form.onsubmit = (e) => e.preventDefault()
  form.oninput = () => {
    status.textContent = ''
    render()
  }
  slot.querySelector('#baseline').onclick = () => {
    baseline = { ...current }
    render()
    status.textContent = 'Cenário atual definido como base de comparação.'
  }
  slot.querySelector('#reset-cash').onclick = () => {
    form.reset()
    baseline = { ...defaults }
    render()
    status.textContent = 'Valores iniciais restaurados.'
  }
  csv.onclick = () => {
    const format = (n) => num(n, 2).replace(/\./g, '')
    download(
      'pulso-de-caixa.csv',
      '\uFEFFMês;Receita;Custo;Saldo atual;Saldo base\r\n' +
        data
          .map((r, i) =>
            [
              r.month,
              format(r.revenue),
              format(r.cost),
              format(r.balance),
              format(forecast(baseline)[i].balance),
            ].join(';'),
          )
          .join('\r\n'),
      'text/csv;charset=utf-8',
    )
  }
  render()
}
