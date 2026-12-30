import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
const field = (p, label) => p.getByLabel(label, { exact: true }).first()
const fill = (p, label, value) => field(p, label).fill(String(value))
const tab = async (p, name) => {
  if (await p.locator('nav').isHidden()) await click(p, 'Show sections')
  await click(p.locator('nav'), name)
}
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
  await expect(field(p, 'Max HP')).toHaveText('30')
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
  await expect(p.locator('.hp')).toContainText('29')
  await p.emulateMedia({ media: 'print' })
  await expect(p.locator('.print')).toContainText('Rope')
  await expect(p.locator('.screen')).toBeHidden()
  expect((await p.pdf({ path: test.info().outputPath('sheet.pdf') })).length).toBeGreaterThan(5000)
})
test('linked talents, budget, safe links, archival and levels', async ({ page: p }) => {
  await field(p, 'Class').selectOption('Incanter')
  await tab(p, 'Spheres')
  await click(p, 'Add sphere')
  await fill(p, 'sphere name', 'Light')
  await click(p, 'Add talent')
  await fill(p, 'ability name', 'Beacon')
  await fill(p, 'Level acquired', 3)
  await fill(p, 'Granted by', 'Tradition')
  await p.getByLabel('Selection budget').selectOption({ label: 'Magic talents' })
  await p.locator('input[type=url]').first().fill('https://example.com/wiki')
  await expect(p.locator('main a[href="https://example.com/wiki"]')).toHaveCount(1)
  await expect(p.locator('main')).toContainText('Beacon')
  await tab(p, 'Abilities')
  await expect(p.locator('main').getByText('Beacon', { exact: true })).toHaveCount(0)
  await tab(p, 'Advancement')
  await expect(p.locator('main')).toContainText('1 spent of 4')
  await expect(p.locator('main')).toContainText('Level 3')
  await p.getByText('Beacon', { exact: true }).first().click()
  await p.getByLabel(/Archived ·/).check()
  await expect(p.locator('main')).toContainText('0 spent of 4')
  await tab(p, 'Spheres')
  await p.locator('main .summary').filter({ hasText: 'Light' }).first().click()
  await expect(p.locator('main .summary strong').filter({ hasText: /^Beacon$/ })).toHaveCount(0)
  await p.getByLabel('Archived talents', { exact: true }).check()
  await expect(p.locator('main .summary strong').filter({ hasText: /^Beacon$/ })).toHaveCount(1)
})
test('portable .char restores the entire saved sheet in a fresh browser and never replaces a copy', async ({
  page: p,
  browser,
}, info) => {
  test.slow()
  const saved = (page) =>
    page.evaluate(async () => {
      const db = await new Promise((resolve, reject) => {
        const req = indexedDB.open('spheres-sheet')
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      })
      const req = db
        .transaction('characters')
        .objectStore('characters')
        .get(localStorage.getItem('spheres-last'))
      db.close()
      return new Promise((resolve, reject) => {
        req.onsuccess = () => resolve(req.result.data)
        req.onerror = () => reject(req.error)
      })
    })
  async function download(page, folder) {
    await click(page, 'Export')
    const pending = page.waitForEvent('download')
    await click(page, 'Download .char')
    const file = await pending
    expect(file.suggestedFilename()).toBe('Mira-Vale.char')
    const path = info.outputPath(folder, file.suggestedFilename())
    await file.saveAs(path)
    await click(page, 'Close')
    return path
  }
  const portrait =
    'data:image/png;base64,' + (await readFile('public/icons/star-180.png')).toString('base64')
  await fill(p, 'Character name', 'Unrelated character')
  await click(p, 'Characters')
  await dialog(p)
    .locator('input[type=file]')
    .setInputFiles({
      name: 'seed.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({
          version: 1,
          optionalRules: { elephantInTheRoom: true, backgroundSkills: true },
          hero: {
            name: 'Mira Vale',
            portrait,
            hp: 14,
            sp: 3,
            classes: [{ name: 'Incanter', level: 6 }],
            details: { 'Casting tradition': 'Custom', 'Casting ability': 'INT' },
            overrides: { Speed: 35 },
            notes: [{ name: 'Journal', notes: '星 · notes\nsecond line' }],
            conditions: [{ name: 'Ward', rounds: 3, active: true }],
            containers: [{ name: 'Pack', factor: 0.5 }],
            items: [
              { name: 'Rope', container: 'Pack', weight: 10 },
              { name: 'Dagger', slot: 'Weapon', category: 'Weapon', stats: { Damage: '1d4' } },
            ],
            spheres: [{ name: 'Destruction', origin: 'Magic' }],
            features: [
              {
                name: 'Energy Focus',
                category: 'Drawback',
                source: 'Sphere drawback',
                sphere: 'Destruction',
              },
              {
                name: 'Fire Blast (blast type, fire)',
                sphere: 'Destruction',
                budget: 'Magic talents',
                drawbackId: 'Energy Focus',
              },
              {
                name: 'Oathbound Casting [DbH]',
                category: 'Drawback',
                source: 'General drawback',
                choices: { Oath: 'Oath of Silence' },
              },
            ],
            layout: { Inventory: { order: [], closed: [] } },
            strain: { damage: 2 },
          },
          companions: [
            { name: 'Finch', hp: 7, portrait, notes: [{ name: 'Training', notes: 'Recall' }] },
          ],
        }),
      ),
    })
  await expect(dialog(p)).toHaveCount(0)
  await tab(p, 'Spheres')
  await field(p, 'Combat sphere').selectOption('Leadership')
  await field(p, 'Leadership package').selectOption('Cohort')
  await field(p, 'Leadership talent').selectOption('Squad (cohort)')
  await tab(p, 'Companions')
  await p
    .getByLabel(/Squad · recruit/)
    .first()
    .check()
  await expect(p.locator('.status')).toHaveText('Saved locally')
  const source = await saved(p)
  expect(source.companions.length).toBeGreaterThan(1)
  const path = await download(p, 'source')
  expect(JSON.parse(await readFile(path, 'utf8'))).toEqual(source)
  const context = await browser.newContext()
  try {
    const dest = await context.newPage()
    await dest.goto(p.url())
    await expect(dest.locator('.status')).toHaveText('Saved locally')
    await click(dest, 'Characters')
    const input = dialog(dest).locator('input[type=file]')
    await expect(input).toHaveAttribute('accept', /\.char/)
    for (const body of [
      '{',
      '{"version":2}',
      JSON.stringify({ ...source, hero: { ...source.hero, hp: 'invalid' } }),
    ]) {
      await input.setInputFiles({
        name: 'invalid.char',
        mimeType: 'application/octet-stream',
        buffer: Buffer.from(body),
      })
      await expect(dialog(dest).getByRole('alert')).toBeVisible()
      await expect(dest.locator('.library')).toHaveCount(1)
    }
    await input.setInputFiles(path)
    await expect(dialog(dest)).toHaveCount(0)
    await expect(dest.locator('.status')).toHaveText('Saved locally')
    await dest.reload()
    await expect(field(dest, 'Character name')).toHaveValue('Mira Vale')
    expect(await saved(dest)).toEqual(source)
    expect(await readFile(await download(dest, 'restored'), 'utf8')).toEqual(
      await readFile(path, 'utf8'),
    )
    await tab(dest, 'Companions')
    await expect(dest.getByLabel(/Squad · recruit/).first()).toBeChecked()
    await click(dest, 'Characters')
    await input.setInputFiles(path)
    await expect(dialog(dest)).toHaveCount(0)
    await expect(dest.locator('.status')).toHaveText('Saved locally')
    const duplicate = await saved(dest)
    expect(duplicate.hero.id).not.toBe(source.hero.id)
    duplicate.hero.id = source.hero.id
    expect(duplicate).toEqual(source)
    await click(dest, 'Characters')
    await expect(dest.locator('.library')).toHaveCount(3)
  } finally {
    await context.close()
  }
})
test('two already-open tabs import the same portable character into independent saves', async ({
  page,
  context,
}) => {
  test.setTimeout(60000)
  const other = await context.newPage()
  await other.goto('/')
  const file = {
    name: 'twin.char',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(
      JSON.stringify({ version: 1, hero: { name: 'Twin', id: 'bbbbbbbb-1234-4500-8aaa-123456789abc' } }),
    ),
  }
  for (const p of [page, other]) {
    await expect(p.locator('.status')).toHaveText('Saved locally')
    await click(p, 'Characters')
  }
  await Promise.all(
    [page, other].map(async (p, i) => {
      await dialog(p).locator('input[type=file]').setInputFiles(file)
      await expect(field(p, 'Character name')).toHaveValue('Twin')
      await fill(p, 'Character name', 'Twin ' + i)
      await expect(p.locator('.status')).toHaveText('Saved locally')
      await expect(p.locator('.alert')).toHaveCount(0)
    }),
  )
  await page.reload()
  await click(page, 'Characters')
  for (const name of ['Twin 0', 'Twin 1'])
    await expect(dialog(page).getByRole('button', { name: name + ' Level' })).toBeVisible()
  await other.close()
})
test('companion, invalid and valid import, JSON round-trip, deletion', async ({ page: p }) => {
  await tab(p, 'Companions')
  await click(p, 'Add companion')
  await fill(p, 'Companion name', 'Finch')
  await expect(dialog(p)).toHaveCount(0)
  await click(p, 'Increase Companion HP 1')
  await expect(p.locator('.return')).toHaveCount(0)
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
test('left navigation docks, hides and closes on mobile', async ({ page: p }) => {
  await p.setViewportSize({ width: 1500, height: 850 })
  const nav = p.locator('nav'),
    main = p.locator('main')
  await expect(nav).toBeVisible()
  const before = await main.boundingBox()
  const rail = await nav.boundingBox()
  expect(rail.x + rail.width).toBeLessThan(before.x)
  await click(p, 'Hide sections')
  await expect(nav).toBeHidden()
  expect((await p.locator('.showSections').boundingBox()).x).toBe(0)
  expect((await main.boundingBox()).width).toBeGreaterThan(before.width)
  await tab(p, 'Skills')
  await expect(nav).toBeVisible()
  await p.setViewportSize({ width: 375, height: 700 })
  await expect(nav).toBeHidden()
  await click(p, 'Show sections')
  expect((await p.locator('#sheetNav').boundingBox()).x).toBe(0)
  await expect(nav.locator('[aria-current]')).toHaveText('Skills')
  await p.keyboard.press('Escape')
  await expect(nav).toBeHidden()
  await tab(p, 'Overview')
  await expect(nav).toBeHidden()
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
test('optional rules, setup and notes persist together', async ({ page: p }) => {
  await tab(p, 'Optional Rules')
  const checks = p.locator('main input[type=checkbox]')
  await expect(checks).toHaveCount(6)
  await expect(p.locator('main input:checked')).toHaveCount(0)
  for (const box of await checks.all()) await box.check()
  await tab(p, 'Overview')
  await field(p, 'Race').selectOption('Created')
  await field(p, 'Class').selectOption('Conscript')
  await click(p, 'Race setup')
  await field(dialog(p), 'Base size').selectOption('Small')
  await field(dialog(p), 'Legs').selectOption('2')
  await field(dialog(p), 'Wings').selectOption('2')
  await expect(field(dialog(p), 'Fins').locator('option')).toHaveCount(1)
  await click(dialog(p), 'Close')
  await expect(p.locator('.characterPanel')).toContainText('Quadruped')
  await expect(p.locator('#Speed output[aria-label=Fly]')).toHaveText('30')
  await p.locator('#Speed input').fill('Hover')
  await expect(p.locator('.status')).toHaveText('Saved locally')
  await p.reload()
  await expect(p.locator('#Speed input')).toHaveValue('Hover')
  await tab(p, 'Optional Rules')
  await expect(p.locator('main input:checked')).toHaveCount(6)
  await expect(field(p, 'Extra campaign trait')).toBeChecked()
  await expect(field(p, 'Trait talent exchange')).toBeChecked()
  await tab(p, 'Skills')
  await expect(p.locator('main')).toContainText('Background: 0 / 2')
  await expect(p.locator('main')).toContainText('Job: 0 / 1')
})
async function placement(page) {
  return page.locator('.columns').evaluate(async (grid) => {
    // Let ResizeObserver finish positioning the panels after a height change.
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    const mid = grid.getBoundingClientRect().left + grid.clientWidth / 2
    const panels = Array.from(grid.querySelectorAll('.panel'), (panel) => ({
      name: panel.dataset.panel,
      box: panel.getBoundingClientRect(),
    })).sort((a, b) => a.box.top - b.box.top)
    return [false, true].map((right) =>
      panels.filter(({ box }) => box.left > mid === right).map(({ name }) => name),
    )
  })
}

test('expanding details and minimizing panels preserve both columns', async ({ page: p }) => {
  await p.setViewportSize({ width: 1440, height: 1000 })
  await expect(p.locator('.screen.docked nav')).toBeVisible()
  for (const [section, summary, panel] of [
    ['Overview', 'Appearance', 'Character Details'],
    ['Inventory', 'How load is calculated', 'Load & Lift'],
  ]) {
    await tab(p, section)
    const initial = await placement(p)
    const disclosure = p.locator('main summary').filter({ hasText: summary })
    const toggle = p.getByRole('button', { name: 'Toggle ' + panel, exact: true })
    for (const action of [disclosure, disclosure, toggle, toggle]) {
      await action.click()
      expect(await placement(p)).toEqual(initial)
    }
  }
})
test('top insertion wins over balancing in either column and in the upper gap', async ({ page: p }) => {
  await p.setViewportSize({ width: 1440, height: 1400 })
  await expect(p.locator('.screen.docked nav')).toBeVisible()
  await p.evaluate(() => document.fonts.ready.then(() => undefined))
  const grid = p.locator('.columns'),
    panel = p.locator('#Speed')
  for (const fraction of [0.75, 0.25, 0.75]) {
    const bounds = await grid.boundingBox(),
      start = await panel.locator('header').boundingBox()
    const x = bounds.x + bounds.width * fraction
    await p.mouse.move(start.x + 35, start.y + 26)
    await p.mouse.down()
    await p.mouse.move(x, bounds.y + 10, { steps: 6 })
    const slot = p.locator('.dropTarget')
    await expect(slot).toBeVisible()
    const preview = await slot.boundingBox()
    expect(preview.y).toBeCloseTo(bounds.y, 0)
    expect(preview.x < x && x < preview.x + preview.width).toBe(true)
    await p.mouse.move(x, bounds.y - 7)
    expect(await slot.boundingBox()).toEqual(preview)
    await p.mouse.up()
    expect(await panel.boundingBox()).toEqual(preview)
  }
  await expect(p.locator('.status')).toHaveText('Saved locally')
  await p.reload()
  await expect(panel).toHaveClass(/arranged/)
  expect((await panel.boundingBox()).y).toEqual((await grid.boundingBox()).y)
})
test('header drag, cancel, keyboard, mobile collapse and reveal', async ({ page: p }) => {
  await p.setViewportSize({ width: 1440, height: 1000 })
  await expect(p.locator('.screen.docked nav')).toBeVisible()
  await p.evaluate(() => document.fonts.ready.then(() => undefined))
  const first = p.locator('.panel header').first(),
    second = p.locator('.characterPanel header')
  const from = await first.boundingBox(),
    to = await second.boundingBox()
  const drag = async () => {
    await p.mouse.move(from.x + 24, from.y + 20)
    await p.mouse.down()
    expect(await first.boundingBox()).toEqual(from)
    await p.mouse.move(to.x + 24, to.y + 20, { steps: 8 })
    await expect(p.locator('.dropTarget')).toHaveCount(1)
    const lifted = await first.boundingBox()
    expect(Math.abs(lifted.x - to.x)).toBeLessThan(2)
    expect(Math.abs(lifted.y - to.y)).toBeLessThan(2)
    expect(await second.boundingBox()).not.toEqual(to)
  }
  await drag()
  await p.keyboard.press('Escape')
  await p.mouse.up()
  await expect(p.locator('.arranged')).toHaveCount(0)
  await expect(p.locator('.scores')).toBeVisible()
  expect(await first.boundingBox()).toEqual(from)
  expect(await second.boundingBox()).toEqual(to)
  await drag()
  await p.mouse.move(5, to.y + 20)
  await p.mouse.up()
  await expect(p.locator('.dragging,.dropTarget,.arranged')).toHaveCount(0)
  expect(await first.boundingBox()).toEqual(from)
  await drag()
  const preview = await second.boundingBox()
  const slot = await p.locator('.dropTarget').boundingBox()
  await p.mouse.up()
  expect(await second.boundingBox()).toEqual(preview)
  expect(await p.locator('.panel').first().boundingBox()).toEqual(slot)
  expect((await first.boundingBox()).x).toEqual(to.x)
  const layoutError = (checkBalance = true) =>
    p.evaluate((checkBalance) => {
      const grid = document.querySelector('.columns')
      const gap = parseFloat(getComputedStyle(grid).rowGap)
      const boxes = Array.from(grid.querySelectorAll('.panel'), (el) => el.getBoundingClientRect())
      const columns = [...new Set(boxes.map((b) => b.left))]
      if (columns.length !== 2) return 9999
      const errors = []
      const ends = columns.map((x) => {
        let y = grid.getBoundingClientRect().top
        for (const b of boxes.filter((b) => b.left === x).sort((a, b) => a.top - b.top)) {
          errors.push(Math.abs(b.top - y))
          y = b.bottom + gap
        }
        return y
      })
      if (!checkBalance) return Math.max(...errors)
      let best = Infinity
      for (let mask = 1; mask < 2 ** boxes.length - 1; mask++) {
        best = Math.min(
          best,
          Math.abs(boxes.reduce((n, b, i) => n + (mask & (1 << i) ? 1 : -1) * (b.height + gap), 0)),
        )
      }
      return Math.max(...errors, Math.abs(ends[0] - ends[1]) - best - gap)
    }, checkBalance)
  expect(await layoutError()).toBeLessThan(1)
  const dropped = await placement(p)
  await click(p, 'Toggle Ability Scores')
  expect(await placement(p)).toEqual(dropped)
  expect(await layoutError(false)).toBeLessThan(1)
  await click(p, 'Toggle Ability Scores')
  expect(await placement(p)).toEqual(dropped)
  await expect.poll(layoutError).toBeLessThan(1)
  await expect(p.locator('.status')).toHaveText('Saved locally')
  await p.reload()
  await expect(p.locator('.characterPanel')).toHaveClass(/arranged/)
  await expect.poll(layoutError).toBeLessThan(1)
  expect((await first.boundingBox()).x).toEqual(to.x)
  await p.setViewportSize({ width: 375, height: 800 })
  await p.getByRole('button', { name: 'Toggle Ability Scores' }).press('Alt+ArrowUp')
  expect((await first.boundingBox()).y).toBeLessThan((await second.boundingBox()).y)
  await click(p, 'Toggle Movement')
  await expect(p.locator('#Speed input')).toBeHidden()
  await expect(p.locator('.status')).toHaveText('Saved locally')
  await p.reload()
  await expect(p.locator('#Speed .panelToggle')).toHaveAttribute('aria-expanded', 'false')
  await p
    .locator('.bar')
    .getByRole('button', { name: /^Speed/ })
    .first()
    .click()
  await expect(p.locator('#Speed input')).toBeVisible()
  expect(await p.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(375)
})
test.describe('touch layout', () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 850 } })
  test('a swipe starting on a header scrolls and cannot turn into a drag', async ({ page: p }) => {
    const title = p.locator('.panelToggle').first()
    await title.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    const start = (await title.boundingBox()).y + 12
    const before = await p.evaluate(() => scrollY)
    const client = await p.context().newCDPSession(p)
    const touch = (type, y) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: 100, y }] : [] })
    await touch('touchStart', start)
    await touch('touchMove', start - 35)
    await touch('touchMove', start - 80)
    await expect.poll(() => p.evaluate(() => scrollY)).toBeGreaterThan(before)
    // Hold partway through a swipe, then continue after the long-press delay.
    await p.waitForTimeout(800)
    await touch('touchMove', start - 120)
    await expect(p.locator('.dragReady, .dragging, .dropTarget')).toHaveCount(0)
    await touch('touchEnd')
    await expect(p.locator('.panel.arranged')).toHaveCount(0)
    await expect(title).toHaveAttribute('aria-expanded', 'true')
  })
  test('tap collapses and touch drag inserts without reopening', async ({ page: p }) => {
    const title = p.locator('.panelToggle').first()
    await title.tap()
    await expect(title).toHaveAttribute('aria-expanded', 'false')
    const other = p.locator('.characterPanel header')
    const from = await title.boundingBox(),
      to = await other.boundingBox()
    const client = await p.context().newCDPSession(p)
    const touch = (type, y) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: 100, y }] : [] })
    await touch('touchStart', from.y + 12)
    await expect(p.locator('header.dragReady')).toHaveCount(1)
    await touch('touchMove', to.y + 12)
    await touch('touchEnd')
    await expect(p.locator('.characterPanel')).toHaveClass(/arranged/)
    await expect(title).toHaveAttribute('aria-expanded', 'false')
    expect((await other.boundingBox()).y).toBeLessThan((await title.boundingBox()).y)
    await title.scrollIntoViewIfNeeded()
    const start = await title.boundingBox()
    await touch('touchStart', start.y + 12)
    await expect(p.locator('header.dragReady')).toHaveCount(1)
    await touch('touchMove', 60)
    await expect.poll(async () => (await p.locator('.columns').boundingBox()).y).toBeGreaterThan(48)
    const target = (await p.locator('.columns').boundingBox()).y
    await touch('touchMove', target + 10)
    await touch('touchEnd')
    await expect
      .poll(async () =>
        p.evaluate(
          () =>
            document.querySelector('.panel').getBoundingClientRect().top -
            document.querySelector('.columns').getBoundingClientRect().top,
        ),
      )
      .toBe(0)
    await expect(title).toHaveAttribute('aria-expanded', 'false')
  })
})
test('header shortcuts focus the inline editor below the mobile bar', async ({ page: p }) => {
  await p.setViewportSize({ width: 375, height: 800 })
  await expect(p.locator('.bar .sp')).toHaveCount(0)
  await field(p, 'Class').selectOption('Incanter')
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

test('builds the print view on demand for native printing and export, then releases it', async ({
  page: p,
}) => {
  const print = p.locator('.print')
  await expect(print).toHaveCount(0)
  await fill(p, 'Character name', 'First edition')
  await p.evaluate(() => window.dispatchEvent(new Event('beforeprint')))
  await expect(print).toContainText('First edition')
  await p.evaluate(() => window.dispatchEvent(new Event('afterprint')))
  await expect(print).toHaveCount(0)
  await fill(p, 'Character name', 'Second edition')
  await p.evaluate(() => {
    window.print = () => {
      window.printedSheet = document.querySelector('.print')?.textContent
      window.dispatchEvent(new Event('afterprint'))
    }
  })
  await click(p, 'Export')
  await click(p, 'Print / Save PDF')
  await expect.poll(() => p.evaluate(() => window.printedSheet)).toContain('Second edition')
  await expect(print).toHaveCount(0)
})

// A busy sheet used to take seconds per edit. Exercise the full workflow under
// the normal test timeout, without depending on a particular CPU speed.
test('a multi-sphere character can switch panels, edit ranks and print directly', async ({
  page: p,
}) => {
  const catalog = (await import('../src/spheresData.json', { with: { type: 'json' } })).default
  const names = [
    'Scout',
    'Fencing',
    'Alchemy',
    'Leadership',
    'Athletics',
    'Artifice',
    'Warleader',
    'Trap',
    'Faction',
    'Subterfuge',
    'Spellhacking',
    'Study',
  ]
  const hero = {
    name: 'Touring performer',
    classes: [{ name: 'Rogue', level: 12 }],
    abilities: { CON: 18 },
    details: {
      'Trade tradition': 'Charming Actor',
      'Trade: Charming Actor · Automatic skill': 'Performance (lyric)',
      'Trade: Charming Actor · Performance associated skill': 'Perform (sing)',
      'Faction package': 'Supply',
      'Leadership package': 'Follower',
      'Alchemy package': 'Formulae',
      'Artifice package': 'Gear',
      'Athletics package': 'Swim',
    },
    spheres: names.map((name) => ({ name, origin: catalog[name].kind })),
    features: names.flatMap((sphere) =>
      Object.keys(catalog[sphere].talents)
        .slice(0, 3)
        .map((name) => ({ name, sphere, category: catalog[sphere].kind + ' talent' })),
    ),
    items: Array.from({ length: 20 }, (_, i) => ({ name: 'Gear ' + i, weight: 1 })),
  }
  await click(p, 'Characters')
  await dialog(p)
    .locator('input[type=file]')
    .setInputFiles({
      name: 'tour.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ version: 1, hero })),
    })
  await expect(p.locator('.name')).toHaveText(hero.name)
  await fill(p, 'CON Base', 16)
  await tab(p, 'Spheres')
  await field(p, 'Virtuoso skill').selectOption('Perform (sing)')
  await tab(p, 'Skills')
  await expect(field(p, 'Perform (sing) ranks')).toHaveValue('0')
  await expect(field(p, 'Perform (sing) override')).toHaveAttribute('placeholder', '+11')
  await fill(p, 'Stealth ranks', 1)
  await fill(p, 'Stealth ranks', 2)
  await expect(p.locator('main')).toContainText('2 ranks spent')
  await tab(p, 'Combat')
  await tab(p, 'Overview')
  await expect(p.locator('.print')).toHaveCount(0)
  const file = await p.pdf({ path: test.info().outputPath('populated.pdf') })
  expect(file.length).toBeGreaterThan(5000)
  await expect(p.locator('.print')).toHaveCount(0)
})
