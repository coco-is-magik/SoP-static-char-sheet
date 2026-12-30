import { onMounted, onBeforeUnmount } from 'vue'

// The keyboard can shrink only the visual viewport, leaving a focused field
// beneath it. Don't pull the page back to the field on a normal scroll or pan.
function revealEditor(view: VisualViewport, previousHeight: number) {
  const field = document.activeElement
  if (!(field instanceof HTMLElement) || !field.matches('input, select, textarea')) return
  if (field.closest('dialog')) {
    field.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    return
  }
  const bounds = field.getBoundingClientRect()
  // Reappearing browser controls also resize the viewport while scrolling.
  if (bounds.bottom <= view.offsetTop || bounds.top >= view.offsetTop + previousHeight) return
  const bar = document.querySelector<HTMLElement>('.sticky')
  const pinned = bar && getComputedStyle(bar).position === 'sticky' ? bar.offsetHeight : 0
  const tab = document.querySelector('.showSections')?.getBoundingClientRect()
  const top = Math.max(view.offsetTop, pinned) + 8
  const bottom = Math.min(view.offsetTop + view.height, tab?.top ?? Infinity) - 8
  if (bounds.top < top || bounds.bottom > bottom) {
    const space = Math.max(0, bottom - top - bounds.height)
    window.scrollBy(0, bounds.top - top - space / 2)
  }
}

// A fixed element uses the layout viewport. Pin the sheet controls to the
// part that remains visible when the player zooms, pans or opens a keyboard.
export function useSheetViewport() {
  const view = window.visualViewport
  if (!view) return
  const root = document.documentElement
  let frame = 0
  let lastHeight = view.height
  let lastScale = view.scale
  let focused = false
  const update = () => {
    frame = 0
    const { offsetLeft, offsetTop, width, height, scale } = view
    if (!width || !height) return
    const insets = {
      left: offsetLeft,
      top: offsetTop,
      right: window.innerWidth - width - offsetLeft,
      bottom: window.innerHeight - height - offsetTop,
    }
    for (const [side, amount] of Object.entries(insets)) {
      const name = '--view-' + side
      const value = Math.max(0, Math.round(amount)) + 'px'
      if (root.style.getPropertyValue(name) !== value) root.style.setProperty(name, value)
    }
    root.classList.toggle('shortViewport', height <= 540)
    if ((focused && height <= 540) || (height < lastHeight && scale === lastScale))
      revealEditor(view, lastHeight)
    lastHeight = height
    lastScale = scale
    focused = false
  }
  function focus() {
    focused = true
    schedule()
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update)
  }
  onMounted(() => {
    update()
    document.addEventListener('focusin', focus)
    view.addEventListener('resize', schedule)
    view.addEventListener('scroll', schedule)
    window.addEventListener('resize', schedule)
    window.addEventListener('pageshow', schedule)
  })
  onBeforeUnmount(() => {
    cancelAnimationFrame(frame)
    document.removeEventListener('focusin', focus)
    view.removeEventListener('resize', schedule)
    view.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', schedule)
    window.removeEventListener('pageshow', schedule)
    root.classList.remove('shortViewport')
    for (const side of ['left', 'top', 'right', 'bottom']) root.style.removeProperty('--view-' + side)
  })
}
