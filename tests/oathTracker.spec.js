import { test, expect } from '@playwright/test'
const field = (p, name) => p.getByLabel(name, { exact: true }).first()
const button = (p, name) => p.getByRole('button', { name, exact: true }).first()
async function tab(p, name) {
  if (await p.locator('nav').isHidden()) await button(p, 'Show sections').click()
  await button(p.locator('nav'), name).click()
}
test.beforeEach(async ({ page: p }) => {
  test.setTimeout(95000)
  p.on('pageerror', (e) => {
    throw e
  })
  await p.setViewportSize({ width: 375, height: 812 })
  await p.goto('/')
  await field(p, 'Class').selectOption('Incanter')
  await field(p, 'Class level').fill('6')
  await field(p, 'Class level').blur()
})
test('sworn Forbidden Knowledge, constant apparatus and innate curse survive time and reload', async ({
  page: p,
}) => {
  await tab(p, 'Abilities')
  const tracker = p.locator('#oaths')
  await field(p, 'Swear an oath').selectOption('Oath of Forbidden Knowledge')
  await field(p, 'Permanent severance').selectOption('Cognitive Block')
  await expect(tracker).toContainText('4 available')
  await field(p, 'Oath boon').selectOption('Imbued Spell')
  await button(p, 'Add boon').click()
  await field(p, 'Apparatus effect').fill('Silver ward')
  await field(p, 'Complexity').fill('5')
  await expect(tracker).toContainText('CL 6 · complexity 5 / 5')
  await tracker.locator('summary').filter({ hasText: 'Additional modifiers' }).first().click()
  await button(tracker, '+ Add modifier').click()
  await field(tracker, 'Applies to').selectOption('Initiative')
  await expect(tracker).toContainText('0 available')
  expect(await p.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(375)
  await tab(p, 'Spheres')
  await field(p, 'Drawback').selectOption('Innate Curse [Apoc]')
  await field(p, 'Innate Curse Oracle curse').selectOption('Lame')
  await expect(p.locator('main')).toContainText('Concentration -4')
  await tab(p, 'Effects')
  const live = p.locator('#persistent')
  await expect(live).toContainText('Lame')
  await expect(live).toContainText('Cognitive Block')
  await expect(live).toContainText('Silver ward')
  await button(p, 'Next round').click()
  await button(live, 'Suppress Silver ward').click()
  await expect(live).toContainText('Suppressed')
  await expect(p.locator('.status')).toHaveText('Saved locally')
  await p.reload()
  await tab(p, 'Effects')
  await button(live, 'Restore Silver ward').click()
  await expect(live).toContainText('Initiative +1')
  expect(await p.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(375)
  await tab(p, 'Abilities')
  await tracker.locator('.sworn summary').first().click()
  await field(p, 'Oath of Forbidden Knowledge status').selectOption('Broken')
  await expect(tracker).toContainText('No oath currently upheld')
  await tab(p, 'Effects')
  await expect(live).toContainText('Defiance')
  await expect(live).not.toContainText('Cognitive Block')
  await expect(p.locator('#strain')).toHaveCount(0)
})
test('a casting focus and a matching sworn oath share a single severance and separate budgets', async ({
  page: p,
}) => {
  await tab(p, 'Spheres')
  await field(p, 'Drawback').selectOption('Oathbound Casting [DbH]')
  await field(p, 'Oathbound Casting Oath').selectOption('Oath of Forbidden Knowledge')
  await field(p, 'Permanent severance').selectOption('Cognitive Block')
  await tab(p, 'Abilities')
  await expect(p.locator('#oaths')).toContainText('0 earned')
  await field(p, 'Swear an oath').selectOption('Oath of Forbidden Knowledge')
  await expect(field(p, 'Permanent severance')).toHaveValue('Cognitive Block')
  await expect(p.locator('#oaths')).toContainText('4 available')
  await tab(p, 'Spheres')
  await expect(p.locator('main')).toContainText('Concentration -4')
  await expect(p.locator('main')).toContainText('Drawback balance: 4')
  await button(p, 'Manage oath →').click()
  await expect(p.locator('#oaths')).toBeVisible()
  await p.locator('#oaths .sworn summary').click()
  await field(p, 'Permanent severance').selectOption('Fugue')
  await expect(p.locator('#oaths')).toContainText('2 available')
  await button(p.locator('#oaths'), 'Track strain →').click()
  await expect(p.locator('#strain')).toBeInViewport()
  await tab(p, 'Spheres')
  await expect(p.locator('main')).toContainText('Drawback balance: 2')
  await tab(p, 'Abilities')
  await p.locator('#oaths .sworn summary').click()
  await button(p.locator('#oaths'), 'Remove Oath of Forbidden Knowledge').click()
  await tab(p, 'Spheres')
  await expect(field(p, 'Permanent severance')).toHaveValue('Fugue')
})
test('variable cost Drawback grants only its assigned credits and recovers after atonement', async ({
  page: p,
}) => {
  await tab(p, 'Abilities')
  const tracker = p.locator('#oaths')
  await field(tracker, 'Swear an oath').selectOption('Oath against Harm')
  await field(tracker, 'Oath boon').selectOption('Drawback')
  await field(tracker, 'Oath points').selectOption('3')
  await button(tracker, 'Add boon').click()
  await expect(tracker).toContainText('1 available')
  await tab(p, 'Spheres')
  await expect(p.locator('main')).toContainText('Drawback balance: 3')
  for (const [state, credits] of [
    ['Broken', 0],
    ['Kept', 3],
  ]) {
    await tab(p, 'Abilities')
    await tracker.locator('.sworn summary').first().click()
    await field(tracker, 'Oath against Harm status').selectOption(state)
    await tab(p, 'Spheres')
    await expect(p.locator('main')).toContainText('Drawback balance: ' + credits)
  }
})

async function addImbued(p) {
  await tab(p, 'Abilities')
  const tracker = p.locator('#oaths')
  await field(tracker, 'Swear an oath').selectOption('Oath against Harm')
  await field(tracker, 'Oath boon').selectOption('Imbued Spell')
  await button(tracker, 'Add boon').click()
  return tracker
}

test('guided Imbued Spell links the power and applies a legal effect on mobile after reload', async ({
  page: p,
}) => {
  const t = await addImbued(p)
  const panel = t.locator('.apparatus')
  const power = field(panel, 'Apparatus power')
  await expect(panel.getByRole('link', { name: /Craft Apparatus/ })).toHaveAttribute(
    'href',
    /magical-items#toc115$/,
  )
  await power.selectOption('Totem')
  await expect(panel).toContainText('rounds → hours +6')
  await expect(panel).toContainText('Over the cap by 2')
  await expect(panel.getByRole('link', { name: /War item rules/ })).toHaveAttribute(
    'href',
    /magical-items#toc40$/,
  )
  await power.selectOption('Deflection')
  await expect(t).toContainText('CL 6 · complexity 5 / 5')
  await expect(t).toContainText('Armor class +2 Deflection')
  await expect(panel.getByRole('link', { name: /Deflection/ })).toHaveAttribute(
    'href',
    /protection#toc1$/,
  )
  await expect(p.locator('.status')).toHaveText('Saved locally')
  await p.reload()
  await tab(p, 'Effects')
  const live = p.locator('#persistent')
  await expect(live).toContainText('Armor class +2 Deflection')
  await expect(live.getByRole('link', { name: /Protection power/ })).toHaveAttribute(
    'href',
    /magical-items#toc36$/,
  )
  await button(live, 'Suppress Deflection').click()
  await expect(live).not.toContainText('Armor class +2 Deflection')
  await button(live, 'Restore Deflection').click()
  await expect(live).toContainText('Armor class +2 Deflection')
  await tab(p, 'Abilities')
  await t.locator('.boon summary').first().click()
  await expect(power).toHaveValue('Deflection')
  await power.selectOption('Armored Magic')
  await field(panel, 'Barrier').selectOption('Shield')
  await expect(t).not.toContainText('Armor class +2 Shield')
  await panel.locator('summary').filter({ hasText: 'Talents and complexity' }).click()
  await field(panel, 'GM-approved complexity adjustment').fill('-1')
  await field(panel, 'Reason for adjustment').fill('Agreed limitation')
  await expect(t).toContainText('Armor class +2 Shield')
  expect(await p.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(375)
})
test('published examples are linked and custom effects are preserved when exploring the picker', async ({
  page: p,
}) => {
  const t = await addImbued(p)
  const panel = t.locator('.apparatus')
  await field(panel, 'Published apparatus example').selectOption('Boots of Striding')
  await expect(panel.getByRole('link', { name: /Boots of Striding/ })).toHaveAttribute(
    'href',
    /apparatuses#toc10$/,
  )
  await field(panel, 'Apparatus effect').fill('Custom stride')
  await field(panel, 'Complexity').fill('4')
  await field(panel, 'Apparatus power').selectOption('Continual cure')
  await expect(panel).toContainText('Fast healing 1')
  await field(panel, 'Extra fast healing').selectOption('2')
  await expect(panel).toContainText('Fast healing 3')
  await field(panel, 'Apparatus power').selectOption('')
  await expect(field(panel, 'Apparatus effect')).toHaveValue('Custom stride')
  await expect(field(panel, 'Complexity')).toHaveValue('4')
})
test('immunities can be filled out of order, saved and completed after reload', async ({ page: p }) => {
  const t = await addImbued(p)
  const panel = t.locator('.apparatus')
  await field(panel, 'Apparatus power').selectOption('Continual restore')
  await field(panel, 'Extra immunities').selectOption('1')
  await field(panel, 'Immunity 2').selectOption('Dazzled')
  await expect(p.locator('.status')).toHaveText('Saved locally')
  await p.reload()
  await tab(p, 'Abilities')
  await t.locator('.boon summary').first().click()
  await expect(field(panel, 'Immunity 2')).toHaveValue('Dazzled')
  await expect(
    field(panel, 'Immunity 1').locator('option').filter({ hasText: 'Dazzled' }),
  ).toBeDisabled()
  await field(panel, 'Immunity 1').selectOption('Shaken')
  await expect(panel).toContainText('Immune to Shaken, Dazzled.')
  await field(panel, 'Apparatus power').selectOption('Deflection')
  await panel.locator('summary').filter({ hasText: 'Talents and complexity' }).click()
  await field(panel, 'Add apparatus talent').selectOption('Ablating (aegis)')
  await expect(panel.getByRole('link', { name: /Ablating/ })).toHaveAttribute(
    'href',
    /protection#toc30$/,
  )
  await expect(panel).toContainText('complexity 6 / 5')
  await button(panel, 'Remove Ablating (aegis)').click()
  await expect(panel).toContainText('complexity 5 / 5')
})

test('Energize Body is a standalone Imbued Spell power and updates inventory after reload', async ({
  page: p,
}) => {
  await field(p, 'Class level').fill('12')
  await field(p, 'Class level').blur()
  const t = await addImbued(p)
  const panel = t.locator('.apparatus')
  await field(panel, 'Apparatus power').selectOption('Energize Body')
  await expect(panel.getByRole('link', { name: /Energize Body/ })).toHaveAttribute(
    'href',
    /enhancement#toc21$/,
  )
  await expect(panel).toContainText('complexity 8 / 8')
  await expect(t).toContainText('Capacity ×4 Enhancement')
  await panel.getByRole('checkbox', { name: /Fully suppress exhaustion/ }).check()
  await expect(panel).toContainText('Over the cap by 1')
  await expect(t).not.toContainText('Capacity ×4 Enhancement')
  await panel.getByRole('checkbox', { name: /Reduce touch range/ }).check()
  await expect(panel).toContainText('complexity 8 / 8')
  await expect(p.locator('.status')).toHaveText('Saved locally')
  await p.reload()
  await tab(p, 'Inventory')
  await expect(p.locator('main')).toContainText('capacity ×4')
  await tab(p, 'Effects')
  const live = p.locator('#persistent')
  await expect(live).toContainText('Suppress fatigue and exhaustion')
  await button(live, 'Suppress Energize Body').click()
  await tab(p, 'Inventory')
  await expect(p.locator('main')).toContainText('capacity ×1')
})
