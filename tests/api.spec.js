import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const payload = (doc) => ({
  name: 'from-script.usop.json',
  mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify(doc)),
})
async function bringIntoLibrary(page, file) {
  await page.getByRole('button', { name: 'Characters', exact: true }).click()
  await page.getByRole('dialog').locator('input[type=file]').setInputFiles(file)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.status')).toHaveText('Saved locally')
}
async function enter(page) {
  await page.goto('/api/')
  await page.waitForFunction(() => !!window.Sheet)
}

test('the static contract and both examples are served as files', async ({ request }) => {
  for (const file of [
    'docs.md',
    'template.json',
    'schema.json',
    'examples/hero.json',
    'examples/party.json',
    'examples/index.html',
  ]) {
    const url = file === 'examples/index.html' ? 'examples/' : file
    const response = await request.get('/api/' + url)
    expect(response.ok()).toBe(true)
    expect(await response.text()).toBe(await readFile('public/api/' + file, 'utf8'))
  }
})

test('a script can start with two fields or download the template and import directly', async ({
  request,
  page,
}) => {
  await page.goto('/')
  await expect(page.locator('.status')).toHaveText('Saved locally')
  expect(await page.evaluate(() => typeof window.Sheet)).toBe('undefined')
  await bringIntoLibrary(page, payload({ version: 1, hero: { name: 'Minimal' } }))
  await expect(page.locator('.name')).toHaveText('Minimal')
  const template = await (await request.get('/api/template.json')).json()
  template.hero.name = 'From file'
  template.hero.scores[0].base = 18
  template.hero.details.Race = 'Elf'
  await bringIntoLibrary(page, payload(template))
  await page.reload()
  await expect(page.locator('.name')).toHaveText('From file')
  await expect(page.locator('.traits')).toContainText('Elf')
  await expect(page.getByLabel('STR Base', { exact: true })).toHaveValue('18')
  await expect(page.locator('a[href^="/api/"]')).toHaveCount(0)
})

test('temporary browser API does not open the human library and only exports on request', async ({
  page,
  context,
}) => {
  await enter(page)
  const data = await page.evaluate(async () => {
    const api = window.Sheet
    api.create({ name: 'Mica', race: 'Human', abilities: { DEX: 16 } })
    api.update({ hp: 14, nums: { Gold: 7 } })
    return {
      db: await indexedDB.databases(),
      local: localStorage.length,
      report: api.validate(),
      doc: api.get(),
      json: api.export(),
      totals: api.calculate(),
    }
  })
  expect(data.db).toEqual([])
  expect(data.local).toBe(0)
  expect(data.report.valid).toBe(true)
  expect(JSON.parse(data.json)).toEqual(data.doc)
  expect(data.totals.hero.stats['Armor class']).toBe(13)
  const pending = page.waitForEvent('download')
  await page.click('#export-character')
  const exported = await pending
  expect(exported.suggestedFilename()).toBe('Mica.usop.json')
  expect(JSON.parse(await readFile(await exported.path(), 'utf8'))).toEqual(data.doc)
  const player = await context.newPage()
  await player.goto('/')
  await expect(player.locator('.name')).toHaveText('Unnamed Character')
  await bringIntoLibrary(player, await exported.path())
  await expect(player.locator('.name')).toHaveText('Mica')
  await expect(player.locator('.hp b')).toHaveText('14')
  await player.getByLabel('DEX Base', { exact: true }).fill('12')
  await expect(player.locator('.status')).toHaveText('Saved locally')
  await page.reload()
  expect(await page.evaluate(() => window.Sheet.get().hero.name)).toBe('')
  await page.evaluate(() => window.Sheet.create({ name: 'Scratch' }))
  await player.reload()
  await expect(player.locator('.name')).toHaveText('Mica')
  await expect(player.getByLabel('DEX Base', { exact: true })).toHaveValue('12')
})

test('browser controls validate the draft, report errors and expand companion links', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 780 })
  await enter(page)
  const output = async () => JSON.parse(await page.inputValue('#character-output'))
  await page.fill('#character-input', '{')
  await page.click('#validate-character')
  expect((await output()).errors[0].code).toBe('invalid_json')
  await page.fill(
    '#character-input',
    JSON.stringify({ version: 1, hero: { name: 'Snow', abilities: { STR: 14 } } }),
  )
  await page.click('#validate-character')
  expect((await output()).valid).toBe(true)
  await page.click('#calculate-character')
  expect((await output()).hero.abilities.STR.mod).toBe(2)
  expect(await page.evaluate(() => window.Sheet.get().hero.name)).toBe('')
  await page.click('#load-character')
  expect((await output()).hero.name).toBe('Snow')
  await page.fill('#character-input', '{"version":1,"hero":{"name":"Oops","hp":"bad"}}')
  await page.click('#load-character')
  expect((await output()).errors[0].path).toEqual(['hero', 'hp'])
  expect(await page.evaluate(() => window.Sheet.get().hero.name)).toBe('Snow')
  await page.locator('#character-file').setInputFiles('public/api/examples/party.json')
  await expect(page.locator('#status')).toHaveText('Sheet loaded')
  const loaded = await output()
  expect(loaded.companions[0].name).toBe('Ash')
  expect(loaded.hero.features[0].sphere).toBe(loaded.hero.spheres[0].id)
  await page.click('#create-character')
  expect(await page.evaluate(() => window.Sheet.get().companions)).toEqual([])
  await page.selectOption('#examples', 'hero')
  await expect(page.locator('#status')).toHaveText('Sheet loaded')
  expect((await output()).hero.name).toBe('Mara')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
})
