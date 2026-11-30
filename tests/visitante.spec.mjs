import { test, expect } from '@playwright/test'

test('duas pessoas conversam por convite e voltam ao catálogo', async ({
  browser,
  page,
  baseURL,
}) => {
  test.setTimeout(100000)
  await page.goto('/#projeto/projectchat')
  const chat = page.frameLocator('.demo-frame')
  await chat.getByText('Pessoa convidada', { exact: true }).first().click()
  const copy = chat.getByRole('button', { name: /Copiar convite/ })
  await page
    .context()
    .grantPermissions(['clipboard-read', 'clipboard-write'], {
      origin: new URL(baseURL).origin,
    })
  await copy.click()
  const worker = page.frames().find((f) => f.url().includes('workers.dev'))
  const shownInvite = await worker.evaluate(async () => {
    const shown = [...document.querySelectorAll('[role=status]')]
      .map((e) => e.textContent)
      .find((t) => t.includes('/convite/'))
    return shown
  })
  const invite =
    shownInvite || (await page.evaluate(() => navigator.clipboard.readText()))
  expect(invite).toContain('/convite/')
  const guest = await browser.newContext({
    locale: 'pt-BR',
    viewport: { width: 390, height: 844 },
  })
  try {
    const second = await guest.newPage()
    await second.goto(new URL(new URL(invite).hash, baseURL).href)
    const peer = second.frameLocator('.demo-frame')
    await peer.getByText('Visitante', { exact: true }).first().click()
    const firstText = 'A tela do aplicativo já está pronta para revisão.'
    const secondText = 'Recebi! Vou conferir a versão para celular.'
    await chat.getByPlaceholder('Mensagem', { exact: true }).fill(firstText)
    await chat.getByPlaceholder('Mensagem', { exact: true }).press('Enter')
    await expect(peer.getByText(firstText, { exact: true }).last()).toBeVisible(
      { timeout: 15000 },
    )
    await peer.getByPlaceholder('Mensagem', { exact: true }).fill(secondText)
    await peer.getByPlaceholder('Mensagem', { exact: true }).press('Enter')
    await expect(
      chat.getByText(secondText, { exact: true }).last(),
    ).toBeVisible({ timeout: 15000 })
    if (process.env.CHAT_CAPTURE)
      await page
        .locator('.demo-frame')
        .screenshot({ path: process.env.CHAT_CAPTURE })
    await page.reload()
    await chat.getByText('Visitante convidado', { exact: true }).first().click()
    await expect(
      chat.getByText(secondText, { exact: true }).last(),
    ).toBeVisible()
    await second
      .frames()
      .find((f) => f.url().includes('workers.dev'))
      .evaluate(() => history.pushState({}, '', '#conversa'))
    await second.locator('#close-project').click()
    await expect(second.locator('dialog')).toBeHidden()
    await expect(second).toHaveURL(/#projetos$/)
  } finally {
    await guest.close()
  }
})
