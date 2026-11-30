import { test, expect } from '@playwright/test'
import { createHash } from 'node:crypto'

async function signature(canvas) {
  return createHash('sha256')
    .update(await canvas.screenshot())
    .digest('hex')
}

for (const fallback of [false, true]) {
  test(
    'formas acompanham o ponteiro ' +
      (fallback ? 'sem WebGL' : 'no renderizador padrão'),
    async ({ page }) => {
      if (fallback)
        await page.addInitScript(() => {
          const original = HTMLCanvasElement.prototype.getContext
          HTMLCanvasElement.prototype.getContext = function (type, ...args) {
            if (type === 'webgl') return null
            return original.call(this, type, ...args)
          }
        })
      await page.setViewportSize({ width: 906, height: 857 })
      await page.goto('/#laboratorio')
      const stage = page.locator('.forms-stage[data-renderer]'),
        canvas = stage.locator('canvas')
      await page.locator('.forms-stage').scrollIntoViewIfNeeded()
      await expect(canvas).toBeVisible()
      if (fallback)
        await expect(stage).toHaveAttribute('data-renderer', 'canvas')
      await page.getByRole('button', { name: /Estúdio de formas/ }).click()
      const box = await stage.boundingBox()
      await page.mouse.move(box.x + box.width * 0.15, box.y + box.height * 0.25)
      await page.waitForTimeout(700)
      const left = await signature(canvas)
      await page.mouse.move(box.x + box.width * 0.86, box.y + box.height * 0.78)
      await expect.poll(() => signature(canvas)).not.toBe(left)
      await page
        .locator('.orbit-dock')
        .getByRole('link', { name: 'Testar Estúdio de formas', exact: true })
        .click()
      await expect(page.locator('dialog .studio-view canvas')).toBeVisible()
    },
  )
}

test('arrastar no celular gira a cena sem abrir o estúdio', async ({
  browser,
  baseURL,
}) => {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
  })
  try {
    const page = await ctx.newPage()
    await page.goto(new URL('/#laboratorio', baseURL).href)
    const stage = page.locator('.forms-stage[data-renderer]'),
      canvas = stage.locator('canvas')
    await page.locator('.forms-stage').scrollIntoViewIfNeeded()
    await expect(canvas).toBeVisible()
    const box = await stage.boundingBox(),
      before = await signature(canvas)
    const cdp = await ctx.newCDPSession(page)
    const y = box.y + 0.5 * box.height
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: box.x + 0.25 * box.width, y }],
    })
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: box.x + 0.75 * box.width, y }],
    })
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    })
    await expect.poll(() => signature(canvas)).not.toBe(before)
    await expect(page.locator('dialog')).not.toBeVisible()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
  } finally {
    await ctx.close()
  }
})

test('movimento reduzido mantém a cena estável e permite girar com as setas', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#laboratorio')
  const stage = page.locator('.forms-stage[data-renderer]'),
    canvas = stage.locator('canvas')
  await page.locator('.forms-stage').scrollIntoViewIfNeeded()
  await expect(canvas).toBeVisible()
  // Compare sampled colors so compositor rounding cannot be mistaken for motion.
  async function sample() {
    const png = (await canvas.screenshot()).toString('base64')
    return page.evaluate(async (encoded) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + encoded
      await img.decode()
      const thumbnail = new OffscreenCanvas(64, 40).getContext('2d')
      thumbnail.drawImage(img, 0, 0, 64, 40)
      return Array.from(thumbnail.getImageData(0, 0, 64, 40).data)
    }, png)
  }
  const before = await sample()
  async function difference() {
    const now = await sample()
    return (
      now.reduce((sum, value, i) => sum + Math.abs(value - before[i]), 0) /
      now.length
    )
  }
  await stage.hover()
  expect(await difference()).toBeLessThan(0.2)
  await stage.focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(difference).toBeGreaterThan(0.4)
})

test('cada destino abre seu aplicativo e devolve o foco ao visitante', async ({
  page,
}) => {
  await page.goto('/#laboratorio')
  for (const [name, id] of [
    ['Atlas de Rotas', 'atlas-de-rotas'],
    ['ProjectChat', 'projectchat'],
    ['Estúdio de formas', 'estudio-de-formas'],
  ]) {
    const choice = page
      .locator('.destination-picker')
      .getByRole('button', { name: new RegExp(name) })
    await choice.click()
    await expect(choice).toHaveAttribute('aria-pressed', 'true')
    const enter = page.locator('.orbit-dock').getByRole('link', {
      name: 'Testar ' + name,
      exact: true,
    })
    await expect(enter).toHaveAttribute('href', '#projeto/' + id)
    await enter.click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(
      page
        .getByRole('dialog')
        .getByRole('heading', { name, exact: true })
        .first(),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Voltar ao portfólio' }).click()
    await expect(page.getByRole('dialog')).not.toBeVisible()
    await expect(enter).toBeFocused()
  }
})
