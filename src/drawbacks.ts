import type { Actor } from './model.ts'
import { racialGift } from './ancestry.ts'
import index from './sphereDrawbacks.json' with { type: 'json' }
import spheres from './spheresData.json' with { type: 'json' }
import { featureActive } from './progression.ts'
type Feature = Actor['features'][number]
type Rule = { url: string; count: number; feat: boolean }
const data: Record<string, Record<string, Rule>> = index
export function drawbackOptions(name: string): Record<string, Rule> {
  if (!Object.hasOwn(spheres, name)) return {}
  const kind = spheres[name as keyof typeof spheres].kind
  return {
    ...(kind === 'Magic' ? data.Universal : {}),
    ...(Object.hasOwn(data, name) ? data[name] : {}),
  }
}
export function racialConflict(a: Actor, sphere: string, name: string) {
  const gift = racialGift(a, sphere)
  const required = gift?.drawback
  return (
    required === name ||
    gift?.extraDrawback === name ||
    (required === 'Bender' &&
      [
        'Inanimate Teleport',
        'Personal Warp',
        'Short Teleport',
        'Splintering Teleport',
        'Taxing Teleport',
      ].includes(name))
  )
}
export function rewardCandidates(a: Actor, d: Feature) {
  const s = a.spheres.find((s) => s.id === d.sphere)
  if (!s || d.category !== 'Drawback' || d.source !== 'Sphere drawback' || !featureActive(a, d))
    return []
  const options = drawbackOptions(s.name)
  if (!Object.hasOwn(options, d.name) || racialConflict(a, s.name, d.name)) return []
  const rule = options[d.name]
  const kind = spheres[s.name as keyof typeof spheres].kind
  const budget = rule.feat ? 'Feats' : kind + ' talents'
  return a.features.filter(
    (f) =>
      featureActive(a, f) &&
      f.cost > 0 &&
      a.budgets.some((b) => b.id === f.budget && b.name === budget) &&
      (d.name !== 'Energy Focus' || /\bblast type\b/i.test(f.name)) &&
      (d.name !== 'Shape Focus' || /\bblast shape\b/i.test(f.name)) &&
      (!d.name.startsWith('Striker [') || /\[strike\]/i.test(f.name)) &&
      (rule.feat
        ? f.category === 'Feat' && (!f.sphere || f.sphere === s.id)
        : f.sphere === s.id && f.category === kind + ' talent'),
  )
}
export function rewardSource(a: Actor, f: Feature) {
  if (!f.drawbackId) return
  const d = a.features.find((d) => d.id === f.drawbackId)
  if (!d) return
  const linked = rewardCandidates(a, d).filter((candidate) => candidate.drawbackId === d.id)
  const i = linked.findIndex((candidate) => candidate.id === f.id)
  if (i < 0) return
  const s = a.spheres.find((s) => s.id === d.sphere)!
  if (i < drawbackOptions(s.name)[d.name].count) return d
}
