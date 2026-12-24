import '@fontsource/source-sans-3/latin-400.css'
import '@fontsource/source-sans-3/latin-600.css'
import '@fontsource/source-sans-3/latin-700.css'
import { createSheetAPI, SheetError } from './sheet.ts'
import { startOffline } from '../offline.ts'
import './style.css'

declare global {
  interface Window {
    Sheet: ReturnType<typeof createSheetAPI>
  }
}

const input = document.querySelector<HTMLTextAreaElement>('#character-input')!
const output = document.querySelector<HTMLTextAreaElement>('#character-output')!
const status = document.querySelector<HTMLElement>('#status')!
const examples = document.querySelector<HTMLSelectElement>('#examples')!
const file = document.querySelector<HTMLInputElement>('#character-file')!
const format = (obj: unknown) => JSON.stringify(obj, null, 2)

function show(value: unknown, message: string, error = false) {
  output.value = format(value)
  output.scrollTop = 0
  status.textContent = message
  status.classList.toggle('error', error)
}

const api = createSheetAPI((data) => {
  input.value = format(data)
  show(data, 'Sheet loaded')
})
window.Sheet = api

function validate() {
  const result = api.validate(input.value)
  show(result, result.valid ? 'Valid character' : 'Check input', !result.valid)
}
function reset() {
  api.create()
  input.value = format({ version: 1, hero: { name: '' } })
  validate()
}
function run(action: () => void) {
  try {
    action()
  } catch (e) {
    if (!(e instanceof SheetError)) throw e
    show({ valid: false, errors: e.errors }, 'Check input', true)
  }
}
function button(id: string, handler: () => void) {
  document.getElementById(id)!.addEventListener('click', () => run(handler))
}
button('create-character', reset)
button('import-character', () => file.click())
button('load-character', () => api.load(input.value))
button('validate-character', validate)
button('calculate-character', () => show(api.calculate(input.value), 'Calculated'))
button('export-character', () => {
  const doc = api.load(input.value)
  const url = URL.createObjectURL(new Blob([api.export()], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = (doc.hero.name.trim().replace(/[^\p{L}\d_-]+/gu, '-') || 'character') + '.usop.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
  show(doc, 'Exported character')
})
button('copy-output', async () => {
  try {
    await navigator.clipboard.writeText(output.value)
    status.textContent = 'Copied JSON'
  } catch {
    output.focus()
    output.select()
    status.textContent = 'Selected JSON. Use your copy shortcut.'
  }
})
input.addEventListener('input', () => {
  status.textContent = 'Input changed'
  status.classList.remove('error')
})
async function openFile(read: () => Promise<string>) {
  try {
    const text = await read()
    input.value = text
    run(() => api.load(text))
  } catch {
    show(
      { valid: false, errors: [{ code: 'read_error', path: [], message: 'Could not read file.' }] },
      'Open failed',
      true,
    )
  }
}
file.addEventListener('change', () => {
  const chosen = file.files?.[0]
  file.value = ''
  if (chosen) void openFile(() => chosen.text())
})
examples.addEventListener('change', () => {
  const name = examples.value
  examples.value = ''
  if (!name) return
  void openFile(async () => {
    const response = await fetch('/api/examples/' + name + '.json')
    if (!response.ok) throw new Error()
    return response.text()
  })
})
reset()
startOffline()
