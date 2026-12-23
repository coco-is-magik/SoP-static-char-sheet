import { test, expect } from '@playwright/test'
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
const field = (p, label) => p.getByLabel(label, { exact: true }).first()
const fill = (p, label, value) => field(p, label).fill(String(value))
const tab = (p, name) => click(p.locator('nav'), name)
const dialog = (p) => p.getByRole('dialog')
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err
  })
  await page.goto('/')
  await expect(page.locator('.status')).toHaveText('Saved locally')
})
test('mobile identity dropdowns, race replacement and custom values survive reload', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 375, height: 800 })
  const select = (name) => p.getByRole('combobox', { name, exact: true })
  const race = select('Race')
  await expect(
    p.getByRole('button', { name: /Edit character|Edit details|Manage classes/ }),
  ).toHaveCount(0)
  await expect(p.locator('.scores input[aria-label$=" Racial"]')).toHaveCount(0)
  await race.selectOption('Goblin')
  await expect(field(p, 'DEX Racial')).toHaveText('4')
  await race.selectOption('Tiefling')
  await expect(field(p, 'DEX Racial')).toHaveText('2')
  await expect(field(p, 'DEX score override')).toHaveAttribute('placeholder', '12')
  await expect(p.locator('.scores output')).toHaveCount(6)
  await expect(p.locator('.scores').locator('..').locator('..').locator('p')).toHaveCount(0)
  await expect(dialog(p)).toHaveCount(0)
  await race.selectOption('Human')
  await select('Bonus ability').selectOption('WIS')
  await expect(field(p, 'STR Racial')).toHaveText('0')
  await expect(field(p, 'WIS Racial')).toHaveText('2')
  await race.selectOption('Custom')
  await fill(p, 'Custom race', 'Moonborn')
  await expect(p.locator('.scores input[aria-label$=" Racial"]')).toHaveCount(6)
  await fill(p, 'STR Racial', 3)
  for (const [name, value] of [
    ['Class', 'Star Knight'],
    ['Alignment', 'Unbound'],
    ['Deity', 'The Moon'],
  ]) {
    await select(name).selectOption({ label: 'Custom' })
    await fill(p, 'Custom ' + name.toLowerCase(), value)
  }
  expect(await p.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(375)
  await expect(field(p, 'DEX score override')).toHaveAttribute('placeholder', '10')
  await expect(p.locator('.status')).toHaveText('Saved locally')
  await p.reload()
  await expect(race).toHaveValue('Custom')
  await expect(field(p, 'Custom race')).toHaveValue('Moonborn')
  await expect(field(p, 'Custom alignment')).toHaveValue('Unbound')
  await expect(field(p, 'Custom deity')).toHaveValue('The Moon')
  await expect(field(p, 'Custom class')).toHaveValue('Star Knight')
  await race.selectOption('Elf')
  await expect(field(p, 'STR score override')).toHaveAttribute('placeholder', '10')
  await race.selectOption('Custom')
  await expect(field(p, 'STR Racial')).toHaveValue('3')
  await expect(field(p, 'STR score override')).toHaveAttribute('placeholder', '13')
  await select('Alignment').selectOption('Neutral')
  await expect(field(p, 'Custom alignment')).toHaveCount(0)
})
test('character, calculations, inventory, reload and PDF', async ({ page: p }) => {
  await fill(p, 'Character name', 'Dawn')
  await p.getByRole('combobox', { name: 'Class', exact: true }).selectOption('Incanter')
  await expect(p.getByRole('combobox', { name: 'Class', exact: true })).toHaveValue('Incanter')
  await fill(p, 'Class level', 7)
  await expect(p.locator('.traits')).toContainText('Level 7')
  await click(p, 'Point Buy')
  await dialog(p).locator('tbody tr').first().getByText('+', { exact: true }).click()
  await click(p, 'Apply base scores')
  await expect(field(p, 'STR Base')).toHaveValue('11')
  await fill(p, 'DEX Base', 16)
  await expect(p.locator('.quick').first()).toContainText('13')
  await click(p, 'Hit Points')
  await fill(p, 'Max HP', 45)
  await click(p, 'Restore')
  await expect(dialog(p)).toHaveCount(0)
  await click(p, 'Decrease Hit Points')
  await tab(p, 'Inventory')
  await click(p, 'Add container')
  await fill(p, 'container name', 'Bag')
  await fill(p, 'Contents weight multiplier', 0.5)
  await click(p, 'Done')
  await click(p.locator('.panel header').first(), 'Add item')
  await fill(p, 'item name', 'Rope')
  await fill(p, 'Quantity', 3)
  await fill(p, 'Unit weight', 10)
  await fill(p, 'Unit value', 0.5)
  await p.getByRole('combobox', { name: 'Container', exact: true }).selectOption({ label: 'Bag' })
  await fill(p, 'Gold', 12)
  await expect(p.locator('main')).toContainText('15 lb · Light load')
  await expect(p.locator('main')).toContainText('Net wealth · 13.5 gp')
  await expect(p.locator('.status')).toHaveText('Saved locally')
  await p.reload()
  await expect(p.locator('.name')).toContainText('Dawn')
  await expect(p.locator('.hp')).toContainText('44')
  await p.emulateMedia({ media: 'print' })
  await expect(p.locator('.print')).toContainText('Rope')
  await expect(p.locator('.screen')).toBeHidden()
  expect((await p.pdf({ path: test.info().outputPath('sheet.pdf') })).length).toBeGreaterThan(5000)
})
test('linked talents, budget, safe links, archival and levels', async ({ page: p }) => {
  await tab(p, 'Spheres')
  await click(p, 'Add sphere')
  await fill(p, 'sphere name', 'Light')
  await click(p, 'Add talent')
  await fill(p, 'ability name', 'Beacon')
  await fill(p, 'Level acquired', 3)
  await fill(p, 'Granted by', 'Tradition')
  await p.getByLabel('Selection budget').selectOption({ label: 'Magic talents' })
  await p.locator('input[type=url]').first().fill('https://example.com/wiki')
  await tab(p, 'Abilities')
  await expect(p.locator('main a')).toHaveAttribute('href', 'https://example.com/wiki')
  await expect(p.locator('main')).toContainText('Beacon')
  await tab(p, 'Advancement')
  await expect(p.locator('main')).toContainText('1 spent of 0')
  await expect(p.locator('main')).toContainText('Level 3')
  await p.getByText('Beacon', { exact: true }).first().click()
  await p.getByLabel(/Archived ·/).check()
  await expect(p.locator('main')).toContainText('0 spent of 0')
  await tab(p, 'Abilities')
  await expect(p.locator('main')).not.toContainText('Beacon')
  await p.getByLabel('Archived', { exact: true }).check()
  await expect(p.locator('main')).toContainText('Beacon')
})
test('companion, invalid and valid import, JSON round-trip, deletion', async ({ page: p }) => {
  await tab(p, 'Companions')
  await click(p, 'Add companion')
  await fill(p, 'Character name', 'Finch')
  await expect(dialog(p)).toHaveCount(0)
  await click(p, 'Increase Hit Points')
  await p.locator('.return button').click()
  await expect(p.locator('main')).toContainText('HP 1 / 0')
  await click(p, 'Export')
  const download = p.waitForEvent('download')
  await click(p, 'Download JSON')
  const path = await (await download).path()
  await click(p, 'Close')
  await click(p, 'Characters')
  const input = dialog(p).locator('input[type=file]')
  await input.setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  })
  await expect(p.getByRole('alert')).toBeVisible()
  await input.setInputFiles(path)
  await expect(dialog(p)).toHaveCount(0)
  await tab(p, 'Companions')
  await expect(p.locator('main')).toContainText('Finch')
  await click(p, 'Characters')
  await expect(p.locator('.library')).toHaveCount(2)
  p.once('dialog', (d) => d.accept())
  await p.getByLabel('Delete character').first().click()
  await expect(p.locator('.library')).toHaveCount(1)
})
test('second tab cannot overwrite more recent saves', async ({ page: p, context }) => {
  const other = await context.newPage()
  await other.goto('/')
  await expect(other.locator('.status')).toHaveText('Saved locally')
  await click(p, 'Increase Hit Points')
  await expect(p.locator('.status')).toHaveText('Saved locally')
  await click(other, 'Decrease Hit Points')
  await expect(other.getByRole('alert')).toContainText('Changed in another tab')
  await p.reload()
  await expect(p.locator('.hp b')).toHaveText('1')
})
test('mobile tab navigation, adding skills and attacks', async ({ page: p }) => {
  await p.setViewportSize({ width: 375, height: 800 })
  for (const name of [
    'Skills',
    'Combat',
    'Spheres',
    'Abilities',
    'Inventory',
    'Advancement',
    'Companions',
    'Notes',
    'Overview',
  ]) {
    await tab(p, name)
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
    if (name === 'Skills') {
      await click(p, 'Add skill')
      await expect(p.locator('main tbody tr')).toHaveCount(36)
    }
    if (name === 'Combat') {
      await click(p, 'Add attack')
      await fill(p, 'attack name', 'Bolt')
      await fill(p, 'Damage', '1d8')
      await click(p, 'Done')
    }
  }
  await expect(p.locator('main')).toContainText('Bolt')
})
test('header shortcuts focus the inline editor below the mobile bar', async ({ page: p }) => {
  await p.setViewportSize({ width: 375, height: 800 })
  for (const [label, id] of [
    ['Spell Points', 'sp'],
    ['Hit Points', 'hp'],
    ['Armor Class', 'Armor-class'],
    ['Initiative', 'Initiative'],
    ['Speed', 'Speed'],
  ]) {
    await p
      .locator('.bar')
      .getByRole('button', { name: new RegExp('^' + label) })
      .first()
      .click()
    await expect(dialog(p)).toHaveCount(0)
    await expect(p.locator('#' + id)).toBeFocused()
    expect(
      await p
        .locator('#' + id)
        .evaluate(
          (el) =>
            el.getBoundingClientRect().top >=
            document.querySelector('.sticky').getBoundingClientRect().bottom - 1,
        ),
    ).toBe(true)
  }
})
test('multiple sheets, modifiers and manual overrides survive switching', async ({ page: p }) => {
  await fill(p, 'STR Base', 18)
  await fill(p, 'STR modifier override', 9)
  await click(p, 'Characters')
  await click(p, 'New character')
  await fill(p, 'Character name', 'Sky')
  await expect(dialog(p)).toHaveCount(0)
  await expect(field(p, 'STR Base')).toHaveValue('10')
  await click(p, 'Characters')
  await p.locator('.library').filter({ hasText: 'Unnamed Character' }).locator('.summary').click()
  await expect(field(p, 'STR Base')).toHaveValue('18')
  await expect(field(p, 'STR modifier override')).toHaveValue('9')
  await fill(p, 'STR modifier override', '')
  await expect(field(p, 'STR modifier override')).toHaveAttribute('placeholder', '+4')
  await p.locator('.quick').first().click()
  await fill(p, 'Armor class override', 22)
  await expect(dialog(p)).toHaveCount(0)
  await expect(p.locator('.quick').first()).toContainText('22')
  await p.locator('.quick').first().click()
  await fill(p, 'Armor class override', '')
  await expect(dialog(p)).toHaveCount(0)
  await expect(p.locator('.status')).toHaveText('Saved locally')
  await p.reload()
  await expect(p.locator('.quick').first()).toContainText('10')
})
