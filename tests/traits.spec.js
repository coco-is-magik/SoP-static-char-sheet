import { test, expect } from '@playwright/test'
const label = (p, name) => p.getByLabel(name, { exact: true }).first()
const button = (p, name) => p.getByRole('button', { name, exact: true })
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
  await expect(p.locator('.status')).toHaveText('Saved locally')
})
test('overview keeps two stable trait slots and replaces choices inline at full budget', async ({
  page: p,
}) => {
  const panel = p.locator('[data-panel="Traits"]')
  await expect(panel).toBeVisible()
  await expect(panel).toContainText('0 of 2 spent')
  const first = label(p, 'Trait 1'),
    second = label(p, 'Trait 2')
  await second.selectOption('Criminal')
  await expect(first).toHaveValue('')
  await expect(second).toHaveValue('Criminal')
  const skill = label(p, 'Criminal skill')
  await expect(skill.locator('option')).toHaveText([
    'Choose…',
    'Disable Device',
    'Intimidate',
    'Sleight of Hand',
  ])
  await skill.selectOption('Intimidate')
  await expect(first).not.toContainText('Influence')
  await first.selectOption('Daysense')
  await label(p, 'Daysense class skill').selectOption('Survival')
  await expect(panel).toContainText('2 of 2 spent')
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  await expect(p.locator('.status')).toHaveText('Saved locally')
  await p.reload()
  await expect(skill).toHaveValue('Intimidate')
  await expect(label(p, 'Daysense class skill')).toHaveValue('Survival')
  await tab(p, 'Skills')
  await expect(label(p, 'Intimidate class skill')).toBeChecked()
  await expect(label(p, 'Intimidate override')).toHaveAttribute('placeholder', '+1')
  await expect(label(p, 'Survival class skill')).toBeChecked()
  await expect(label(p, 'Knowledge (Geography) override')).toHaveAttribute('placeholder', '+1')
  await tab(p, 'Overview')
  await second.selectOption('Influence')
  await expect(skill).toHaveCount(0)
  await expect(label(p, 'Influence skill')).toHaveValue('')
  await label(p, 'Influence skill').selectOption('Diplomacy')
  await first.selectOption('Gift for Magic')
  await expect(label(p, 'Daysense class skill')).toHaveCount(0)
  await label(p, 'Gift for Magic sphere').selectOption('Life')
  await first.selectOption('')
  await expect(label(p, 'Gift for Magic sphere')).toHaveCount(0)
  await expect(second).toHaveValue('Influence')
  await expect(panel).toContainText('1 of 2 spent')
  await tab(p, 'Skills')
  await expect(label(p, 'Diplomacy override')).toHaveAttribute('placeholder', '+1')
  await expect(label(p, 'Intimidate class skill')).not.toBeChecked()
  await expect(label(p, 'Intimidate override')).toHaveAttribute('placeholder', '+0')
})
test('a zero-budget save gets the standard allowance and can still use a drawback', async ({
  page: p,
}) => {
  await button(p, 'Characters').click()
  await p
    .getByRole('dialog')
    .locator('input[type=file]')
    .setInputFiles({
      name: 'legacy.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({
          version: 1,
          hero: { name: 'Legacy', budgets: [{ name: 'Traits', earned: 0 }] },
        }),
      ),
    })
  await expect(p.locator('.name')).toHaveText('Legacy')
  await expect(p.locator('#traits')).toContainText('0 of 2 spent')
  await label(p, 'Trait 1').selectOption('Deft Dodger')
  await p.locator('#traits summary').click()
  await label(p, 'Character drawback').selectOption('Doubt')
  await label(p, 'Trait 3').selectOption('Influence')
  await tab(p, 'Advancement')
  await button(p, 'Influence · choose skill → Overview').click()
  await label(p, 'Influence skill').selectOption('Sense Motive')
  await expect(p.locator('#traits')).toContainText('2 of 3 spent')
  await label(p, 'Character drawback').selectOption('')
  await expect(label(p, 'Trait 3')).toHaveCount(0)
  await expect(label(p, 'Trait 2')).toHaveValue('Influence')
})
