import { expect, test } from '@playwright/test'

test.use({ isMobile: true, hasTouch: true, viewport: { width: 375, height: 760 } })
test.beforeEach(async ({ page }) => {
  test.setTimeout(75000)
  await page.goto('/')
  await expect(page.locator('.showSections')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
})

// A control can be inside the layout viewport yet completely outside the
// zoomed screen. Check the visible bounds and tap at real touch coordinates.
async function onScreen(control) {
  await expect
    .poll(() =>
      control.evaluate((el) => {
        const r = el.getBoundingClientRect(),
          v = visualViewport
        return (
          r.width > 0 &&
          r.height > 0 &&
          r.left >= v.offsetLeft - 1 &&
          r.top >= v.offsetTop - 1 &&
          r.right <= v.offsetLeft + v.width + 1 &&
          r.bottom <= v.offsetTop + v.height + 1
        )
      }),
    )
    .toBe(true)
}
async function tapVisible(p, control) {
  await onScreen(control)
  const [x, y] = await control.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return [
      r.left + r.width / 2 - visualViewport.offsetLeft,
      r.top + r.height / 2 - visualViewport.offsetTop,
    ]
  })
  await p.touchscreen.tap(x, y)
}

test('zoom keeps the bottom section button, last section and dialog controls reachable', async ({
  page: p,
}) => {
  const client = await p.context().newCDPSession(p)
  await p.evaluate(() => window.scrollTo(0, 550))
  await client.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1.9 })
  const menu = p.locator('#sheetNav'),
    trigger = p.locator('.showSections')
  await onScreen(trigger)
  await tapVisible(p, trigger)
  await expect(menu).toBeVisible()
  await onScreen(menu)
  const last = menu.getByRole('button', { name: 'Optional Rules' })
  await menu.evaluate((el) => (el.scrollTop = el.scrollHeight))
  await tapVisible(p, last)
  await expect(trigger).toHaveText('Optional Rules')
  await tapVisible(p, trigger)
  await onScreen(last)
  await tapVisible(p, menu.getByRole('button', { name: 'Hide sections' }))
  await p.locator('.tools .export').evaluate((el) => el.click())
  const dialog = p.locator('dialog')
  await onScreen(dialog)
  await dialog.evaluate((el) => (el.scrollTop = el.scrollHeight))
  await onScreen(dialog.getByRole('button', { name: 'Print / Save PDF' }))
  await dialog.evaluate((el) => (el.scrollTop = 0))
  await tapVisible(p, dialog.getByRole('button', { name: 'Close' }))
  await expect(dialog).toHaveCount(0)
  await expect.poll(() => p.evaluate(() => visualViewport.scale)).toBeCloseTo(1.9)
})

test('an open keyboard leaves the focused editor and navigation reachable without trapping page scroll', async ({
  page: p,
}) => {
  const name = p.getByLabel('Character name', { exact: true }).first()
  await name.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await name.tap()
  await expect(name).toBeFocused()
  // Simulate both browser keyboard policies, resizing only the visual
  // viewport on iOS, or resizing all the content on Android.
  await p.evaluate(() => {
    Object.defineProperty(visualViewport, 'height', { configurable: true, value: 310 })
    visualViewport.dispatchEvent(new Event('resize'))
  })
  const button = p.locator('.showSections')
  await onScreen(button)
  await onScreen(name)
  expect((await name.boundingBox()).y + (await name.boundingBox()).height).toBeLessThan(
    (await button.boundingBox()).y,
  )
  await expect(p.locator('.sticky')).toHaveCSS('position', 'relative')
  await p.evaluate(() => window.scrollBy(0, 500))
  await expect.poll(async () => (await name.boundingBox()).y).toBeLessThan(0)
  // A toolbar appearing during a swipe must not scroll back to an old input.
  await p.evaluate(() => {
    Object.defineProperty(visualViewport, 'height', { configurable: true, value: 275 })
    visualViewport.dispatchEvent(new Event('resize'))
  })
  await expect.poll(async () => (await button.boundingBox()).y).toBeLessThan(230)
  expect((await name.boundingBox()).y).toBeLessThan(0)
  await p.evaluate(() => {
    delete visualViewport.height
    visualViewport.dispatchEvent(new Event('resize'))
  })
  await expect(p.locator('.sticky')).toHaveCSS('position', 'sticky')
  await name.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await p.setViewportSize({ width: 375, height: 320 })
  await onScreen(name)
  await tapVisible(p, button)
  await onScreen(p.locator('#sheetNav'))
  await p.setViewportSize({ width: 760, height: 375 })
  await onScreen(p.locator('#sheetNav'))
  await tapVisible(p, p.locator('nav').getByRole('button', { name: 'Skills' }))
  await expect(button).toHaveText('Skills')
  await onScreen(button)
})

test('score and skill fields stay at least 16px and long character details fit a narrow phone', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 640 })
  const checkFields = async (selector) => {
    const sizes = await p
      .locator(selector)
      .evaluateAll((fields) => fields.map((el) => parseFloat(getComputedStyle(el).fontSize)))
    expect(sizes.length).toBeGreaterThan(0)
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(16)
  }
  await checkFields('.scores input')
  const checkWidths = async () => {
    expect(
      await p.evaluate(() =>
        [...document.querySelectorAll('html, .scroller, .inside, .panel, dialog[open]')]
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => [el.closest('[data-panel]')?.dataset.panel, el.scrollWidth, el.clientWidth]),
      ),
    ).toEqual([])
  }
  await checkWidths()
  await p.getByRole('button', { name: 'Point Buy' }).tap()
  await checkWidths()
  await p.getByRole('button', { name: 'Close' }).tap()
  await p.getByLabel('Character name', { exact: true }).first().fill('LongCharacterName'.repeat(6))
  await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await onScreen(p.locator('footer .offlineLink'))
  await tapVisible(p, p.locator('.showSections'))
  await tapVisible(p, p.locator('nav').getByRole('button', { name: 'Skills' }))
  await checkFields('.rankTable select')
  await checkWidths()
  const row = p.locator('.rankTable tbody tr').first()
  await row.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  for (const control of await row.locator('button, input, select').all()) await onScreen(control)
  await tapVisible(p, row.getByRole('button', { name: /Increase .* ranks/ }))
  await expect(row.locator('.step input')).toHaveValue('1')
  expect(await p.evaluate(() => [scrollX, visualViewport.offsetLeft, visualViewport.scale])).toEqual([
    0, 0, 1,
  ])
})
