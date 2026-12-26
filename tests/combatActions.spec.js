import { test, expect } from '@playwright/test'
const field = (p, name) => p.getByLabel(name, { exact: true }).first()
const button = (p, name) => p.getByRole('button', { name, exact: true }).first()
async function tab(p, name) {
  if (await p.locator('nav').isHidden()) await button(p, 'Show sections').click()
  await button(p.locator('nav'), name).click()
}
test.beforeEach(async ({ page: p }) => {
  test.setTimeout(40000)
  p.on('pageerror', (e) => {
    throw e
  })
  await p.setViewportSize({ width: 375, height: 820 })
  await p.goto('/')
  await field(p, 'Class').selectOption('Incanter')
})
test('combat reference moves concentration with Easy Focus and keeps the initial cast separate', async ({
  page: p,
}) => {
  const panel = p.locator('#combat-actions')
  const group = (t) => panel.locator('[data-timing="' + t + '"]')
  await tab(p, 'Combat')
  await expect(group('Standard').getByText('Concentrate', { exact: true })).toBeVisible()
  await tab(p, 'Spheres')
  await field(p, 'Drawback').selectOption('Verbal Casting')
  await field(p, 'Drawback').selectOption('Draining Casting')
  await field(p, 'Boon').selectOption('Easy Focus')
  await field(p, 'Magic sphere').selectOption('Destruction')
  await tab(p, 'Combat')
  await expect(group('Move').getByText('Concentrate', { exact: true })).toBeVisible()
  await expect(group('Move').getByRole('link', { name: /Easy Focus/ })).toHaveAttribute(
    'href',
    /casting-traditions/,
  )
  await expect(group('Standard')).not.toContainText('Concentrate')
  await expect(group('Standard')).toContainText('Destructive Blast')
  await field(panel, 'Filter by action type').selectOption('Move')
  await expect(group('Standard')).toHaveCount(0)
  await field(panel, 'Search combat actions').fill('stand up')
  await expect(panel.getByText('Stand up from prone')).toBeVisible()
  for (const width of [375, 1280]) {
    await p.setViewportSize({ width, height: 820 })
    expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBeTruthy()
  }
})
test('custom combat actions persist on the phone, can change timing and can be removed', async ({
  page: p,
}) => {
  const panel = p.locator('#combat-actions')
  const group = (t) => panel.locator('[data-timing="' + t + '"]')
  await tab(p, 'Combat')
  await button(panel, 'Add combat action').click()
  await field(panel, 'Action name').fill('Signal the lookout')
  await panel.getByRole('combobox', { name: 'Action type', exact: true }).selectOption('Swift')
  await field(panel, 'Action notes').fill('Once per encounter')
  await button(panel, 'Save action').click()
  await expect(group('Swift')).toContainText('Once per encounter')
  await button(panel, 'Edit timing').click()
  await field(panel, 'Timing for Signal the lookout').selectOption('Immediate')
  await expect(group('Immediate')).toContainText('Signal the lookout')
  await expect(p.locator('.status')).toHaveText('Saved locally')
  await expect(p.locator('footer .offlineLink')).toHaveText('Ready offline', { timeout: 10000 })
  await p.context().setOffline(true)
  await p.reload()
  await tab(p, 'Combat')
  await expect(group('Immediate')).toContainText('Signal the lookout')
  await button(panel, 'Edit timing').click()
  await button(panel, 'Remove Signal the lookout').click()
  await expect(panel).not.toContainText('Signal the lookout')
})
