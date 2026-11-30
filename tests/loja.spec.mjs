import { test, expect } from '@playwright/test'

test('visitante compra, testa a recusa e cancela o pedido da loja', async ({
  page,
}) => {
  await page.goto('/#projeto/orbita-supply')
  const app = page.frameLocator('.demo-frame')
  await app.getByRole('searchbox').fill('eixo')
  await app.getByRole('button', { name: 'Detalhes de Eixo Air' }).click()
  await app
    .getByRole('button', { name: 'Adicionar à sacola', exact: true })
    .click()
  await app.getByRole('link', { name: /Sacola 1/ }).click()
  await app.getByLabel('Cupom', { exact: true }).fill('orbita10')
  await app.getByLabel('Recebimento').selectOption('entrega')
  await expect(app.locator('.total b').last()).toHaveText(/95,81/)
  await app.getByLabel('Resultado do pagamento').selectOption('recusar')
  await app.getByRole('button', { name: 'Confirmar pedido de teste' }).click()
  await expect(app.locator('#checkout-note')).toContainText('recusado')
  await app.getByLabel('Resultado do pagamento').selectOption('aprovar')
  await app.getByRole('button', { name: 'Confirmar pedido de teste' }).click()
  await expect(app.locator('.order .status')).toHaveText('Confirmado')
  await app.getByRole('button', { name: 'Cancelar pedido' }).click()
  await expect(app.locator('.order .status')).toHaveText('Cancelado')
  await page.reload()
  await app.getByRole('link', { name: 'Pedidos', exact: true }).click()
  await expect(app.locator('.order .status')).toHaveText('Cancelado')
  await page.getByRole('button', { name: 'Voltar ao portfólio' }).click()
  await expect(page.getByRole('dialog')).not.toBeVisible()
})

test('assistente exibe a cota e responde pelo serviço VJHTECH publicado', async ({
  page,
  baseURL,
}) => {
  test.skip(
    !baseURL.startsWith('https://'),
    'O modelo real só atende o ambiente publicado',
  )
  test.setTimeout(85000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#projeto/orbita-supply')
  const app = page.frameLocator('.demo-frame')
  await app.getByRole('button', { name: 'Perguntar à IA' }).click()
  await expect(app.locator('#quota')).toContainText('12 de 12')
  await app.getByLabel('Sua pergunta').fill('Qual é o preço do mouse Eixo Air?')
  await app.getByRole('button', { name: 'Enviar', exact: true }).click()
  await expect(
    app.locator('#messages .bubble:not(.user)').last(),
  ).toContainText(/89[,.]90/, { timeout: 52000 })
  await expect(app.locator('#quota')).toContainText('11 de 12')
  await app.getByRole('button', { name: 'Fechar assistente' }).click()
  await page.reload()
  await app.getByRole('button', { name: 'Perguntar à IA' }).click()
  await expect(app.locator('#quota')).toContainText('11 de 12')
  await expect(app.locator('#messages')).toContainText(/89[,.]90/)
  expect(
    await app
      .locator('html')
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true)
})
