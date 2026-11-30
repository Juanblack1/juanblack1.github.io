import { brl, esc, fold, readLocal, saveLocal } from '../ui.js'

export function motoboy(slot) {
  let stage = 0,
    courier = 'Lia',
    address = 'Rua das Palmeiras, Centro'
  const steps = [
    'Aguardando despacho',
    'A caminho da coleta',
    'Saiu para entrega',
    'Entregue',
  ]
  slot.innerHTML = `<div class="tool"><div class="tool-grid"><div><h3>Central de despacho</h3><p class="help">Opere um pedido de demonstração. A área do cliente acompanha cada atualização.</p><form><label class="field"><span>Destino do pedido</span><input name="address" required maxlength="100" value="Rua das Palmeiras, Centro"></label><label class="field"><span>Motoboy responsável</span><select name="courier"><option>Lia</option><option>Caio</option><option>Rui</option></select></label><div class="button-row"><button class="btn btn-blue" id="dispatch">Despachar pedido</button><button type="button" class="btn btn-light" id="restart-delivery">Reiniciar</button></div></form></div><div id="tracker" class="output" aria-live="polite"></div></div></div>`
  const form = slot.querySelector('form'),
    tracker = slot.querySelector('#tracker'),
    dispatch = slot.querySelector('#dispatch')
  function render() {
    tracker.innerHTML = `<span class="badge">Pedido demonstrativo 104</span><h3 style="margin-top:12px">${steps[stage]}</h3><p>Destino: ${esc(address)}.</p><p>Responsável: ${stage ? esc(courier) : 'a definir'}.</p><ol>${steps.map((s, i) => `<li>${i < stage ? '✓ ' : i === stage ? '● ' : ''}${s}</li>`).join('')}</ol>`
    dispatch.textContent = [
      'Despachar pedido',
      'Confirmar coleta',
      'Confirmar entrega',
      'Pedido entregue',
    ][stage]
    dispatch.disabled = stage === 3
    form.address.disabled = stage > 0
    form.courier.disabled = stage > 0
  }
  form.onsubmit = (e) => {
    e.preventDefault()
    if (stage === 0) {
      address = form.address.value.trim()
      if (!address) {
        form.address.focus()
        return
      }
      courier = form.courier.value
    }
    stage = Math.min(3, stage + 1)
    render()
  }
  slot.querySelector('#restart-delivery').onclick = () => {
    stage = 0
    form.reset()
    address = form.address.value
    courier = form.courier.value
    render()
  }
  render()
}

const mathSets = [
  {
    name: 'Estrelas',
    mark: '⭐',
    problems: [
      ['2 + 1', 3],
      ['3 + 2', 5],
      ['5 − 2', 3],
    ],
  },
  {
    name: 'Maçãs',
    mark: '🍎',
    problems: [
      ['1 + 4', 5],
      ['6 − 3', 3],
      ['2 + 5', 7],
    ],
  },
  {
    name: 'Balões',
    mark: '🎈',
    problems: [
      ['4 + 2', 6],
      ['7 − 2', 5],
      ['3 + 3', 6],
    ],
  },
]
export function lumikids(slot) {
  let theme = 0,
    round = 0,
    tries = 0
  slot.innerHTML = `<div class="tool"><h3>Jogo das continhas</h3><p class="help">Três rodadas por tema com as contas do minijogo original. Escolha o resultado correto para avançar.</p><div class="chips">${mathSets.map((t, i) => `<button class="choice" data-theme="${i}" aria-pressed="${i === 0}">${t.name}</button>`).join('')}</div><div style="margin-top:16px" class="output" id="quiz"></div><p class="status" role="status" id="quiz-feedback"></p></div>`
  const area = slot.querySelector('#quiz'),
    status = slot.querySelector('#quiz-feedback')
  function render() {
    const item = mathSets[theme]
    slot
      .querySelectorAll('[data-theme]')
      .forEach((b) =>
        b.setAttribute('aria-pressed', String(+b.dataset.theme === theme)),
      )
    if (round === 3) {
      area.innerHTML = `<span class="badge">Atividade concluída</span><h3 style="margin-top:12px">3 de 3 contas resolvidas</h3><p>Você concluiu a atividade em ${tries} tentativas.</p><button class="btn btn-blue" data-replay>Jogar de novo</button>`
      return
    }
    const [prompt, value] = item.problems[round],
      answers = [value - 1, value + 2, value]
    answers.push(...answers.splice(0, (round + theme + 1) % 3))
    area.innerHTML = `<span class="badge">${item.mark} ${item.name} · Rodada ${round + 1} de 3</span><p class="result-big" style="margin:16px 0">${prompt} = ?</p><div class="button-row">${answers.map((a) => `<button class="btn btn-light" data-answer="${a}">${a}</button>`).join('')}</div>`
  }
  slot.onclick = (e) => {
    const t = e.target.closest('[data-theme]'),
      answer = e.target.closest('[data-answer]')
    if (t || e.target.closest('[data-replay]')) {
      if (t) theme = +t.dataset.theme
      round = tries = 0
      status.textContent = ''
      render()
    }
    if (answer && round < 3) {
      tries++
      if (+answer.dataset.answer === mathSets[theme].problems[round][1]) {
        round++
        status.textContent =
          round === 3 ? 'Atividade concluída.' : 'Acertou! Próxima conta.'
        render()
      } else {
        status.textContent = 'Tente outra resposta.'
      }
    }
  }
  render()
}

export function projectchat(slot, signal) {
  let person = 0
  const names = ['Lia', 'Caio']
  const key = 'chat.v1'
  const get = () => {
    const data = readLocal(key, [])
    return Array.isArray(data)
      ? data
          .filter(
            (m) => m && [0, 1].includes(m.from) && typeof m.text === 'string',
          )
          .slice(-60)
      : []
  }
  let messages = get()
  slot.innerHTML = `<div class="tool"><h3>Uma conversa, dois perfis</h3><p class="help">Envie uma mensagem e troque de perfil para responder. A conversa fica neste navegador e sincroniza entre abas desta demonstração.</p><div class="chips">${names.map((n, i) => `<button class="choice" data-person="${i}">Conversar como ${n}</button>`).join('')}</div><ol class="chat-stream" aria-live="polite"></ol><form><label class="field"><span id="chat-label">Mensagem</span><input name="message" maxlength="600" required autocomplete="off"></label><div class="button-row"><button class="btn btn-blue">Enviar mensagem</button></div></form></div>`
  const form = slot.querySelector('form'),
    stream = slot.querySelector('ol')
  function render() {
    slot
      .querySelectorAll('[data-person]')
      .forEach((b) =>
        b.setAttribute('aria-pressed', String(+b.dataset.person === person)),
      )
    slot.querySelector('#chat-label').textContent =
      'Mensagem de ' + names[person] + ' para ' + names[1 - person]
    stream.innerHTML = messages.length
      ? messages
          .map(
            (m) =>
              `<li class="${m.from === person ? 'mine' : ''}"><small>${names[m.from]}</small><span>${esc(m.text)}</span></li>`,
          )
          .join('')
      : '<li><small>Conversa local</small>Escreva a primeira mensagem.</li>'
    stream.scrollTop = stream.scrollHeight
  }
  slot.onclick = (e) => {
    const b = e.target.closest('[data-person]')
    if (b) {
      person = +b.dataset.person
      render()
    }
  }
  form.onsubmit = async (e) => {
    e.preventDefault()
    const text = form.message.value.trim()
    if (!text) return
    const message = { from: person, text }
    form.reset()
    function appendMessage() {
      const saved = get()
      messages = [...(saved.length ? saved : messages), message].slice(-60)
      saveLocal(key, messages)
    }
    if (navigator.locks?.request) {
      try {
        await navigator.locks.request('jv.portfolio.' + key, appendMessage)
      } catch {
        appendMessage()
      }
    } else {
      appendMessage()
    }
    if (!signal.aborted) render()
  }
  window.addEventListener(
    'storage',
    (e) => {
      if (e.key === 'jv.portfolio.' + key) {
        messages = get()
        render()
      }
    },
    { signal },
  )
  render()
}

const articles = [
  {
    title: 'Acompanhamento de pedidos',
    code: 'KB-014',
    terms: 'pedido entrega rastrear atraso transporte rastreio',
    text: 'Consulte o histórico do pedido e a última atualização de transporte. Se o prazo expirou, encaminhe o identificador à equipe de logística.',
  },
  {
    title: 'Acesso ao portal',
    code: 'KB-008',
    terms: 'acesso portal senha autenticação login entrar bloqueada conta',
    text: 'Na tela de acesso, use a recuperação de senha. Se o e-mail de recuperação não chegar, confirme o cadastro com o atendimento.',
  },
  {
    title: 'Atualização cadastral',
    code: 'KB-021',
    terms: 'cadastro cadastral endereço telefone contato atualizar perfil',
    text: 'Abra seu perfil, revise os dados de contato e salve as alterações. Confira se a atualização aparece no resumo do cadastro.',
  },
]
export function agentops(slot) {
  slot.innerHTML = `<div class="tool"><div class="tool-grid"><form><h3>Consulta com evidência</h3><p class="help">Pesquise na base demonstrativa local. Revise a orientação e aprove ou devolva a proposta.</p><label class="field"><span>Solicitação recebida</span><textarea name="request" required maxlength="500">Como acompanho a entrega do meu pedido?</textarea></label><button class="btn btn-blue">Consultar base</button></form><div class="output" id="agent-output" aria-live="polite"><h3>Revisão humana</h3><p class="help">A orientação e a fonte aparecem aqui após a consulta.</p></div></div></div>`
  const form = slot.querySelector('form'),
    out = slot.querySelector('#agent-output')
  form.onsubmit = (e) => {
    e.preventDefault()
    const tokens = new Set(fold(form.request.value).match(/[a-z]{3,}/g))
    const hits = articles
      .map((a) => ({
        a,
        score: fold(a.terms)
          .split(' ')
          .filter((t) => tokens.has(t)).length,
      }))
      .sort((a, b) => b.score - a.score)
    if (!hits[0].score) {
      out.innerHTML =
        '<h3>Revisão necessária</h3><p>A base local não tem evidência para esta solicitação. Experimente uma pergunta sobre pedidos, acesso ou cadastro.</p>'
      return
    }
    const a = hits[0].a
    out.innerHTML = `<span class="badge">Aguardando revisão</span><h3 style="margin-top:12px">${a.title}</h3><p>${a.text}</p><p class="help">Fonte: ${a.code} · Manual demonstrativo</p><div class="button-row"><button class="btn btn-blue" data-review="approved">Aprovar orientação</button><button class="btn btn-light" data-review="returned">Devolver</button></div>`
  }
  out.onclick = (e) => {
    const review = e.target.closest('[data-review]')
    if (!review) return
    out.querySelector('.badge').textContent =
      review.dataset.review === 'approved'
        ? 'Orientação aprovada'
        : 'Devolvida para revisão'
    out.querySelector('.button-row').remove()
  }
}

export function chamados(slot) {
  let seq = 1,
    tickets = []
  slot.innerHTML = `<div class="tool"><div class="tool-grid"><form><h3>Abrir um chamado</h3><p class="help">Nesta fila local, o impacto define a prioridade. Assuma um chamado para iniciar o atendimento.</p><label class="field"><span>Assunto</span><input name="title" maxlength="100" required value="Falha ao abrir o painel de vendas"></label><label class="field"><span>Impacto</span><select name="impact"><option>Uma pessoa</option><option selected>Uma equipe</option><option>Operação inteira</option></select></label><button class="btn btn-blue">Abrir chamado</button></form><div class="output"><h3>Fila de atendimento</h3><div id="ticket-queue" aria-live="polite"></div></div></div></div>`
  const form = slot.querySelector('form'),
    queue = slot.querySelector('#ticket-queue'),
    states = ['Aberto', 'Em atendimento', 'Resolvido']
  function render() {
    queue.innerHTML = tickets.length
      ? tickets
          .map(
            (t) =>
              `<div class="ticket-row"><b>SD-${String(t.id).padStart(3, '0')} · ${esc(t.title)}</b><span class="badge">${t.priority} · ${states[t.stage]}</span>${t.stage < 2 ? `<button class="choice" data-ticket="${t.id}">${t.stage === 0 ? 'Assumir' : 'Resolver'}</button>` : ''}</div>`,
          )
          .join('')
      : '<p class="help">A fila está vazia. Abra o primeiro chamado.</p>'
  }
  form.onsubmit = (e) => {
    e.preventDefault()
    const title = form.title.value.trim()
    if (!title) return
    tickets.unshift({
      id: seq++,
      title,
      priority: ['Baixa', 'Média', 'Alta'][form.impact.selectedIndex],
      stage: 0,
    })
    form.title.value = ''
    render()
  }
  queue.onclick = (e) => {
    const btn = e.target.closest('[data-ticket]')
    if (btn) {
      const t = tickets.find((t) => t.id === +btn.dataset.ticket)
      t.stage = Math.min(2, t.stage + 1)
      render()
    }
  }
  render()
}

const services = [
  [
    'Design Reconstrutivo',
    45,
    20,
    'Mapeamento e medidas faciais para modelar o desenho das sobrancelhas.',
  ],
  [
    'Design com Henna',
    60,
    30,
    'Coloração da pele e dos pelos para definir o desenho e cobrir falhas.',
  ],
  [
    'Design com Coloração',
    70,
    40,
    'Coloração concentrada nos pelos com um leve sombreado de fundo.',
  ],
]
export function hellen(slot) {
  slot.innerHTML = `<div class="tool"><div class="tool-grid"><div><h3>Serviços da vitrine</h3><p class="help">Compare os procedimentos do catálogo demonstrativo. O contato para agendamento fica na vitrine oficial.</p><label class="field"><span>Procedimento</span><select>${services.map(([name], i) => `<option value="${i}">${name}</option>`).join('')}</select></label><a class="inline-link" href="https://hellen-designer.vercel.app/#servicos" target="_blank" rel="noopener">Consultar a vitrine oficial ↗</a></div><div class="output"><img class="tool-art" src="./assets/hellen.webp" alt="Arte da marca Hellen Martins Brows"><div id="service-details" aria-live="polite"></div></div></div></div>`
  const select = slot.querySelector('select')
  function render() {
    const [name, min, price, desc] = services[+select.value]
    slot.querySelector('#service-details').innerHTML =
      `<h3>${name}</h3><p>${desc}</p><div class="stats-row"><div class="stat"><small>Duração</small><strong>${min} min</strong></div><div class="stat"><small>Valor no catálogo demo</small><strong>${brl(price)}</strong></div></div>`
  }
  select.onchange = render
  render()
}
