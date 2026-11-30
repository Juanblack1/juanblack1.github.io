import { test, expect } from '@playwright/test'

test('o projeto de abertura funciona e devolve o foco à capa', async ({ page }) => {
  await page.goto('/')
  const feature = page.locator('.cover-caption').getByRole('link', { name: 'Testar Atlas de Rotas' })
  await feature.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.locator('#demo-title')).toHaveText('Atlas de Rotas')
  await page.getByRole('button', { name: 'Voltar ao portfólio' }).click()
  await expect(feature).toBeFocused()
  await page.getByRole('link', { name: 'Explorar projetos' }).click()
  await expect(page).toHaveURL(/#projetos$/)
  await expect(page.locator('.work-feature').first()).toContainText('Python')
})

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

test('os catorze projetos aparecem na busca e as quatro ferramentas têm endereços próprios', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.locator('.project-card')).toHaveCount(14)
  await page.getByRole('searchbox').fill('PoKéMon')
  await expect(page.locator('.project-card')).toHaveCount(1)
  await expect(page.locator('.project-card')).toHaveAttribute(
    'href',
    '#projeto/pokemonplay',
  )
  await expect(page.locator('.lab-card')).toHaveCount(4)
})
