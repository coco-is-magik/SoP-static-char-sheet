import { computed, ref, shallowRef } from 'vue'
import { startOffline, type OfflineState } from './offline.ts'

interface InstallPrompt extends Event {
  prompt(): Promise<void>
}

export function useOffline() {
  const state = ref<OfflineState>('preparing')
  const offline = ref(!navigator.onLine)
  const installed = ref(
    window.matchMedia('(display-mode: standalone)').matches ||
      ('standalone' in navigator && navigator.standalone === true),
  )
  const prompt = shallowRef<InstallPrompt>()
  const ready = computed(() => state.value === 'ready' || state.value === 'update')
  const label = computed(() => {
    if (ready.value) return 'Ready offline'
    if (state.value === 'preparing') return 'Preparing offline access…'
    if (state.value === 'failed') return 'Offline setup failed'
    return 'Offline access unavailable'
  })
  window.addEventListener('online', () => (offline.value = false))
  window.addEventListener('offline', () => (offline.value = true))
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    prompt.value = event as InstallPrompt
  })
  window.addEventListener('appinstalled', () => (installed.value = true))
  async function install() {
    const request = prompt.value
    prompt.value = undefined
    // If the browser withdraws the prompt, keep the menu instructions visible.
    await request?.prompt().catch(() => {})
  }
  const { retry, applyUpdate } = startOffline((next) => (state.value = next))
  return { state, ready, label, offline, installed, prompt, install, retry, applyUpdate }
}
