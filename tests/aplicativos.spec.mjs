import { test, expect } from '@playwright/test'

test('o solicitante analisa, abre e acompanha um chamado na interface original', async ({
  page,
}) => {
  await page.goto('/#projeto/chamados')
  const desk = page.frameLocator('.demo-frame')
  await desk
    .getByRole('button', { name: 'Abrir chamado', exact: true })
    .first()
    .click()
  await desk
    .locator('textarea')
    .first()
    .fill(
      'Desde hoje às 10:20, seis pessoas da equipe de faturamento da filial de São Paulo recebem o erro 503 ao emitir notas no ERP Central. A equipe está parada, com 80 pedidos bloqueados. Já reiniciamos o navegador e o erro continua em duas máquinas.',
    )
  await desk.getByRole('button', { name: 'Analisar chamado' }).click()
  const create = desk.getByRole('button', { name: 'Criar chamado' })
  await expect(create).toBeEnabled()
  await create.click()
  const update = desk.getByPlaceholder(/Registrar acompanhamento/)
  await update.fill('O erro também ocorre em outro navegador.')
  await desk.getByRole('button', { name: 'Publicar acompanhamento' }).click()
  await expect(
    desk
      .getByText('O erro também ocorre em outro navegador.', { exact: true })
      .first(),
  ).toBeVisible()
  await page.reload()
  await desk
    .getByRole('button', { name: 'Meus chamados', exact: true })
    .first()
    .click()
  await expect(desk.getByText(/INC-4022/).first()).toBeVisible()
})

test('o Motoboy abre a central e permite navegar entre pedidos e motoboys', async ({
  page,
}) => {
  await page.goto('/#projeto/motoboy-manager')
  const app = page.frameLocator('.demo-frame')
  await app
    .getByRole('button', { name: 'Pedidos', exact: true })
    .first()
    .click()
  await expect(app.getByText(/100[123]/).first()).toBeVisible()
  await app
    .getByRole('button', { name: 'Motoboys', exact: true })
    .first()
    .click()
  await expect(
    app.getByText('Luiza Neri', { exact: true }).first(),
  ).toBeVisible()
})

test('o LumiKids abre um jogo pelo catálogo com o perfil de visitante', async ({
  page,
}) => {
  await page.goto('/#projeto/lumikids')
  const app = page.frameLocator('.demo-frame')
  await app.getByRole('link', { name: 'Jogos', exact: true }).first().click()
  const game = app.locator('a[href*="jogo-da-velha-colorido"]').first()
  await game.click()
  await expect(
    app.getByRole('heading', { name: /Jogo da velha colorido/i }).first(),
  ).toBeVisible()
})
