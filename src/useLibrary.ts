import { ref, computed, watch, nextTick, onMounted } from 'vue'
import { newSheet, copy, nameOf, importSheet, uid, type Actor, type Sheet } from './model.ts'
import { all, save, saveImport, Conflict } from './storage.ts'

export function useLibrary(resumeId = '') {
  const entries = ref<{ data: Sheet; revision: number }[]>([])
  const key = ref('')
  const current = computed(() => entries.value.find((r) => r.data.hero.id === key.value))
  const status = ref('Opening…')
  const error = ref('')
  const activeKey = 'spheres-last'
  let pending = false
  let writing: Promise<boolean> | undefined
  let blocked = false
  function select(s: Sheet) {
    key.value = s.hero.id
    try {
      localStorage.setItem(activeKey, key.value)
    } catch {}
  }
  function insert(s: Sheet, revision = 0) {
    entries.value.push({ data: s, revision })
    select(s)
  }
  onMounted(async () => {
    try {
      entries.value = await all()
      let last = resumeId
      try {
        last ||= localStorage.getItem(activeKey) ?? ''
      } catch {}
      if (entries.value.length)
        select(entries.value.find((r) => r.data.hero.id === last)?.data ?? entries.value[0].data)
      else insert(newSheet())
    } catch {
      blocked = true
      error.value =
        'Could not open local characters. Download a backup before leaving. Existing data has not been changed.'
      insert(newSheet())
    }
  })
  function failure(e: unknown) {
    status.value = 'Unsaved'
    error.value =
      e instanceof Conflict
        ? 'Changed in another tab. Export your edits, then reload before continuing.'
        : 'Local save failed. Export your character before leaving and check browser storage.'
  }
  // Callers that need a durable save must join any in-flight autosave,
  // including changes queued while the IndexedDB transaction completes.
  function persist(): Promise<boolean> {
    if (writing) return writing
    if (blocked || !current.value) return Promise.resolve(false)
    if (!pending) return Promise.resolve(!error.value)
    writing = flush()
    return writing
  }
  async function flush() {
    status.value = 'Saving…'
    try {
      while (pending) {
        pending = false
        const record = current.value!
        await save(record.data, record.revision)
        record.revision++
      }
      status.value = 'Saved locally'
      error.value = ''
      return true
    } catch (e) {
      pending = true
      failure(e)
      return false
    } finally {
      writing = undefined
    }
  }
  watch(
    () => current.value?.data,
    (data, prev) => {
      if (!data) return
      if (data !== prev && current.value!.revision > 0) {
        status.value = 'Saved locally'
        return
      }
      pending = true
      void persist()
    },
    { deep: true },
  )
  window.addEventListener('beforeunload', (e) => {
    if (pending || writing) {
      e.preventDefault()
      e.returnValue = true
    }
  })
  async function change(action: string, s?: Sheet) {
    await nextTick()
    while (writing) await writing
    if (pending || blocked) {
      alert('Save unavailable. Export your character before switching.')
      return false
    }
    if (action === 'new') insert(newSheet())
    else if (action === 'open' && s) select(s)
    else if (action === 'duplicate' && s) {
      const d = importSheet(copy(s))
      d.hero.name = nameOf(s.hero) + ' (copy)'
      insert(d)
    } else if (action === 'delete' && s) {
      if (!confirm('Permanently delete ' + nameOf(s.hero) + ' and its companions from this browser?'))
        return false
      const i = entries.value.findIndex((e) => e.data.hero.id === s.hero.id)
      try {
        await save(s, entries.value[i].revision, true)
      } catch (e) {
        failure(e)
        return false
      }
      if (s.hero.id === key.value) {
        const next = entries.value.find((e) => e.data.hero.id !== key.value)
        if (next) select(next.data)
        else insert(newSheet())
      }
      entries.value.splice(i, 1)
      return false
    } else if (action === 'import' && s) {
      // Only the hero ID keys the library. Companion and row IDs are sheet-local.
      if (entries.value.some((r) => r.data.hero.id === s.hero.id)) s.hero.id = uid()
      await saveImport(s)
      insert(s, 1)
    }
    return true
  }
  function download(format: 'char' | 'json' = 'char') {
    const s = current.value!.data
    const portable = format === 'char'
    // The input and storage schemas yield different key orders after reload.
    const { version, ...rest } = s
    const blob = new Blob([JSON.stringify({ version, ...rest }, null, 2)], {
      type: portable ? 'application/octet-stream' : 'application/json',
    })
    downloadFile(s.hero, blob, portable ? '.char' : '.usop.json')
  }
  // Flush queued edits before crossing a save-and-refresh boundary.
  return {
    entries,
    current,
    status,
    error,
    change,
    download,
    persist: async () => {
      await nextTick()
      return persist()
    },
  }
}

export function downloadFile(hero: Actor, blob: Blob, extension: '.char' | '.usop.json' | '.pdf') {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  const name = nameOf(hero)
    .replace(/[^\p{L}\d_-]+/gu, '-')
    .slice(0, 60)
  link.download = name + extension
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}
