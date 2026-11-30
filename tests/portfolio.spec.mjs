import { test, expect } from '@playwright/test'

test('o ícone do menu móvel abre os links e fecha após navegar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const button = page.getByRole('button', { name: 'Abrir menu' })
  await button.locator('svg').click()
  const nav = page.getByRole('navigation', { name: 'Navegação principal' })
  await expect(nav).toBeVisible()
  await nav.getByRole('link', { name: 'Laboratório' }).click()
  await expect(page).toHaveURL(/#laboratorio$/)
  await expect(nav).toBeHidden()
})

test('um escopo sem espaços pode ser aberto e exportado em 320 px', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('/#projeto/brief-de-produto')
  await page
    .getByLabel('Ideia do produto')
    .fill('Agenda de reuniões ' + 'X'.repeat(500))
  await page.getByRole('button', { name: 'Montar escopo' }).click()
  await expect(page.locator('#brief-result')).toContainText('Agenda')
  const content = page.locator('.workspace-content')
  expect(
    await content.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar Markdown' }).click()
  expect((await download).suggestedFilename()).toBe('brief-de-produto.md')
})

test('a tabela dos maiores valores de caixa continua utilizável no celular', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('/#projeto/pulso-de-caixa')
  await page.getByLabel('Receita do primeiro mês (R$)').fill('1000000000')
  await page.getByLabel('Variação mensal da receita (%)').fill('100')
  await page.locator('summary').click()
  await expect(page.locator('.tool tbody tr')).toHaveCount(6)
  expect(
    await page
      .locator('.workspace-content')
      .evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1)
})

test('duas abas enviam mensagens no mesmo instante sem perder um dos envios', async ({
  context,
}) => {
  const pages = await Promise.all([context.newPage(), context.newPage()])
  await Promise.all(pages.map((p) => p.goto('/#projeto/projectchat')))
  await pages[1].getByRole('button', { name: 'Conversar como Caio' }).click()
  const texts = ['Mensagem da Lia', 'Resposta do Caio']
  await Promise.all(
    pages.map((p, i) => p.locator('input[name="message"]').fill(texts[i])),
  )
  await Promise.all(
    pages.map((p) =>
      p.getByRole('button', { name: 'Enviar mensagem' }).click(),
    ),
  )
  for (const p of pages) {
    for (const message of texts)
      await expect(p.locator('.chat-stream')).toContainText(message)
  }
})

test('os dez projetos aparecem na busca e as três ferramentas têm endereços próprios', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Ver todos os 10 projetos' }).click()
  await expect(page.locator('.project-card')).toHaveCount(10)
  await page.getByRole('searchbox').fill('PoKéMon')
  await expect(page.locator('.project-card')).toHaveCount(1)
  await expect(page.locator('.project-card')).toHaveAttribute(
    'href',
    '#projeto/pokemonplay',
  )
  await expect(page.locator('.lab-card')).toHaveCount(3)
})
