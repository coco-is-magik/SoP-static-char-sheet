import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { PDFDocument, PDFName } from 'pdf-lib'

const button = (page, name) => page.getByRole('button', { name, exact: true }).first()

async function download(page, label) {
  const pending = page.waitForEvent('download')
  await button(page, label).click()
  const file = await pending
  return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) }
}
async function pdf(page) {
  const file = await download(page, 'Download PDF')
  expect(file.name).toBe('Mira-Vale.pdf')
  const doc = await PDFDocument.load(file.bytes)
  expect(doc.getTitle()).toBe('Mira Vale — Character sheet')
  const urls = []
  for (const p of doc.getPages()) {
    expect(p.getSize()).toEqual({ width: 612, height: 792 })
    const links = p.node.Annots()
    for (let i = 0; i < (links?.size() ?? 0); i++) {
      const action = links.lookup(i).lookup(PDFName.of('A'))
      urls.push(action.lookup(PDFName.of('URI')).decodeText())
    }
  }
  return { pages: doc.getPageCount(), urls }
}

test('a phone can download a paginated PDF for the first time offline and share a filtered copy', async ({
  page,
  context,
}) => {
  test.setTimeout(60000)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await expect(page.locator('footer .offlineLink')).toHaveText('Ready offline', { timeout: 15000 })
  await context.setOffline(true)
  const response = await page.reload()
  expect(response.fromServiceWorker()).toBe(true)
  await button(page, 'Characters').click()
  const input = {
    version: 1,
    hero: {
      name: 'Mira Vale',
      items: [{ name: 'Map', wiki: 'https://example.org/roads)' }],
      notes: [{ name: 'Plans', notes: 'Journey through the pass. '.repeat(900) }],
    },
    companions: [{ name: 'Ash', items: [{ name: 'Collar', wiki: 'https://example.org/ash' }] }],
  }
  await page.locator('dialog input[type=file]').setInputFiles({
    name: 'mira.char',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(JSON.stringify(input)),
  })
  await expect(page.locator('dialog')).toHaveCount(0)
  await button(page, 'Export').click()
  const full = await pdf(page)
  expect(full.urls).toContain('https://example.org/ash')
  await page.getByLabel('Include notes').uncheck()
  await page.getByLabel('Include companions').uncheck()
  const small = await pdf(page)
  expect(small.pages).toBeLessThan(full.pages)
  expect(small.urls).toContain('https://example.org/roads%29')
  expect(small.urls).not.toContain('https://example.org/ash')
  await expect(page.locator('.print')).toHaveCount(0)
  const backup = JSON.parse((await download(page, 'Download .char')).bytes.toString())
  expect(backup.hero.notes[0].notes).toBe(input.hero.notes[0].notes)
  expect(backup.companions[0].name).toBe('Ash')
})

test.describe('PDF fallback', () => {
  test.use({ serviceWorkers: 'block' })
  test('unavailable PDF fonts leave browser printing and backups usable', async ({ page }) => {
    await page.goto('/')
    await button(page, 'Export').click()
    await page.route('**/*.woff', (route) => route.abort())
    await button(page, 'Download PDF').click()
    await expect(page.locator('dialog [role=alert]')).toContainText('Print / Save PDF')
    await expect(button(page, 'Print / Save PDF')).toBeEnabled()
    await expect(button(page, 'Download .char')).toBeEnabled()
    await page.unroute('**/*.woff')
    const file = await download(page, 'Download PDF')
    expect((await PDFDocument.load(file.bytes)).getPageCount()).toBe(1)
  })
})

test('a player can identify custom tradition purchases for the PDF and keep them in the backup', async ({
  page,
}) => {
  await page.goto('/')
  await button(page, 'Characters').click()
  await page.locator('dialog input[type=file]').setInputFiles({
    name: 'custom.char',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        hero: {
          name: 'Mira Vale',
          classes: [{ name: 'Incanter', level: 4 }],
          details: { 'Casting tradition': 'Custom' },
          spheres: [{ name: 'Enhancement', origin: 'Magic' }],
          features: [
            { name: 'Energize Body (enhance)', sphere: 'Enhancement', category: 'Magic talent' },
          ],
        },
      }),
    ),
  })
  await expect(page.locator('dialog')).toHaveCount(0)
  if (await page.locator('nav').isHidden()) await button(page, 'Show sections').click()
  await button(page.locator('nav'), 'Spheres').click()
  await page.getByText('Group picks on the PDF', { exact: true }).click()
  const pick = page.getByRole('checkbox', { name: /Enhancement · Energize Body/ })
  await pick.check()
  await expect(pick).toBeChecked()
  await button(page, 'Export').click()
  const backup = JSON.parse((await download(page, 'Download .char')).bytes.toString())
  const hero = backup.hero
  expect(hero.details['Tradition pick: Magic ' + hero.features[0].id]).toBe('yes')
  expect((await pdf(page)).pages).toBeGreaterThan(1)
})
