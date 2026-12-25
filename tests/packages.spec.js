import { test, expect } from '@playwright/test'
const field = (p, name) => p.getByLabel(name, { exact: true }).first()
const button = (p, name) => p.getByRole('button', { name, exact: true }).first()
async function tab(p, name) {
  if (await p.locator('nav').isHidden()) await button(p, 'Show sections').click()
  await button(p.locator('nav'), name).click()
}
test.beforeEach(async ({ page: p }) => {
  test.setTimeout(50000)
  p.on('pageerror', (e) => {
    throw e
  })
  await p.setViewportSize({ width: 375, height: 810 })
  await p.goto('/')
  await field(p, 'Class').selectOption('Rogue')
  await field(p, 'CON Base').fill('18')
  await tab(p, 'Spheres')
})

test('choose trade abilities, train a specific performance and restore after reload', async ({
  page: p,
}) => {
  await field(p, 'Trade tradition').selectOption('Custom')
  await field(p, 'Trade talent 1').selectOption('Loner')
  await field(p, 'Loner skill').selectOption('Heal')
  await field(p, 'Trade talent 2').selectOption('Strongarm')
  await field(p, 'Strongarm skill').selectOption('Ride')
  await field(p, 'Trade talent 3').selectOption('Strongarm')
  await expect(field(p, 'Strongarm skill')).toHaveCount(0)
  await field(p, 'Trade talent 4').selectOption('Virtuoso')
  await expect(field(p, 'Virtuoso skill')).toBeDisabled()
  await field(p, 'Train a Perform skill for Virtuoso').selectOption('Perform (dance)')
  await expect(field(p, 'Virtuoso skill')).toHaveValue('Perform (dance)')
  await expect(p.locator('.status')).toHaveText('Saved locally')
  await p.reload()
  await tab(p, 'Skills')
  await expect(field(p, 'Diplomacy override')).toHaveAttribute('placeholder', '+4')
  await expect(field(p, 'Heal override')).toHaveAttribute('placeholder', '+4')
  await expect(p.getByText('CON +4 · Loner', { exact: true })).toBeVisible()
  await expect(field(p, 'Perform (dance) override')).toHaveAttribute('placeholder', '+8')
  await expect(field(p, 'Perform (dance) ranks')).toHaveValue('1')
  await tab(p, 'Spheres')
  await field(p, 'Trade talent 3').selectOption('')
  await expect(field(p, 'Strongarm skill')).toHaveValue('Ride')
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
})

test('Faction package filters the talent picker and grants the right skill ranks', async ({
  page: p,
}) => {
  await field(p, 'Skill sphere').selectOption('Faction')
  const selection = field(p, 'Faction package')
  const list = field(p, 'Faction talent')
  await selection.selectOption('Retainer')
  const skill = field(p, 'Faction associated skill')
  await expect(skill.locator('option', { hasText: 'Appraise' })).toHaveCount(0)
  await skill.selectOption('Knowledge (local)')
  await expect(list.locator('option', { hasText: 'Armed Retainer' })).toHaveCount(1)
  await expect(list.locator('option', { hasText: 'Magical Armory' })).toHaveCount(0)
  await selection.selectOption('Supply')
  await expect(skill).toHaveCount(0)
  await expect(p.locator('#sphere-choices')).toContainText('Appraise · 1 sphere ranks')
  await expect(list.locator('option', { hasText: 'Armed Retainer' })).toHaveCount(0)
  await expect(list.locator('option', { hasText: 'Magical Armory' })).toHaveCount(1)
  await list.selectOption('Extra Faction Package')
  await skill.selectOption('Knowledge (Religion)')
  await expect(list.locator('option', { hasText: 'Armed Retainer' })).toHaveCount(1)
  await expect(p.locator('.status')).toHaveText('Saved locally')
  await p.reload()
  await tab(p, 'Spheres')
  await expect(selection).toHaveValue('Supply')
  await expect(skill).toHaveValue('Knowledge (Religion)')
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
})

test('a fixed Performance package grants a specialty to Virtuoso without buying ranks', async ({
  page: p,
}) => {
  await field(p, 'Trade tradition').selectOption('Charming Actor')
  await field(p, 'Automatic skill').selectOption('Performance (lyric)')
  await expect(field(p, 'Performance package')).toHaveCount(0)
  await field(p, 'Performance associated skill').selectOption('Perform (sing)')
  await field(p, 'Virtuoso skill').selectOption('Perform (sing)')
  await button(p.locator('#trade-tradition'), 'Add skill').click()
  await tab(p, 'Skills')
  await expect(field(p, 'Perform (sing) ranks')).toHaveValue('0')
  await expect(field(p, 'Perform (sing) override')).toHaveAttribute('placeholder', '+8')
  await expect(p.getByText('CON +4 · Virtuoso', { exact: true })).toBeVisible()
  await tab(p, 'Spheres')
  await field(p, 'Automatic skill').selectOption('Performance (act)')
  await expect(field(p, 'Performance associated skill')).toHaveValue('')
  await expect(field(p, 'Virtuoso skill')).toBeDisabled()
  await tab(p, 'Skills')
  await expect(field(p, 'Perform (sing) override')).toHaveAttribute('placeholder', '+0')
})

test('package bonus picks persist on mobile and stay free in the ledger, ranks and print', async ({
  page: p,
}) => {
  await tab(p, 'Overview')
  await field(p, 'Class level').fill('16')
  await tab(p, 'Spheres')
  await field(p, 'Skill sphere').selectOption('Performance')
  await field(p, 'Performance package').selectOption('Dance')
  const label = 'Performance · Dance bonus talent'
  const first = 'Averting Switch (dance)'
  const second = 'A Gilded Tower (act) [utility]'
  const panel = p.locator('#sphere-choices')
  await expect(field(p, label).locator('option', { hasText: 'Horizon Strider' })).toHaveCount(0)
  await tab(p, 'Advancement')
  await button(p, label + ' → Spheres').click()
  await field(p, label).selectOption(first)
  await expect(panel).toContainText('Perform (dance) · 5 sphere ranks')
  await expect(p.getByText('Skill talents · 1 spent of 0', { exact: true })).toBeVisible()
  await expect(panel.getByRole('link', { name: first })).toHaveAttribute('href', /performance#toc/)
  if (!(await field(p, 'Performance talent').count()))
    await p.locator('button.summary').filter({ hasText: '0 linked' }).first().click()
  await expect(field(p, 'Performance talent').locator('option', { hasText: first })).toHaveCount(0)
  await field(p, 'Performance talent').selectOption('Expanded Repertoire')
  await field(p, 'Performance package 2').selectOption('Act')
  await field(p, 'Performance · Act associated skill').selectOption('Perform (comedy)')
  await field(p, 'Performance · Act bonus talent').selectOption(second)
  await expect(panel).toContainText('Perform (dance) · 10 sphere ranks')
  await expect(panel).toContainText('Perform (comedy) · 10 sphere ranks')
  await expect(p.getByText('Skill talents · 2 spent of 0', { exact: true })).toBeVisible()
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  await expect(p.locator('.status')).toHaveText('Saved locally')
  await p.reload()
  await tab(p, 'Spheres')
  await expect(field(p, label)).toHaveValue(first)
  await expect(field(p, 'Performance · Act bonus talent')).toHaveValue(second)
  await tab(p, 'Advancement')
  await expect(button(p, label + ' → Spheres')).toHaveCount(0)
  await expect(p.locator('main')).toContainText(
    'Averting Switch (dance) · Skill talent · Performance · Dance package · Granted',
  )
  await expect(p.locator('.print')).toContainText(second + ' · Performance · Act package')
})
