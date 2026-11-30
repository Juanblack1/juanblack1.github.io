import { test, expect } from '@playwright/test'

test('o lojista aplica marca e regras na própria vitrine e libera um pedido', async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  await page.goto('/#projeto/atelie-do-lojista')
  const panel = page.frameLocator('.demo-frame')
  await expect(panel.locator('#version')).toHaveText('Versão 0 aplicada')
  await panel.getByRole('button', { name: 'Aparência', exact: true }).click()
  await panel.getByLabel('Nome da loja').fill('Casa Ipê')
  await panel.getByRole('button', { name: 'Vendas', exact: true }).click()
  await panel.getByLabel('Cupom', { exact: true }).fill('IPE20')
  await panel.getByLabel('Desconto (%)').fill('20')
  await panel.getByLabel('Frete (R$)', { exact: true }).fill('10')
  await expect(panel.locator('.preview-brand')).toContainText('Casa Ipê')
  await panel.getByRole('button', { name: 'Aplicar à minha loja' }).click()
  await expect(panel.locator('#version')).toHaveText('Versão 1 aplicada')
  const open = context.waitForEvent('page')
  await panel.getByRole('link', { name: 'Ver loja aplicada' }).click()
  const shop = await open
  await expect(shop.locator('.brand')).toHaveText('Casa Ipê')
  await shop
    .getByRole('button', { name: 'Adicionar Eixo Air', exact: true })
    .click()
  await shop.getByRole('link', { name: /Sacola 1/ }).click()
  await shop.getByLabel('Cupom', { exact: true }).fill('IPE20')
  await shop.getByLabel('Recebimento').selectOption('entrega')
  await expect(shop.locator('.total b').last()).toHaveText(/81,92/)
  await shop.getByRole('button', { name: 'Confirmar pedido de teste' }).click()
  await expect(shop.locator('.order .status')).toHaveText('Confirmado')
  await panel.getByRole('button', { name: 'Pedidos', exact: true }).click()
  await panel.getByRole('button', { name: 'Liberar envio' }).click()
  await expect(panel.locator('.order-row')).toContainText('Enviado')
  await shop.reload()
  await expect(shop.locator('.order .status')).toHaveText('Enviado')
  const other = await browser.newContext()
  try {
    const fresh = await other.newPage()
    await fresh.goto(new URL('lojista/', baseURL).href)
    await expect(fresh.locator('.preview-brand')).toContainText('Órbita Supply')
  } finally {
    await other.close()
  }
})

test('a IA gera uma proposta, o lojista revisa e a versão aplicada persiste', async ({
  page,
  baseURL,
}) => {
  test.skip(!baseURL.startsWith('https://'), 'Requer o modelo da VJHTECH')
  test.setTimeout(85000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#projeto/atelie-do-lojista')
  const m = page.frameLocator('.demo-frame')
  await expect(m.locator('#version')).toHaveText('Versão 0 aplicada')
  await m
    .getByLabel('Instrução para a IA')
    .fill(
      'Mude o nome da loja para Maré Alta e configure o cupom MARE15 com exatamente 15% de desconto.',
    )
  await m.getByRole('button', { name: /Gerar proposta/ }).click()
  await expect(m.locator('#diff')).toContainText('MARE15', { timeout: 58000 })
  await expect(m.locator('.preview-brand')).toContainText('Maré Alta')
  await expect(m.locator('#quota')).toContainText('11 de 12')
  await m.getByRole('button', { name: 'Aplicar à minha loja' }).click()
  await expect(m.locator('#version')).toContainText('Versão 1')
  await page.reload()
  await expect(m.locator('.preview-brand')).toContainText('Maré Alta')
  expect(
    await m.locator('html').evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true)
})

test('o catálogo oferece acesso aos sites oficiais', async ({ page }) => {
  await page.goto('/#projetos')
  for (const [name, url] of [
    ['VJHTECH', 'https://vjhtech.com.br/'],
    ['VJH Ofertas', 'https://ofertas.vjhtech.com.br/'],
  ]) {
    const link = page.getByRole('link', {
      name: 'Abrir site oficial de ' + name + ' (nova aba)',
      exact: true,
    })
    await expect(link).toHaveAttribute('href', url)
    await expect(link).toHaveAttribute('target', '_blank')
  }
})
