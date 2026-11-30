import { test, expect } from '@playwright/test'

async function assertSeparateAreas(page) {
  const collisions = await page
    .locator('.project-card, .experiment')
    .evaluateAll((cards) => {
      const failures = []
      for (const card of cards) {
        const bounds = card.getBoundingClientRect()
        const image = card
          .querySelector('.work-picture, .experiment-art')
          .getBoundingClientRect()
        for (const text of card.querySelectorAll(
          'h3, p, .work-meta, .work-open',
        )) {
          const box = text.getBoundingClientRect()
          const width =
            Math.min(image.right, box.right) - Math.max(image.left, box.left)
          const height =
            Math.min(image.bottom, box.bottom) - Math.max(image.top, box.top)
          if (
            (width > 1 && height > 1) ||
            box.right > bounds.right + 1 ||
            box.bottom > bounds.bottom + 1
          )
            failures.push(text.textContent)
        }
      }
      return failures
    })
  expect(collisions).toEqual([])
}
test('a imagem de cada card respeita o espaço do texto com busca e filtros', async ({
  page,
}) => {
  await page.goto('/#projetos')
  await page.evaluate(() => document.fonts.ready)
  for (const width of [320, 390, 550, 660, 700, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 850 })
    await page.getByRole('button', { name: 'Todos', exact: true }).click()
    await expect(page.locator('.project-card')).toHaveCount(10)
    await assertSeparateAreas(page)
    if (width > 550) {
      const cards = await page
        .locator('.work-feature')
        .evaluateAll((items) =>
          items.map((item) => item.getBoundingClientRect().top),
        )
      expect(Math.abs(cards[0] - cards[1])).toBeLessThan(1)
    }
    await page.getByRole('button', { name: 'Ferramentas', exact: true }).click()
    await assertSeparateAreas(page)
    await page.getByRole('searchbox').fill('picker')
    await expect(page.locator('.project-card')).toHaveCount(1)
    await assertSeparateAreas(page)
    await page.getByRole('searchbox').fill('')
  }
})
test('o estúdio altera a geometria e exporta um PNG', async ({ page }) => {
  await page.goto('/#projeto/estudio-de-formas')
  const canvas = page.locator('.studio-view canvas')
  const original = await canvas.evaluate((el) => el.toDataURL())
  await page.getByLabel('Geometria').selectOption('anel')
  await expect
    .poll(() =>
      canvas.evaluate((el) => el.toDataURL() !== '' && el.toDataURL().length),
    )
    .not.toBe(original.length)
  await page.getByLabel('Material').selectOption('prata')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar PNG' }).click()
  expect((await download).suggestedFilename()).toBe('forma-anel-prata.png')
})
test('Esc dentro do painel de entregas devolve o foco ao card', async ({
  page,
}) => {
  await page.goto('/#projetos')
  const link = page.getByRole('link', { name: 'Testar Motoboy Manager' })
  await link.click()
  await page
    .frameLocator('.demo-frame')
    .getByRole('button', { name: 'Motoboys', exact: true })
    .first()
    .click()
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog')).toBeHidden()
  await expect(link).toBeFocused()
  await expect(page).toHaveURL(/#projetos$/)
})
