import type { Actor } from './model.ts'
import { sizes } from './presets.ts'
import { running } from './effects.ts'

export const modes = ['Half', 'Weightless', 'Float'] as const
export type Lighten = NonNullable<Actor['conditions'][number]['lighten']>
// Enhancement, Lighten Object: Small at CL 1; each successive breakpoint
// unlocks a larger target or a stronger mode on the previous targets.
const thresholds = [1, 3, 5, 8, 11, 15, 20, 25]
export function minimumCL(size: string, mode: Lighten['mode']) {
  const step = sizes.indexOf(size) - sizes.indexOf('Small') + modes.indexOf(mode)
  return thresholds[Math.max(0, step)]
}
export function lightenMode(a: Actor, id: string) {
  let best = -1
  for (const e of a.conditions) {
    const l = e.lighten
    if (l && id && l.itemId === id && running(e) && l.cl >= minimumCL(l.size, l.mode))
      best = Math.max(best, modes.indexOf(l.mode))
  }
  return best < 0 ? undefined : modes[best]
}
export function lightenSummary(a: Actor, l: Lighten) {
  const index = a.items.findIndex((i) => i.id === l.itemId)
  const target = index < 0 ? 'Choose an item' : `${index + 1}. ${a.items[index].name || 'Unnamed item'}`
  const min = minimumCL(l.size, l.mode)
  return `${target} · ${l.size} · CL ${l.cl} · ${l.mode === 'Half' ? 'Half weight' : l.mode}${l.cl < min ? ` · Not applied: requires CL ${min}` : ''}`
}
