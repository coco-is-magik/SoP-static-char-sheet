import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { cpSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, extname } from 'node:path'
import { writeServiceWorker } from '../scripts/offline.js'

const setup = (page) => page.locator('footer .offlineLink')
async function rename(page, name) {
  await page.getByLabel('Character name', { exact: true }).first().fill(name)
  await expect(page.locator('.name')).toHaveText(name)
  await expect(page.locator('.status')).toHaveText('Saved locally')
}

test('a phone can reopen, edit and export a saved character and use the separate API offline', async ({
  page,
  context,
}) => {
  test.setTimeout(45000)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await expect(setup(page)).toHaveText('Ready offline', { timeout: 10000 })
  await page.getByRole('button', { name: 'Characters', exact: true }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Ready offline/ })
    .click()
  await expect(page.getByRole('dialog')).toContainText('Installation is optional')
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await rename(page, 'Dawn')
  await context.setOffline(true)
  await expect(page.locator('.offlineNotice')).toContainText('Offline')
  await page.reload()
  await expect(page.locator('.name')).toHaveText('Dawn')
  await expect(setup(page)).toHaveText('Ready offline')
  await rename(page, 'Raven')
  await page.close()

  const reopened = await context.newPage()
  const response = await reopened.goto('/?game=1')
  expect(response.fromServiceWorker()).toBe(true)
  await expect(reopened.locator('.name')).toHaveText('Raven')
  expect(await reopened.evaluate(() => typeof window.Sheet)).toBe('undefined')
  const download = reopened.waitForEvent('download')
  await reopened.getByRole('button', { name: 'Back up character' }).click()
  const file = await (await download).path()
  expect(JSON.parse(await readFile(file, 'utf8')).hero.name).toBe('Raven')

  await reopened.goto('/api')
  await reopened.selectOption('#examples', 'hero')
  await expect(reopened.locator('#status')).toHaveText('Sheet loaded')
  expect(await reopened.evaluate(() => window.Sheet.get().hero.name)).toBe('Mara')
  await reopened.reload()
  expect(await reopened.evaluate(() => window.Sheet.get().hero.name)).toBe('')
  await reopened.goto('/api/examples/')
  await expect(reopened.locator('h1')).toHaveText('Example character files')
  const fetched = await reopened.evaluate(async () => {
    const urls = [
      '/api/docs.md',
      '/api/schema.json',
      '/api/template.json',
      '/api/examples/party.json',
      '/unknown',
    ]
    return Promise.all(
      urls.map((url) =>
        fetch(url).then(
          (res) => res.ok,
          () => false,
        ),
      ),
    )
  })
  expect(fetched).toEqual([true, true, true, true, false])
  await reopened.goto('/')
  await expect(reopened.locator('.name')).toHaveText('Raven')
  await context.setOffline(false)
  await expect(reopened.locator('.offlineNotice')).toHaveCount(0)
})

test('the installable sheet advertises valid app and home screen icons', async ({ page, context }) => {
  await page.goto('/')
  await expect(setup(page)).toHaveText('Ready offline')
  // Playwright uses a private profile, so supply the browser's one-shot prompt.
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true })
    event.prompt = async () => window.dispatchEvent(new Event('appinstalled'))
    window.dispatchEvent(event)
  })
  await setup(page).click()
  await page.getByRole('button', { name: 'Install app' }).click()
  await expect(page.getByRole('dialog')).not.toContainText('Install on this device')
  await context.setOffline(true)
  const app = await page.evaluate(async () => {
    const manifest = await (await fetch(document.querySelector('link[rel=manifest]').href)).json()
    const icons = [...manifest.icons, { src: document.querySelector('link[rel=apple-touch-icon]').href }]
    const sizes = await Promise.all(
      icons.map(async (icon) => {
        const image = new Image()
        image.src = icon.src
        await image.decode()
        return [image.naturalWidth, image.naturalHeight]
      }),
    )
    return { start: manifest.start_url, display: manifest.display, sizes }
  })
  expect(app).toEqual({
    start: '/',
    display: 'standalone',
    sizes: [
      [192, 192],
      [512, 512],
      [512, 512],
      [180, 180],
    ],
  })
})

test('unavailable service workers do not interrupt local saves', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'serviceWorker', { value: undefined }))
  await page.goto('/')
  await expect(setup(page)).toHaveText('Offline access unavailable')
  await rename(page, 'Sky')
  await page.reload()
  await expect(page.locator('.name')).toHaveText('Sky')
})

// Serve two releases on one origin, including a 200 SPA fallback in place of
// one file. Browser request interception doesn't cover service worker installs.
async function serveReleases(info) {
  const dir = info.outputPath('dist')
  cpSync('dist', dir, { recursive: true })
  const files = new Set(readdirSync(dir, { recursive: true }).filter((name) => extname(name)))
  const types = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.webmanifest': 'application/manifest+json',
    '.png': 'image/png',
    '.json': 'application/json',
  }
  const html = join(dir, 'index.html')
  const original = readFileSync(html, 'utf8')
  const site = {
    broken: false,
    publish(version) {
      writeFileSync(
        html,
        version === 1 ? original : original.replace('<html ', '<html data-release="2" '),
      )
      writeServiceWorker(dir)
    },
    close() {
      server.close()
      server.closeAllConnections()
    },
  }
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname.slice(1)
    const file =
      site.broken && path === 'api/examples/party.json'
        ? 'index.html'
        : path + (path === '' || path.endsWith('/') ? 'index.html' : '')
    if (!files.has(file)) return res.writeHead(404).end()
    res.writeHead(200, {
      'Content-Type': types[extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    })
    res.end(readFileSync(join(dir, file)))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  site.origin = 'http://127.0.0.1:' + server.address().port
  return site
}

test('incomplete installs can retry and updates wait for play to finish', async ({
  page,
  context,
}, info) => {
  test.setTimeout(60000)
  const site = await serveReleases(info)
  try {
    site.broken = true
    await page.goto(site.origin)
    await expect(setup(page)).toHaveText('Offline setup failed', { timeout: 10000 })
    await rename(page, 'Fern')
    site.broken = false
    await setup(page).click()
    await page.getByRole('button', { name: 'Retry offline setup' }).click()
    await expect(page.getByRole('dialog').getByRole('status')).toHaveText('Ready offline', {
      timeout: 10000,
    })
    await page.getByRole('button', { name: 'Close', exact: true }).click()
    const oldCaches = await page.evaluate(async () => {
      await caches.open('unrelated')
      return caches.keys()
    })
    expect(oldCaches).toHaveLength(2)

    site.publish(2)
    site.broken = true
    const rejectUpdate = () =>
      page.evaluate(async () => {
        const reg = await navigator.serviceWorker.ready
        const rejected = new Promise((resolve) => {
          reg.addEventListener(
            'updatefound',
            () => {
              const worker = reg.installing
              worker.addEventListener('statechange', () => {
                if (worker.state === 'redundant') resolve()
              })
            },
            { once: true },
          )
        })
        await reg.update()
        await rejected
      })
    await rejectUpdate()
    await expect(setup(page)).toHaveText('Ready offline')
    expect(await page.evaluate(() => caches.keys())).toEqual(oldCaches)
    await context.setOffline(true)
    await page.reload()
    await expect(page.locator('.name')).toHaveText('Fern')
    await expect(page.locator('html')).not.toHaveAttribute('data-release', '2')
    site.broken = false
    await context.setOffline(false)
    await expect(page.locator('.offlineNotice')).toContainText('Update ready', { timeout: 15000 })
    // Even a failed rollback to the active build must leave both caches intact.
    const both = await page.evaluate(() => caches.keys())
    expect(both).toHaveLength(3)
    site.publish(1)
    site.broken = true
    await rejectUpdate()
    expect(await page.evaluate(() => caches.keys())).toEqual(both)
    await context.setOffline(true)
    await rename(page, 'Fern II')
    await expect(page.locator('html')).not.toHaveAttribute('data-release', '2')
    await page.close()

    const next = await context.newPage()
    await next.goto(site.origin)
    await expect(next.locator('html')).toHaveAttribute('data-release', '2')
    await expect(next.locator('.name')).toHaveText('Fern II')
    const updated = await next.evaluate(() => caches.keys())
    expect(updated).toHaveLength(2)
    expect(updated).toContain('unrelated')
    expect(updated).not.toEqual(oldCaches)
  } finally {
    site.close()
  }
})

const refresh = (page) => page.getByRole('button', { name: 'Save and refresh' })

async function offerUpdate(page, site) {
  site.publish(2)
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    await registration.update()
  })
  await expect(refresh(page)).toBeVisible({ timeout: 15000 })
}

test('Save and refresh waits for pending edits and loads the downloaded update in just this tab', async ({
  page,
  context,
}, info) => {
  test.setTimeout(45000)
  const site = await serveReleases(info)
  try {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto(site.origin + '/?game=1')
    await expect(setup(page)).toHaveText('Ready offline')
    await rename(page, 'Rook')
    const other = await context.newPage()
    await other.goto(site.origin)
    await expect(setup(other)).toHaveText('Ready offline')
    await other.getByRole('button', { name: 'Characters', exact: true }).click()
    await other.getByRole('button', { name: 'New character' }).click()
    await rename(other, 'Raven')
    await offerUpdate(page, site)
    await expect(refresh(other)).toBeVisible()
    await context.setOffline(true)
    await expect(page.locator('.offlineNotice')).toContainText('Offline')
    await page.getByRole('button', { name: 'Show sections' }).click()
    await page.locator('nav').getByRole('button', { name: 'Combat', exact: true }).click()

    // Hold a read transaction open so the autosave has to wait. Two rapid
    // edits exercise both the in-flight write and the next queued save.
    await page.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const open = indexedDB.open('spheres-sheet')
          open.onerror = () => reject(open.error)
          open.onsuccess = () => {
            const tx = open.result.transaction('characters')
            const read = () => {
              tx.objectStore('characters').count().onsuccess = read
            }
            read()
            window.releaseSave = () => tx.abort()
            resolve()
          }
        }),
    )
    const increase = page.getByRole('button', { name: 'Increase Hit Points' })
    await increase.click()
    await increase.click()
    await expect(page.locator('.status')).toHaveText('Saving…')
    await refresh(page).click()
    await expect(page.locator('.offlineNotice button')).toBeDisabled()
    expect(await page.evaluate(async () => (await navigator.serviceWorker.ready).waiting?.state)).toBe(
      'installed',
    )
    await page.evaluate(() => window.releaseSave())
    await expect(page.locator('html')).toHaveAttribute('data-release', '2', { timeout: 10000 })
    await expect(page.locator('.name')).toHaveText('Rook')
    await expect(page.locator('.hp b')).toHaveText('2')
    await expect(page.locator('nav [aria-current]')).toHaveText('Combat')
    await expect(setup(page)).toHaveText('Ready offline')
    await expect(refresh(page)).toHaveCount(0)
    expect(page.url()).toBe(site.origin + '/?game=1')

    // An old page can opt in after the worker has already been promoted.
    await expect(other.locator('html')).not.toHaveAttribute('data-release', '2')
    await expect(other.locator('.name')).toHaveText('Raven')
    await setup(other).click()
    await refresh(other.getByRole('dialog')).click()
    await expect(other.locator('html')).toHaveAttribute('data-release', '2')
    await expect(other.locator('.name')).toHaveText('Raven')
  } finally {
    site.close()
  }
})

test('a conflicting save keeps the waiting version and the unsaved character open', async ({
  page,
  context,
}, info) => {
  test.setTimeout(35000)
  const site = await serveReleases(info)
  try {
    await page.goto(site.origin)
    await expect(setup(page)).toHaveText('Ready offline')
    await rename(page, 'Dawn')
    const other = await context.newPage()
    await other.goto(site.origin)
    await expect(other.locator('.name')).toHaveText('Dawn')
    await rename(other, 'Newer save')
    await offerUpdate(page, site)
    await page.getByLabel('Character name', { exact: true }).first().fill('Local draft')
    await expect(page.getByRole('alert')).toContainText('Changed in another tab')
    await refresh(page).click()
    await expect(refresh(page)).toBeEnabled()
    await expect(page.locator('.status')).toHaveText('Unsaved')
    await expect(page.locator('.name')).toHaveText('Local draft')
    await expect(page.getByRole('button', { name: 'Export JSON' })).toBeVisible()
    expect(await page.evaluate(async () => (await navigator.serviceWorker.ready).waiting?.state)).toBe(
      'installed',
    )
    await expect(other.locator('.name')).toHaveText('Newer save')
  } finally {
    site.close()
  }
})

test('failed activation lets the player retry without leaving the sheet', async ({ page }, info) => {
  test.setTimeout(30000)
  const site = await serveReleases(info)
  try {
    await page.goto(site.origin)
    await expect(setup(page)).toHaveText('Ready offline')
    await rename(page, 'Birch')
    await offerUpdate(page, site)
    await page.evaluate(async () => {
      const worker = (await navigator.serviceWorker.ready).waiting
      worker.postMessage = () => {
        delete worker.postMessage
        throw new DOMException('Worker unavailable', 'InvalidStateError')
      }
    })
    await refresh(page).click()
    await expect(page.getByRole('alert')).toContainText('Couldn’t apply the update')
    await expect(page.locator('html')).not.toHaveAttribute('data-release', '2')
    await rename(page, 'Birch II')
    await refresh(page).click()
    await expect(page.locator('html')).toHaveAttribute('data-release', '2')
    await expect(page.locator('.name')).toHaveText('Birch II')
  } finally {
    site.close()
  }
})
