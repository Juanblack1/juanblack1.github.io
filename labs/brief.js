import { copy, download, esc, fold } from '../ui.js'
const vocabulary = {
  agenda:
    'agenda agendar agendamento reagendar consulta compromisso horário reserva marcar salão clínica barbeiro atendimento disponibilidade paciente',
  logistica:
    'entrega entregas entregador motoboy rota trajeto frete coleta despacho frota encomenda logística transporte',
  suporte:
    'suporte chamado ticket incidente helpdesk atendente prioridade reclamação problema solicitação triagem técnico',
  financeiro:
    'financeiro financeira caixa contas despesas receita faturamento orçamento cobrança pagamento saldo recebimento dinheiro',
  educacao:
    'escola educação aluno turma professor atividade presença frequência aula curso ensinar ensino estudante',
  vendas:
    'venda vendas comercial lead funil negócio proposta negociação oportunidade crm prospecção vendedor',
  estoque:
    'estoque armazém depósito inventário item mercadoria reposição almoxarifado quantidade insumo entrada saída',
  dados:
    'dados planilha csv importação importar arquivo validar coluna tabela duplicado relatório tabular exportar',
}
const examples = [
  [
    'Agenda',
    'Quero que uma clínica possa reagendar consultas e acompanhar a disponibilidade de cada profissional.',
  ],
  [
    'Entregas',
    'Precisamos despachar entregas, atribuir um motoboy e acompanhar cada rota desde a coleta.',
  ],
  [
    'Estoque',
    'Minha loja precisa registrar entradas e saídas no estoque e saber o saldo de cada mercadoria.',
  ],
]
let cache
function terms(value) {
  return (
    fold(value)
      .match(/[a-z]{3,}/g)
      ?.map((t) => (t.length > 5 ? t.replace(/(oes|ais|es|s)$/, '') : t)) || []
  )
}
function rank(text) {
  const tokens = new Set(terms(text))
  return Object.entries(vocabulary)
    .map(([id, words]) => {
      const lex = new Set(terms(words))
      const matches = [...tokens].filter((t) => lex.has(t))
      return { id, score: matches.length }
    })
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score)
}
export async function brief(slot, signal) {
  const response = cache ? null : await fetch('./labs/fichas.json', { signal })
  if (response && !response.ok) throw new Error('Fichas indisponíveis')
  const cases = cache || (await response.json())
  cache = cases
  if (signal.aborted) return
  let documentState = null
  slot.innerHTML = `<div class="tool"><div class="tool-grid"><form id="brief-form"><h3>Qual é a sua ideia?</h3><p class="help">Escreva para quem é o produto e qual problema ele precisa resolver.</p><div class="chips">${examples.map(([label], i) => `<button type="button" class="choice" data-example="${i}">${label}</button>`).join('')}</div><label class="field"><span>Ideia do produto</span><textarea name="idea" minlength="16" maxlength="1400" required rows="5">${examples[1][1]}</textarea></label><label class="field"><span>Área principal</span><select name="domain"><option value="">Identificar pelo texto</option>${Object.entries(
    cases,
  )
    .map(([id, c]) => `<option value="${id}">${esc(c.title)}</option>`)
    .join(
      '',
    )}</select></label><button class="btn btn-blue">Montar escopo</button><p class="status" role="status" id="brief-status"></p><details><summary>Como o escopo é montado</summary><p class="help">A IA da VJHTECH preparou oito fichas de referência. O navegador identifica os temas do seu texto e combina essas fichas. Sua ideia fica neste dispositivo.</p></details></form><div class="output" id="brief-result"><h3>Escopo inicial</h3><p class="help">Ao montar o escopo, você poderá escolher as funcionalidades e baixar o resultado em Markdown.</p></div></div></div>`
  const form = slot.querySelector('form'),
    output = slot.querySelector('#brief-result'),
    status = slot.querySelector('#brief-status')
  function invalidate() {
    status.textContent = ''
    documentState = null
    output.innerHTML =
      '<h3>Escopo inicial</h3><p class="help">Monte o escopo para ver o resultado desta ideia.</p>'
  }
  form.oninput = invalidate
  form.onclick = (e) => {
    const btn = e.target.closest('[data-example]')
    if (!btn) return
    form.idea.value = examples[Number(btn.dataset.example)][1]
    form.domain.value = ''
    invalidate()
    form.idea.focus()
  }
  form.onsubmit = (e) => {
    e.preventDefault()
    const idea = form.idea.value.trim()
    if (idea.length < 16) {
      status.textContent = 'Descreva a ideia em pelo menos 16 caracteres.'
      return
    }
    const ranked = rank(idea),
      main = form.domain.value || ranked[0]?.id
    if (!main) {
      invalidate()
      status.textContent =
        'Escolha uma área principal para montar o escopo deste tema.'
      form.domain.focus()
      return
    }
    const areas = [main]
    const secondary = ranked.find((x) => x.id !== main && x.score >= 2)
    if (secondary) areas.push(secondary.id)
    const features = [
      ...cases[main].features,
      ...(secondary ? [cases[secondary.id].features[0]] : []),
    ]
    documentState = { idea, areas, features }
    output.innerHTML = `<span class="badge">${areas.map((id) => esc(cases[id].title)).join(' + ')}</span><h3 style="margin-top:12px">Escopo inicial</h3><p>${esc(idea)}</p><fieldset><legend>Funcionalidades da primeira versão</legend>${features.map((f, i) => `<label class="check-row"><input type="checkbox" data-feature="${i}" checked>${esc(f)}</label>`).join('')}</fieldset><h4>Critério de aceitação</h4><p>${esc(cases[main].check)}.</p><h4>Perguntas para a equipe</h4><ul>${areas.map((d) => `<li>${esc(cases[d].question)}</li>`).join('')}</ul><div class="button-row"><button class="btn btn-blue" data-act="save">Baixar Markdown</button><button class="btn btn-light" data-act="copy">Copiar</button></div><p class="status" role="status" id="export-status"></p>`
    status.textContent =
      'Escopo montado. Ajuste as funcionalidades no resultado.'
  }
  output.onclick = async (e) => {
    const action = e.target.closest('[data-act]')?.dataset.act
    if (!action || !documentState) return
    const { idea, areas, features } = documentState,
      chosen = [...output.querySelectorAll('[data-feature]:checked')].map(
        (el) => features[Number(el.dataset.feature)],
      )
    const md = [
      '# Brief de Produto',
      '',
      idea,
      '',
      '## Área',
      areas.map((id) => cases[id].title).join(' + '),
      '',
      '## Primeira versão',
      ...(chosen.length
        ? chosen.map((f) => '- ' + f)
        : ['Nenhuma funcionalidade selecionada.']),
      '',
      '## Critério de aceitação',
      cases[areas[0]].check,
      '',
      '## Perguntas',
      ...areas.map((d) => '- ' + cases[d].question),
    ].join('\n')
    const notice = output.querySelector('#export-status')
    if (action === 'save') {
      download('brief-de-produto.md', md, 'text/markdown;charset=utf-8')
      notice.textContent = 'Arquivo de escopo preparado.'
    } else {
      notice.textContent = (await copy(md))
        ? 'Escopo copiado.'
        : 'Use Baixar Markdown para salvar o escopo.'
    }
  }
}
