import { test, expect } from '@playwright/test'
const field = (page, name) => page.getByLabel(name, { exact: true }).first()
const button = (page, name) => page.getByRole('button', { name, exact: true })
const spheres = (page) => page.locator('[data-panel="Spheres & Talents"]')
async function tab(page, name) {
  if (await page.locator('nav').isHidden()) await button(page, 'Show sections').click()
  await button(page.locator('nav'), name).click()
}

test('exchange starting skills, advance, and restore the original class skills on mobile', async ({
  page,
}) => {
  test.setTimeout(50000)
  page.on('pageerror', (e) => {
    throw e
  })
  await page.setViewportSize({ width: 375, height: 810 })
  await page.goto('/')
  await field(page, 'Class').selectOption('Wizard')
  await tab(page, 'Skills')
  await expect(field(page, 'Spellcraft class skill')).toBeChecked()
  await field(page, 'Spellcraft ranks').fill('1')
  await button(page, 'Trade class skills for a tradition →').click()
  const panel = page.locator('#trade-tradition')
  await expect(panel).toContainText('Competent · 3 talents')
  await field(page, 'Trade tradition').selectOption('Thief')
  await expect(panel).toContainText('3 of 3 grants')
  const vocation = spheres(page)
    .locator('details')
    .filter({ has: page.locator('summary strong', { hasText: 'Vocation' }) })
  await expect(vocation.locator('summary')).toContainText('2 linked')
  await expect(
    vocation.getByRole('link', { name: 'Burglar (trade) [utility]', exact: true }),
  ).toHaveAttribute('href', /vocation#toc/)
  await expect(vocation.locator('.tradeTalents article').first()).toContainText(
    'Level 1 · Thief · Trade tradition · Granted',
  )
  await expect(field(page, 'Adroit bonus')).toHaveCount(0)
  await expect(page.getByText('Skill talents · 0 spent of 0', { exact: true })).toBeVisible()
  await tab(page, 'Skills')
  await expect(field(page, 'Spellcraft class skill')).not.toBeChecked()
  await expect(field(page, 'Spellcraft ranks')).toHaveValue('1')
  await expect(field(page, 'Disable Device class skill')).toBeChecked()
  await expect(field(page, 'Disable Device override')).toHaveAttribute('placeholder', '+4')
  await tab(page, 'Overview')
  await field(page, 'Add class').selectOption('Rogue')
  await tab(page, 'Spheres')
  await expect(panel).toContainText('Adroit · 6 talents')
  await field(page, 'Adroit bonus').selectOption('Infiltration: Light Touch')
  await field(page, 'Rogue · Multiclass trade talent').selectOption('Doctor')
  await expect(panel).toContainText('7 of 7 grants')
  await expect(vocation.locator('summary')).toContainText('5 linked')
  await expect(vocation.locator('.tradeTalents article').filter({ hasText: 'Doctor' })).toContainText(
    'Rogue · Multiclass trade talent',
  )
  const infiltration = spheres(page)
    .locator('details')
    .filter({ has: page.locator('summary strong', { hasText: 'Infiltration' }) })
  await expect(infiltration.getByRole('link', { name: 'Light Touch [utility]' })).toHaveAttribute(
    'href',
    /infiltration#toc/,
  )
  await expect(spheres(page).locator('.tradeTalents article')).toHaveCount(6)
  await panel.locator('summary').click()
  await field(page, 'Replace duplicate Disable Device').selectOption('')
  await expect(panel).toContainText('+4 when trained')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  await expect(page.locator('.status')).toHaveText('Saved locally')
  await page.reload()
  await tab(page, 'Skills')
  await expect(field(page, 'Disable Device override')).toHaveAttribute('placeholder', '+6')
  await button(page, 'Manage trade tradition →').click()
  await expect(field(page, 'Adroit bonus')).toHaveValue('Infiltration: Light Touch')
  await expect(field(page, 'Rogue · Multiclass trade talent')).toHaveValue('Doctor')
  await expect(vocation.locator('.tradeTalents article')).toHaveCount(5)
  await field(page, 'Trade tradition').selectOption('')
  await expect(spheres(page).locator('.tradeTalents')).toHaveCount(0)
  await tab(page, 'Skills')
  await expect(field(page, 'Spellcraft class skill')).toBeChecked()
  await expect(field(page, 'Spellcraft ranks')).toHaveValue('1')
  await expect(field(page, 'Disable Device override')).toHaveAttribute('placeholder', '+0')
})

test('custom trade choices stay separate from paid skill talents', async ({ page }) => {
  test.setTimeout(35000)
  await page.goto('/')
  await field(page, 'Class').selectOption('Bravo')
  await tab(page, 'Spheres')
  await field(page, 'Trade tradition').selectOption('Custom')
  await field(page, 'Trade talent 1').selectOption('Burglar')
  await field(page, 'Trade talent 2').selectOption('Spy')
  await field(page, 'Automatic skill').selectOption('Infiltration')
  await field(page, 'Trade talent 3').selectOption('Handler')
  await field(page, 'Trade talent 4').selectOption('Scout')
  await field(page, 'Adroit bonus').selectOption('Infiltration: Light Touch')
  await expect(page.locator('#trade-tradition')).toContainText('6 of 6 grants')
  await expect(
    field(page, 'Infiltration talent').locator('option', { hasText: 'Light Touch' }),
  ).toHaveCount(0)
  await expect(
    field(page, 'Vocation talent').locator('option', { hasText: 'Burglar (trade)' }),
  ).toHaveCount(0)
  await tab(page, 'Advancement')
  await expect(page.locator('main')).toContainText('Burglar (trade)')
  await expect(page.locator('main')).toContainText('Light Touch')
})

test('trade grants follow Vocation through a purchase, reload and change of tradition', async ({
  page,
}) => {
  test.setTimeout(40000)
  await page.goto('/')
  await field(page, 'Class').selectOption('Wizard')
  await tab(page, 'Spheres')
  await field(page, 'Trade tradition').selectOption('Custom')
  await field(page, 'Trade talent 1').selectOption('Virtuoso')
  await field(page, 'Virtuoso skill').selectOption({ label: 'Perform (dance) · spend 1 rank' })
  const panel = spheres(page)
  const grants = panel.locator('.tradeTalents article')
  const heading = panel.locator('button.summary').filter({ hasText: 'Vocation' }).first()
  await expect(grants).toContainText('Perform (dance)')
  await field(page, 'Vocation talent').selectOption('Doctor (trade) [utility]')
  await expect(heading).toContainText('Custom · 2 linked')
  await expect(grants).toHaveCount(1)
  await expect(grants).toContainText('Virtuoso')
  await expect(
    panel.getByText('Doctor (trade) [utility]', { exact: true }).filter({ visible: true }),
  ).toBeVisible()
  await expect(panel).toContainText('Skill talents · 1 spent of 0')
  await field(panel, 'Archived talents').check()
  await expect(grants).toHaveCount(0)
  await field(panel, 'Archived talents').uncheck()
  await expect(grants).toHaveCount(1)
  await expect(page.locator('.status')).toHaveText('Saved locally')
  await page.reload()
  await tab(page, 'Spheres')
  await heading.click()
  await expect(grants).toContainText('Perform (dance)')
  await field(page, 'Trade tradition').selectOption('Thief')
  await expect(heading).toContainText('Thief · 3 linked')
  await expect(grants).toHaveCount(2)
  await expect(grants.first()).toContainText('Burglar')
  await expect(panel).toContainText('Skill talents · 1 spent of 0')
  await field(page, 'Trade tradition').selectOption('')
  await expect(grants).toHaveCount(0)
  await expect(heading).toContainText('Grant inactive')
  await field(page, 'Trade tradition').selectOption('Custom')
  await expect(grants).toContainText('Perform (dance)')
  await expect(heading).toContainText('Custom · 2 linked')
})

test('a purchased Vocation keeps separate trade choices and a granted package lists its own bonus', async ({
  page,
}) => {
  test.setTimeout(40000)
  await page.goto('/')
  await field(page, 'Class').selectOption('Rogue')
  await tab(page, 'Spheres')
  await field(page, 'Skill sphere').selectOption('Vocation')
  await field(page, 'Trade tradition').selectOption('Custom')
  await field(page, 'Trade talent 1').selectOption('Dilettante')
  await field(page, 'Trade talent 2').selectOption('Dilettante')
  await field(page, 'Dilettante 1 · Skill 1').selectOption('Stealth')
  await field(page, 'Dilettante 2 · Skill 1').selectOption('Diplomacy')
  const panel = spheres(page)
  const copies = panel.locator('.tradeTalents article').filter({ hasText: 'Dilettante' })
  await expect(copies).toHaveCount(2)
  await expect(copies.first()).toContainText('Stealth')
  await expect(copies.last()).toContainText('Diplomacy')
  await expect(panel.locator('button.summary').filter({ hasText: 'Vocation' })).toContainText(
    'Skill · 2 linked',
  )
  await field(page, 'Automatic skill').selectOption('Performance')
  await field(page, 'Performance package').selectOption('Dance')
  await field(page, 'Performance · Dance bonus talent').selectOption('Averting Switch (dance)')
  const bonus = panel
    .locator('details')
    .filter({ hasText: 'Granted by Custom' })
    .getByRole('link', { name: 'Averting Switch (dance)' })
  await expect(bonus).toHaveAttribute('href', /performance#toc/)
  await expect(bonus).toContainText('Dance package · Granted')
  await expect(panel).toContainText('Skill talents · 1 spent of 0')
  await field(page, 'Trade tradition').selectOption('')
  await expect(panel.locator('.tradeTalents')).toHaveCount(0)
  await expect(field(panel, 'Vocation talent')).toBeVisible()
  await expect(panel).toContainText('Skill talents · 1 spent of 0')
})
