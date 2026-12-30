import {
  computed,
  provide,
  inject,
  ref,
  onMounted,
  onBeforeUnmount,
  watch,
  type Ref,
  type InjectionKey,
} from 'vue'
import type { Actor } from './model.ts'
import { balancedRight } from './balance.ts'

type Layout = NonNullable<Actor['layout']>[string]
const touchHoldMs = 700
const context: InjectionKey<ReturnType<typeof board>> = Symbol()
const title = (p: HTMLElement) => p.dataset.panel!
const height = (p: HTMLElement) => p.getBoundingClientRect().height
const px = (value: number) => `${value}px`

// Keep the original Vue nodes (including focused editors) in place. Both the
// preview and the committed layout use the same independently packed lanes.
function board(actor: Ref<Actor | undefined>, tab: Ref<string>) {
  const saved = computed<Layout>(() => actor.value?.layout?.[tab.value] ?? { order: [], closed: [] })
  function write(value: Layout) {
    const a = actor.value
    if (a) a.layout = { ...a.layout, [tab.value]: value }
  }
  let grid: HTMLElement | undefined
  const compact = matchMedia('(max-width: 1060px)')
  const slot = document.createElement('div')
  slot.className = 'dropTarget'
  slot.setAttribute('aria-hidden', 'true')
  let drag:
    | {
        node: HTMLElement
        header: HTMLElement
        id: number
        startX: number
        startY: number
        x: number
        y: number
        dx: number
        dy: number
        active: boolean
        hold?: number | 'ready'
        preview?: Layout
      }
    | undefined
  let frame = 0
  const nodes = () => Array.from(grid?.querySelectorAll<HTMLElement>('[data-panel]') ?? [])
  // Height changes only affect spacing. Choose columns only during explicit moves.
  function current(all = nodes()): Layout {
    const { order, closed, right } = saved.value
    const list = [...new Set(order.filter((t) => all.some((p) => title(p) === t)))]
    const other = all
      .filter((p) => p.parentElement === grid || p.parentElement !== grid?.firstElementChild)
      .map(title)
    const missing = all.filter((p) => !list.includes(title(p)))
    if (compact.matches)
      missing.sort((a, b) => Number(getComputedStyle(a).order) - Number(getComputedStyle(b).order))
    return {
      order: [...list, ...missing.map(title)],
      closed,
      right: [
        ...(right ?? list.filter((_, i) => i % 2 === 1)),
        ...missing.map(title).filter((t) => other.includes(t)),
      ],
    }
  }
  function render() {
    if (!grid || !grid.isConnected) return
    const all = nodes(),
      bounds = grid.getBoundingClientRect(),
      gap = parseFloat(getComputedStyle(grid).rowGap)
    const width = compact.matches ? bounds.width : (bounds.width - gap) / 2
    // Geometry belongs to the panel. Inherited custom properties forced
    // style updates throughout every nested form control when a panel moved.
    for (const p of all) p.style.width = px(width)
    const sizes = new Map(all.map((p) => [title(p), height(p)]))
    const base = current(all)
    let layout = base
    if (drag?.active) {
      const d = drag,
        name = title(d.node)
      d.node.style.transform = `translate3d(${px(d.x - d.dx)},${px(d.y - d.dy)},0)`
      const x = d.x - bounds.left,
        y = d.y - bounds.top
      d.preview = undefined
      const originalBottom = Math.max(
        ...[false, true].map((side) =>
          base.order.reduce(
            (sum, t) =>
              sum + (compact.matches || base.right!.includes(t) === side ? sizes.get(t)! + gap : 0),
            0,
          ),
        ),
      )
      if (x >= 0 && x <= bounds.width && y >= -gap && y <= originalBottom) {
        const right = x > bounds.width / 2
        const side = compact.matches ? base.right! : base.right!.filter((t) => t !== name)
        if (!compact.matches && right) side.push(name)
        // Balance first: a panel entering this column must participate in hit
        // testing, not displace the requested slot after insertion.
        const balanced = compact.matches ? side : balancedRight(base.order, side, sizes, gap, name)
        const lane = base.order.filter((t) => compact.matches || balanced.includes(t) === right)
        let top = 0,
          after: string | undefined,
          before: string | undefined
        const sameColumn = compact.matches || base.right!.includes(name) === right
        const origin = sameColumn ? lane.indexOf(name) : -1
        for (const [i, t] of lane.entries()) {
          const h = sizes.get(t)!
          if (t === name) {
            if (sameColumn) top += h + gap
            continue
          }
          // Compare against stable positions, never the moving placeholder.
          // Across columns, use the nearest slot to the lifted panel's top.
          const threshold = origin < 0 ? (h + gap) / 2 + d.dy : i < origin ? h - 6 : 6
          if (y < top + threshold) {
            before = t
            break
          }
          after = t
          top += h + gap
        }
        const order = base.order.filter((t) => t !== name)
        const unchanged = origin >= 0 && lane[origin - 1] === after && lane[origin + 1] === before
        const at = unchanged
          ? base.order.indexOf(name)
          : !after
            ? 0
            : before
              ? order.indexOf(before)
              : after
                ? order.indexOf(after) + 1
                : order.length
        order.splice(at, 0, name)
        d.preview = layout = { ...base, order, right: balanced }
      }
    }
    const bottom = [0, 0]
    for (const t of layout.order) {
      const p = all.find((n) => title(n) === t)!
      const lane = !compact.matches && layout.right!.includes(t) ? 1 : 0
      const left = lane * (width + gap),
        top = bottom[lane],
        h = sizes.get(t)!
      const moving = drag?.active && p === drag.node
      p.style.left = px(moving ? 0 : left)
      p.style.top = px(moving ? 0 : top)
      if (moving) {
        Object.assign(slot.style, { left: px(left), top: px(top), width: px(width), height: px(h) })
        if (!slot.isConnected) grid.append(slot)
      }
      bottom[lane] += h + gap
    }
    grid.style.height = px(Math.max(0, Math.max(...bottom) - gap))
  }
  const observer = new ResizeObserver(render)
  // Vue mounts every panel of a tab in one flush. Pack the resulting DOM
  // once before paint, instead of forcing layout for every individual panel.
  let pending = false
  function scheduleLayout() {
    if (pending) return
    pending = true
    queueMicrotask(() => {
      pending = false
      if (!grid?.isConnected) {
        observer.disconnect()
        grid = undefined
      } else render()
    })
  }
  function attach(p: HTMLElement) {
    const parent = p.closest<HTMLElement>('.columns')
    if (!parent) return
    if (grid !== parent) {
      observer.disconnect()
      grid = parent
      grid.classList.add('packed')
      observer.observe(grid)
    }
    observer.observe(p)
    scheduleLayout()
  }
  function detach(p: HTMLElement) {
    if (drag?.node === p) cancel()
    observer.unobserve(p)
    scheduleLayout()
  }
  function escape(e: KeyboardEvent) {
    if (e.key === 'Escape') cancel()
  }
  function cancel() {
    const d = drag
    if (!d) return
    drag = undefined
    if (typeof d.hold === 'number') window.clearTimeout(d.hold)
    d.header.classList.remove('dragReady')
    window.removeEventListener('scroll', cancelPending)
    cancelAnimationFrame(frame)
    window.removeEventListener('keydown', escape, true)
    window.removeEventListener('blur', cancel)
    window.removeEventListener('scroll', render)
    slot.remove()
    d.node.classList.remove('dragging')
    d.node.style.removeProperty('transform')
    if (d.header.hasPointerCapture(d.id)) d.header.releasePointerCapture(d.id)
    render()
  }
  function start(node: HTMLElement, e: PointerEvent) {
    if (!grid?.contains(node) || drag || !e.isPrimary || e.button !== 0) return
    const header = e.currentTarget as HTMLElement,
      b = node.getBoundingClientRect(),
      x = e.clientX,
      y = e.clientY
    drag = {
      node,
      header,
      id: e.pointerId,
      startX: x,
      startY: y,
      x,
      y,
      dx: x - b.left,
      dy: y - b.top,
      active: false,
    }
    if (compact.matches && e.pointerType === 'touch') {
      drag.hold = window.setTimeout(() => {
        if (!drag) return
        drag.hold = 'ready'
        header.classList.add('dragReady')
      }, touchHoldMs)
      window.addEventListener('scroll', cancelPending, { passive: true })
    }
    header.setPointerCapture(e.pointerId)
    window.addEventListener('keydown', escape, true)
    window.addEventListener('blur', cancel)
    window.addEventListener('scroll', render, { passive: true })
  }
  function cancelPending() {
    if (!drag?.active) cancel()
  }
  // Let the browser own swipes. Only a deliberate hold may block native panning.
  function touchMove(e: TouchEvent) {
    if (drag?.hold === undefined || drag.header !== e.currentTarget) return
    if (e.touches.length !== 1 || !e.cancelable) return cancel()
    if (drag.hold === 'ready') e.preventDefault()
  }
  function scroll() {
    if (!drag?.active) return
    const edge = Math.max(48, document.querySelector('.sticky')?.getBoundingClientRect().bottom ?? 0)
    const top = grid?.getBoundingClientRect().top ?? edge
    const delta =
      drag.y > innerHeight - 48 ? 12 : drag.y < edge + 20 && top < edge ? Math.max(-12, top - edge) : 0
    if (delta) {
      const old = scrollY
      window.scrollBy(0, delta)
      if (scrollY !== old) frame = requestAnimationFrame(scroll)
    }
  }
  function move(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return false
    if (!drag.active && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 6) return false
    if (typeof drag.hold === 'number') {
      cancel()
      return true // Suppress a tap after a short swipe.
    }
    drag.active = true
    drag.x = e.clientX
    drag.y = e.clientY
    drag.node.classList.add('dragging')
    render()
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(scroll)
    return true
  }
  function end(e: PointerEvent) {
    if (drag?.id !== e.pointerId) return
    if (drag.preview) write(drag.preview)
    cancel()
  }
  function key(node: HTMLElement, e: KeyboardEvent) {
    if (!e.altKey || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) || drag) return
    e.preventDefault()
    if (!grid?.contains(node)) return
    const sizes = new Map(nodes().map((p) => [title(p), height(p)]))
    const gap = parseFloat(getComputedStyle(grid).rowGap)
    const state = current(),
      name = title(node),
      right = state.right!,
      order = state.order
    const i = order.indexOf(name)
    if (i < 0) return
    if (!compact.matches && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      state.right = right.filter((t) => t !== name)
      if (e.key === 'ArrowRight') state.right.push(name)
      state.right = balancedRight(order, state.right, sizes, gap, name)
    } else {
      const lane = order.filter((t) => compact.matches || right.includes(t) === right.includes(name))
      const j = order.indexOf(
        lane[lane.indexOf(name) + (['ArrowUp', 'ArrowLeft'].includes(e.key) ? -1 : 1)],
      )
      if (j < 0) return
      order[i] = order[j]
      order[j] = name
    }
    write(state)
    render()
    node.querySelector('.panelToggle')?.scrollIntoView({ block: 'nearest' })
  }
  watch(saved, scheduleLayout, { flush: 'post' })
  watch(tab, cancel)
  window.addEventListener('resize', render)
  compact.addEventListener('change', render)
  onBeforeUnmount(() => {
    cancel()
    observer.disconnect()
    window.removeEventListener('resize', render)
    compact.removeEventListener('change', render)
  })
  return { saved, write, attach, detach, start, move, touchMove, end, cancel, key }
}
export function provideLayout(actor: Ref<Actor | undefined>, tab: Ref<string>) {
  provide(context, board(actor, tab))
}
export function usePanel(props: { title: string }) {
  const b = inject(context)!,
    panel = ref<HTMLElement>()
  const closed = computed(() => b.saved.value.closed.includes(props.title))
  const arranged = computed(() => b.saved.value.order.includes(props.title))
  onMounted(() => {
    if (panel.value) b.attach(panel.value)
  })
  onBeforeUnmount(() => {
    if (panel.value) b.detach(panel.value)
  })
  function toggle() {
    const state = b.saved.value,
      old = state.closed
    b.write({
      ...state,
      closed: closed.value ? old.filter((t) => t !== props.title) : [...old, props.title],
    })
  }
  let moved = false
  function start(e: PointerEvent) {
    moved = false
    b.start(panel.value!, e)
  }
  function move(e: PointerEvent) {
    if (b.move(e)) moved = true
  }
  function click(e: MouseEvent) {
    if (!e.detail || !moved) toggle()
  }
  return {
    panel,
    closed,
    arranged,
    toggle,
    key: (e: KeyboardEvent) => b.key(panel.value!, e),
    start,
    move,
    touchMove: b.touchMove,
    end: b.end,
    cancel: b.cancel,
    click,
  }
}
