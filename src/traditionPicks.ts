import type { Actor } from './model.ts'
import { featureActive, sphereActive } from './progression.ts'
import { sphereData } from './actionRules.ts'

// Older sheets tag granted spheres. Current sheets share talent budgets between
// tradition and later purchases, so the player can mark tradition picks by ID.
// These labels only affect the reference, never ownership or talent costs.
export function traditionPicks(a: Actor, kind: 'Magic' | 'Combat') {
  const title = kind === 'Magic' ? 'Casting tradition' : 'Martial tradition'
  if (a.details[title] !== 'Custom') return []
  const result: { id: string; label: string; key: string; fixed: boolean }[] = []
  function offer(id: string, label: string, fixed: boolean) {
    result.push({ id, label, fixed, key: 'Tradition pick: ' + kind + ' ' + id })
  }
  for (const s of a.spheres) {
    if (!sphereActive(a, s)) continue
    const fixed = s.grantTradition === title && s.grantSource === 'Custom'
    if (
      !fixed &&
      ((sphereData[s.name]?.kind ?? s.origin) !== kind || (s.grantSource && s.grantSource !== 'Custom'))
    )
      continue
    offer(s.id, s.name + ' sphere', fixed || s.origin === 'Tradition' || s.grantSource === 'Custom')
  }
  for (const f of a.features) {
    if (f.category !== kind + ' talent' || !featureActive(a, f)) continue
    const sphere = a.spheres.find((s) => s.id === f.sphere)
    const fixed = ['Custom', title, 'Custom ' + title, 'Custom · ' + title, 'Tradition'].some(
      (s) => s.toLowerCase() === f.source.trim().toLowerCase(),
    )
    offer(f.id, [sphere?.name, f.name].filter(Boolean).join(' · '), fixed)
  }
  return result
}
