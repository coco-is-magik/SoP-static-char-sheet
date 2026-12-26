// Both pages share only the cache of public files. Neither needs access to the
// other's session or character storage to register the worker.
export type OfflineState = 'preparing' | 'ready' | 'update' | 'failed' | 'unavailable'

export function startOffline(report: (state: OfflineState) => void = () => {}) {
  let registration: ServiceWorkerRegistration | undefined
  // Other tabs can promote the waiting worker. Keep offering a refresh in
  // this tab until its document has actually loaded the new build.
  let original: ServiceWorker | undefined

  async function register() {
    try {
      if (!navigator.serviceWorker) return report('unavailable')
      original ??= navigator.serviceWorker.controller ?? undefined
      report('preparing')
      const reg = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
      registration = reg
      function refresh() {
        if (reg.active?.state === 'activated') {
          original ??= reg.active
          report(reg.waiting || reg.active !== original ? 'update' : 'ready')
        } else if (!reg.installing && !reg.waiting && !reg.active) report('failed')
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
  function applyUpdate() {
    const worker = registration?.waiting ?? registration?.active
    if (!worker || worker === original) throw new Error('No installed update')
    return activate(worker)
  }
  return { retry: register, applyUpdate }
}

// A controller change can precede completion of the activate handler. Wait
// for both before navigating, so the reload uses the verified new cache.
function activate(worker: ServiceWorker) {
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(fail, 15000)
    function cleanup() {
      clearTimeout(timer)
      navigator.serviceWorker.removeEventListener('controllerchange', check)
      worker.removeEventListener('statechange', check)
    }
    function fail() {
      cleanup()
      reject(new Error('Update could not activate'))
    }
    function check() {
      if (worker.state === 'redundant') return fail()
      if (worker.state === 'activated' && navigator.serviceWorker.controller === worker) {
        cleanup()
        resolve()
      }
    }
    navigator.serviceWorker.addEventListener('controllerchange', check)
    worker.addEventListener('statechange', check)
    try {
      if (worker.state === 'installed') worker.postMessage('APPLY_UPDATE')
      check()
    } catch {
      fail()
    }
  })
}
