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
      await page.goto('/')
      const stage = page.locator('.forms-stage[data-renderer]'),
        canvas = stage.locator('canvas')
      await expect(canvas).toBeVisible()
      if (fallback)
        await expect(stage).toHaveAttribute('data-renderer', 'canvas')
      const box = await stage.boundingBox()
      await page.mouse.move(box.x + box.width * 0.15, box.y + box.height * 0.25)
      await page.waitForTimeout(700)
      const left = await signature(canvas)
      await page.mouse.move(box.x + box.width * 0.86, box.y + box.height * 0.78)
      await expect.poll(() => signature(canvas)).not.toBe(left)
      await page
        .getByRole('link', { name: 'Estúdio de formas', exact: true })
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
    await page.goto(baseURL)
    const stage = page.locator('.forms-stage[data-renderer]'),
      canvas = stage.locator('canvas')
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
  await page.goto('/')
  const stage = page.locator('.forms-stage[data-renderer]'),
    canvas = stage.locator('canvas')
  await expect(canvas).toBeVisible()
  const before = await signature(canvas)
  await stage.hover()
  expect(await signature(canvas)).toBe(before)
  await stage.focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => signature(canvas)).not.toBe(before)
})
