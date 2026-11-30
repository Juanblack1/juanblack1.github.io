export const DEFAULT_STYLE_PROPERTIES = [
  'display',
  'position',
  'box-sizing',
  'width',
  'height',
  'margin',
  'padding',
  'font-family',
  'font-size',
  'font-weight',
  'line-height',
  'color',
  'background-color',
  'border',
  'border-radius',
  'box-shadow',
  'opacity',
  'z-index',
  'transform',
  'overflow',
  'flex-direction',
  'align-items',
  'justify-content',
  'gap',
  'grid-template-columns',
]

export function detectDevice(width) {
  if (width < 768) {
    return 'mobile'
  }

  if (width < 1024) {
    return 'tablet'
  }

  return 'desktop'
}

export function formatSourceRef(source) {
  if (!source?.file) {
    return ''
  }

  const line = source.line ? `:${source.line}` : ''
  const column = source.column ? `:${source.column}` : ''
  return `${source.file}${line}${column}`
}

export function createMarkdown(context) {
  const sourceBlock = context.source
    ? createPreciseSourceBlock(context.source)
    : createFallbackSourceBlock()
  const hierarchy = createHierarchyBlock(context)
  const relevantStyles = createRelevantStylesBlock(context.styles)
  const sourceRef = formatSourceRef(context.source)
  const selectedName = createSelectedElementName(context)
  const targetLine = sourceRef
    ? `- Priorize editar \`${sourceRef}\`.`
    : '- Primeiro inferir o arquivo a partir do DOM/CSS.'

  return [
    '# Contexto para IA - elemento selecionado',
    '',
    '## Pedido do usuário',
    '',
    'Descreva aqui a alteração que você quer fazer neste elemento.',
    '',
    '## Elemento selecionado na tela',
    '',
    `- Elemento: ${selectedName}`,
    `- Seletor CSS: \`${context.element.selector || context.element.tagName}\``,
    `- Tag HTML: \`${context.element.tagName}\``,
    `- Texto visível: ${formatInlineValue(context.element.text)}`,
    `- Rota: \`${context.page.pathname || '/'}\``,
    '',
    sourceBlock,
    '',
    '## Hierarquia de origem',
    '',
    hierarchy,
    '',
    '## HTML mínimo do elemento',
    '',
    '```html',
    createMinimalHtml(context.element.outerHTML),
    '```',
    '',
    '## Estilos relevantes',
    '',
    relevantStyles,
    '',
    '## Instruções para a IA',
    '',
    targetLine,
    `- O elemento selecionado pelo usuário é: ${selectedName}.`,
    '- Manter a alteração focada neste elemento e no layout próximo.',
    '- Preservar acessibilidade e responsividade.',
    '- Evitar refatorações amplas sem necessidade.',
    '',
    'Captura completa disponível em `.ai-picker/latest-selection.json`.',
    '',
  ].join('\n')
}

function createFallbackSourceBlock() {
  return [
    '## Origem precisa',
    '',
    '- Não encontrada.',
    '- Use o DOM/CSS para inferir o arquivo.',
    '- Para arquivo/componente/linha precisos, adicione o plugin Vite do AI Element Picker neste projeto.',
  ].join('\n')
}

function createPreciseSourceBlock(source) {
  return [
    '## Origem precisa',
    '',
    `- Componente: ${formatInlineValue(source.component)}`,
    `- Arquivo: \`${formatSourceRef(source) || source.file || 'unknown'}\``,
    `- Tag: \`${source.tagName || 'unknown'}\``,
  ].join('\n')
}

function createHierarchyBlock(context) {
  if (!context.sourceHierarchy.length) {
    return '- Não encontrada.'
  }

  return context.sourceHierarchy
    .filter(
      (entry, index, entries) => entry.file || index === entries.length - 1,
    )
    .map((entry) => `- ${formatHierarchyEntry(entry)}`)
    .join('\n')
}

function createRelevantStylesBlock(styles) {
  const relevantKeys = [
    'display',
    'position',
    'width',
    'height',
    'padding',
    'margin',
    'font-size',
    'font-weight',
    'line-height',
    'color',
    'background-color',
    'border',
    'border-radius',
    'box-shadow',
    'align-items',
    'justify-content',
    'gap',
    'grid-template-columns',
  ]
  const lines = relevantKeys
    .map((key) => [key, styles[key]?.trim()])
    .filter(
      ([, value]) => Boolean(value) && value !== 'none' && value !== 'normal',
    )
    .slice(0, 12)
    .map(([key, value]) => `- ${key}: \`${value}\``)

  return lines.length
    ? lines.join('\n')
    : '- Nenhum estilo computado relevante capturado.'
}

function createMinimalHtml(html) {
  const cleaned = html
    .replace(/\sdata-ai-picker-id=(".*?"|'.*?'|[^\s>]+)/g, '')
    .replace(/\s+/g, ' ')
    .replace(/>\s+</g, '><')
    .trim()

  if (cleaned.length <= 1200) {
    return cleaned
  }

  return `${cleaned.slice(0, 1200)}...`
}

function formatInlineValue(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return '`unknown`'
  }

  const normalized = value.trim().replace(/\s+/g, ' ')

  if (normalized.length > 180) {
    return `\`${normalized.slice(0, 180)}...\``
  }

  return `\`${normalized}\``
}

function formatHierarchyEntry(entry) {
  const component = entry.component || 'unknown'
  const ref = formatSourceRef(entry) || entry.file || entry.id

  return `${component} - \`${ref}\``
}

function createSelectedElementName(context) {
  if (context.source?.component) {
    const ref = formatSourceRef(context.source)
    return ref
      ? `\`${context.source.component}\` em \`${ref}\``
      : `\`${context.source.component}\``
  }

  const text = context.element.text?.trim().replace(/\s+/g, ' ')

  if (text) {
    return `\`${context.element.tagName}\` com texto \`${text.slice(0, 120)}${text.length > 120 ? '...' : ''}\``
  }

  return `\`${context.element.selector || context.element.tagName}\``
}

export function createUsageGuide() {
  return [
    '# AI Element Picker usage',
    '',
    '## Universal mode',
    '',
    '1. Run the daemon at the root of the project you are editing.',
    '2. Use the Chrome extension on any local site.',
    '3. Select an element. The copied prompt uses DOM/CSS context.',
    '',
    '## Precise Vite mode',
    '',
    '1. Add `@ai-element-picker/vite-plugin` to the target Vite app.',
    '2. Add `aiPickerSourceMapper()` to `vite.config.ts` in development.',
    '3. Run the app and select an element. The copied prompt includes file/component/line.',
    '',
    'The Chrome extension is the normal way to use the picker across different projects. The embedded demo picker is only for trying this repository quickly.',
    '',
  ].join('\n')
}
