import { test, expect } from '@playwright/test'

test('o tema gerado cobre o fluxo inteiro e o lojista recebe o pedido de homologação', async ({
  page,
  context,
  baseURL,
}) => {
  test.skip(
    !baseURL?.includes('github.io'),
    'Usa o provedor de IA de homologação publicado',
  )
  test.setTimeout(300000)
  await page.goto('/?v=flow2#projeto/atelie-do-lojista')
  const panel = page.frameLocator('.demo-frame')
  await expect(panel.locator('#generate')).toBeEnabled({ timeout: 20000 })
  await panel.locator('#design-mode').check()
  await panel
    .locator('#prompt')
    .fill(
      'Redesenhe a loja inteira como uma oficina de alta-fidelidade em azul cobalto e papel marfim. Na home crie uma capa editorial e o catálogo shop-products. Na ficha de produto dê prioridade à foto. Na sacola crie uma lista compacta e no checkout duas colunas com o resumo à direita. Preserve os produtos, preços, frete e cupom atuais.',
    )
  const answer = page.waitForResponse(
    (r) => r.url().endsWith('/merchant-ai') && r.request().method() === 'POST',
    { timeout: 105000 },
  )
  await panel.locator('#generate').click()
  const response = await answer
  expect(response.status()).toBe(200)
  const first = await response.json()
  if (first.pending) {
    const completed = await page.waitForResponse(
      async (r) => {
        if (
          !r.url().endsWith('/merchant-result') ||
          r.request().method() !== 'POST'
        )
          return false
        const data = await r.json().catch(() => ({}))
        return !!(data.config || data.error)
      },
      { timeout: 235000 },
    )
    expect(completed.ok()).toBeTruthy()
  }
  await expect(panel.locator('#preview-picker')).toBeVisible({
    timeout: 235000,
  })
  for (const [key, slot] of [
    ['product', 'name'],
    ['cart', 'lines'],
    ['checkout', 'confirm'],
  ]) {
    await panel.locator('#preview-page').selectOption(key)
    await expect(
      panel
        .frameLocator('#shop-preview iframe')
        .locator('shop-' + slot)
        .first(),
    ).toBeVisible()
  }
  await panel.locator('#apply').click()
  await expect(panel.locator('#version')).toContainText('Versão 1')
  const opened = context.waitForEvent('page')
  await panel.getByRole('link', { name: /Ver loja aplicada/ }).click()
  const shop = await opened
  const home = shop.frameLocator('#generated-view iframe'),
    flow = shop.frameLocator('#purchase-page iframe')
  await home
    .locator('[data-shop-action="details"][data-id="arco"]')
    .first()
    .click()
  await expect(shop).toHaveURL(/#produto\/arco$/)
  await shop.reload()
  await expect(flow.locator('shop-name')).toHaveText('Arco One')
  await expect(flow.locator('shop-photo img')).toBeVisible()
  await flow.getByRole('button', { name: 'Adicionar à sacola' }).click()
  await expect(shop.locator('#bag-count')).toHaveText('1')
  await shop.locator('a[href="#sacola"]').first().click()
  await expect(flow.locator('shop-lines')).toContainText('Arco One')
  await flow.getByRole('button', { name: 'Aumentar Arco One' }).click()
  await expect(flow.locator('shop-totals')).toContainText('499,80')
  await flow.getByRole('button', { name: 'Diminuir Arco One' }).click()
  await flow.getByRole('button', { name: 'Ir para o checkout' }).click()
  await flow.getByLabel('Cupom de desconto').fill('ORBITA10')
  await flow.getByLabel('Recebimento').selectOption('entrega')
  await expect(flow.locator('shop-totals')).toContainText('239,81')
  await flow.getByRole('button', { name: 'Revisar pedido de teste' }).click()
  const review = shop.getByRole('dialog', { name: 'Conferir pedido' })
  await expect(review).toContainText('Arco One')
  await expect(review).toContainText('239,81')
  const purchase = shop.waitForResponse(
    (r) => r.url().endsWith('/orders') && r.request().method() === 'POST',
  )
  await review
    .getByRole('button', { name: 'Confirmar pedido de teste' })
    .click()
  const receipt = await purchase
  expect(receipt.ok()).toBeTruthy()
  const { order } = await receipt.json()
  expect(order).toMatchObject({
    total: 23981,
    discount: 2499,
    shipping: 1490,
    status: 'Confirmado',
    delivery: 'entrega',
  })
  await expect(shop.locator('#orders')).toContainText(order.id)
  await expect(shop.locator('#bag-count')).toHaveText('0')
  await panel.getByRole('button', { name: 'Pedidos', exact: true }).click()
  await expect(panel.locator('#orders')).toContainText(order.id)
  await expect(panel.locator('#orders')).toContainText('239,81')
  console.log(
    'Homologação:',
    order.id,
    order.status,
    'total em centavos',
    order.total,
  )
})
