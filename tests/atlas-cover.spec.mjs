import { test, expect } from '@playwright/test'
import { createHash } from 'node:crypto'
const frame = async (scene) =>
  createHash('sha256')
    .update(await scene.screenshot())
    .digest('hex')

test('a câmera do Atlas acompanha o ponteiro sem mover o botão de teste', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  const city = page.locator('.cover-art[data-live]'),
    button = page.locator('.cover-go')
  await expect(city).toBeInViewport()
  await page.evaluate(() => document.fonts.ready)
  const box = await city.boundingBox(),
    initialButton = await button.boundingBox()
  await page.mouse.move(box.x + box.width * 0.14, box.y + box.height * 0.55)
  await page.waitForTimeout(650)
  const left = await frame(city)
  await page.mouse.move(box.x + box.width * 0.86, box.y + box.height * 0.34)
  await expect.poll(() => frame(city)).not.toBe(left)
  expect(await button.boundingBox()).toEqual(initialButton)
  await button.click()
  await expect(page.locator('#workspace[open] #demo-title')).toHaveText(
    'Atlas de Rotas',
  )
})

test('o arraste gira a cidade sem abrir o Atlas no celular', async ({
  browser,
  baseURL,
}) => {
  const ctx = await browser.newContext({
    viewport: { width: 320, height: 568 },
    isMobile: true,
    hasTouch: true,
  })
  try {
    const page = await ctx.newPage()
    await page.goto(baseURL)
    await page.evaluate(() => document.fonts.ready)
    const scene = page.locator('.cover-art[data-live]')
    await expect(page.locator('.cover-go')).toBeInViewport({ ratio: 1 })
    const before = await frame(scene),
      box = await scene.boundingBox()
    const session = await ctx.newCDPSession(page),
      y = box.y + box.height * 0.5
    for (const [type, points] of [
      ['touchStart', [{ x: box.x + box.width * 0.22, y }]],
      ['touchMove', [{ x: box.x + box.width * 0.74, y }]],
      ['touchEnd', []],
    ])
      await session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points,
      })
    await expect.poll(() => frame(scene)).not.toBe(before)
    await expect(page.locator('dialog')).not.toBeVisible()
    await page.locator('.cover-go').tap()
    await expect(page.locator('#demo-title')).toHaveText('Atlas de Rotas')
  } finally {
    await ctx.close()
  }
})

test('a maquete respeita movimento reduzido e pode ser girada pelo teclado', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const city = page.locator('.cover-art[data-live]')
  await city.focus()
  const initial = await frame(city)
  await city.hover({ position: { x: 30, y: 30 } })
  expect(await frame(city)).toBe(initial)
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => frame(city)).not.toBe(initial)
  await page.keyboard.press('Home')
  await expect.poll(() => frame(city)).toBe(initial)
})

test('sem WebGL a capa mostra a maquete e permite testar o projeto', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind === 'webgl' ? null : original.call(this, kind, ...args)
    }
  })
  await page.goto('/')
  const stage = page.locator('.cover-art')
  await expect(stage).not.toHaveAttribute('data-live', '')
  expect(
    await stage
      .locator('img')
      .evaluate((el) => el.complete && el.naturalWidth > 0),
  ).toBe(true)
  await page.locator('.cover-go').click()
  await expect(page.locator('#workspace[open] #demo-title')).toHaveText(
    'Atlas de Rotas',
  )
})
