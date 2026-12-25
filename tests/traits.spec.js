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
test('extra campaign trait separates the active AP at full budget and keeps its benefit across toggles', async ({
  page: p,
}) => {
  const path = 'Curse of the Crimson Throne'
  const first = label(p, 'Trait 1')
  const second = label(p, 'Trait 2')
  const campaign = label(p, 'Campaign trait')
  const rule = label(p, 'Extra campaign trait')
  const skill = label(p, 'Addicted Friend skill')
  const panel = p.locator('#traits')
  await tab(p, 'Optional Rules')
  await expect(rule).not.toBeChecked()
  await label(p, 'Adventure Path').selectOption(path)
  await tab(p, 'Overview')
  await expect(campaign).toHaveCount(0)
  await first.selectOption('Drug Addict')
  await label(p, 'Drug Addict benefit').selectOption('Addicted Friend')
  await skill.selectOption('Knowledge (local)')
  await second.selectOption('Deft Dodger')
  await expect(panel).toContainText('2 of 2 spent')
  await tab(p, 'Optional Rules')
  await rule.check()
  await tab(p, 'Overview')
  await expect(panel).toContainText('1 of 2 spent')
  await expect(panel).toContainText('Campaign 1 of 1')
  await expect(first).toHaveValue('')
  await expect(second).toHaveValue('Deft Dodger')
  await expect(campaign).toHaveValue('Drug Addict')
  await expect(skill).toHaveValue('Knowledge (local)')
  await campaign.selectOption('')
  await expect(skill).toHaveCount(0)
  for (const field of [first, second]) {
    await expect(field).not.toContainText('Drug Addict')
    await expect(field).not.toContainText('Cryptwood Survivor')
  }
  await first.selectOption('Criminal')
  await label(p, 'Criminal skill').selectOption('Intimidate')
  await expect(panel).toContainText('2 of 2 spent')
  await expect(panel).toContainText('Campaign 0 of 1')
  await expect(campaign.locator('optgroup option')).toHaveCount(5)
  await expect(campaign).not.toContainText('Influence')
  await campaign.selectOption('Drug Addict')
  await label(p, 'Drug Addict benefit').selectOption('Addicted Friend')
  await skill.selectOption('Gather Information')
  await expect(panel).toContainText('2 of 2 spent')
  await expect(panel.getByRole('alert')).toHaveCount(0)
  await expect(p.locator('.status')).toHaveText('Saved locally')
  await p.reload()
  await expect(campaign).toHaveValue('Drug Addict')
  await expect(skill).toHaveValue('Gather Information')
  await tab(p, 'Skills')
  await expect(label(p, 'Gather Information override')).toHaveAttribute('placeholder', '+2')
  await tab(p, 'Advancement')
  await expect(p.locator('[data-panel="Selection Budgets"]')).toContainText('Drug Addict')
  await button(p, 'Edit in Overview').click()
  await expect(first).toHaveValue('Criminal')
  await tab(p, 'Optional Rules')
  await rule.uncheck()
  await tab(p, 'Overview')
  await expect(campaign).toHaveCount(0)
  await expect(panel).toContainText('3 of 2 spent')
  await expect(panel.getByRole('alert')).toBeVisible()
  await expect(skill).toHaveValue('Gather Information')
  await first.selectOption('')
  await expect(panel).toContainText('2 of 2 spent')
  await expect(first).toHaveValue('Drug Addict')
  await expect(panel.getByRole('alert')).toHaveCount(0)
})
test('the reserved slot works without an AP and cannot be used for an ordinary pick or exchange', async ({
  page: p,
}) => {
  await tab(p, 'Optional Rules')
  await label(p, 'Extra campaign trait').check()
  await tab(p, 'Overview')
  const campaign = label(p, 'Campaign trait')
  await expect(campaign).not.toContainText('Framed')
  await expect(campaign).not.toContainText('Criminal')
  await campaign.selectOption('Cryptwood Survivor')
  await label(p, 'Cryptwood Survivor terrain').selectOption('Forest')
  await expect(p.locator('#traits')).toContainText('0 of 2 spent')
  await p.locator('#traits summary').click()
  await label(p, 'Starting traits').fill('0')
  await expect(label(p, 'Trait 1')).toHaveCount(0)
  await expect(campaign).toHaveValue('Cryptwood Survivor')
  await campaign.selectOption('Shifty')
  await expect(label(p, 'Cryptwood Survivor terrain')).toHaveCount(0)
  await label(p, 'Character drawback').selectOption('Doubt')
  await label(p, 'Trait 1').selectOption('Deft Dodger')
  await expect(p.locator('#traits')).toContainText('1 of 1 spent')
  await p.emulateMedia({ media: 'print' })
  await expect(p.locator('.print')).toContainText('Campaign trait: Shifty')
})
