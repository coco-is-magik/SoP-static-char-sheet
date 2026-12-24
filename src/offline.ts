// Both pages share only the cache of public files. Neither needs access to the
// other's session or character storage to register the worker.
export type OfflineState = 'preparing' | 'ready' | 'update' | 'failed' | 'unavailable'

export function startOffline(report: (state: OfflineState) => void = () => {}) {
  let registration: ServiceWorkerRegistration | undefined

  async function register() {
    try {
      if (!navigator.serviceWorker) return report('unavailable')
      report('preparing')
      const reg = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
      registration = reg
      function refresh() {
        if (reg.active?.state === 'activated') report(reg.waiting ? 'update' : 'ready')
        else if (!reg.installing && !reg.waiting && !reg.active) report('failed')
      }
      function watchInstall() {
        reg.installing?.addEventListener('statechange', refresh)
        refresh()
      }
      reg.addEventListener('updatefound', watchInstall)
      reg.waiting?.addEventListener('statechange', refresh)
      reg.active?.addEventListener('statechange', refresh)
      watchInstall()
    } catch (error) {
      report(error instanceof DOMException && error.name === 'SecurityError' ? 'unavailable' : 'failed')
    }
  }

  if (import.meta.env.PROD) {
    void register()
    window.addEventListener('online', () => {
      // A failed update leaves the last complete version available.
      if (registration?.active) void registration.update().catch(() => {})
      else if (!registration?.installing) void register()
    })
  } else report('unavailable')
  return register
}
