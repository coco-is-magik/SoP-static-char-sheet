import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, sep } from 'node:path'

// Cache the actual production output, including both entry points and public files.
// Serve directory indexes under the URLs Cloudflare Pages uses after redirects.
export function writeServiceWorker(dir) {
  const files = {}
  for (const name of readdirSync(dir, { recursive: true, withFileTypes: false }).sort()) {
    if (name === 'sw.js' || !/\.(html|css|js|woff2?|svg|webp|png|webmanifest|json|md)$/.test(name))
      continue
    const path = '/' + name.split(sep).join('/')
    const digest = createHash('sha256')
      .update(readFileSync(join(dir, name)))
      .digest('base64')
    files[path.replace(/\/index\.html$/, '/')] = 'sha256-' + digest
  }
  for (const required of ['/', '/api/', '/api/examples/', '/manifest.webmanifest']) {
    if (!files[required]) throw new Error('Missing offline entry ' + required)
  }
  const source = readFileSync(new URL('./service-worker.js', import.meta.url), 'utf8')
  const body = 'const files = ' + JSON.stringify(files, null, 2) + '\n' + source
  const version = createHash('sha256').update(body).digest('hex').slice(0, 24)
  writeFileSync(join(dir, 'sw.js'), 'const version = ' + JSON.stringify(version) + '\n' + body)
}
