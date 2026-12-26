import type { Actor } from './model.ts'
import { companionTitles, companionTitle } from './featCatalog.ts'
import { archetypes, count, limits } from './roster.ts'
import { short, type Feature } from './companionForms.ts'
import { featureActive, sphereLevel } from './progression.ts'

// The caster supplies the CL and sphere prerequisites even when the
// companion spends its own slot. Form requirements belong to the recipient.
export function companionPicks(a: Actor, c: Actor, forms: Feature[], hd: number) {
  if (c.details.Source !== 'Conjuration' || c.details.Parked || !limits(a).conj) return []
  const has = (n: string) => forms.some((f) => short(f) === n)
  const arch = archetypes(c)
  const battle =
    has('Battle Creature') ||
    arch.includes('Warrior') ||
    (arch.includes('Martial Companion') && c.details.Battle === 'yes')
  const cl = sphereLevel(a, 'Conjuration')
  return companionTitles.filter((title) => {
    switch (title.split(' (')[0]) {
      case 'Armory':
        return battle
      case 'Companion Concentration':
        return true
      case 'Greater Earth Creature':
        return cl >= 5 && has('Earth Creature')
      case 'Hungry':
        return cl >= 10 && has('Ravenous Creature')
      case 'Manifestation':
        return has('Shadow Creature')
      case 'Spell Channel':
        return count(a, 'Conjuration', 'Spell Conduit') > 0
      case 'Technical Companion':
        return [a, c].some((t) =>
          t.features.some((f) => short(f) === 'Technique Crafting' && featureActive(t, f)),
        )
      case 'Variable Armaments':
        return hd >= 6 && (battle || has('Shield Bearer'))
      case 'Variable Size':
        return has('Altered Size')
      case 'Venomous Blood':
      case 'Venomous Focus':
      case 'Venomous Spit':
        return forms.some((f) => short(f) === 'Monstrous Attacks' && f.choices?.Option === 'Poison')
      case 'Watchful Companion':
        return has('Lingering Companion') && !!count(a, 'Conjuration', 'Greater Summoning')
      case 'Web Exemplar':
        return has('Web Spinner')
      default:
        return false
    }
  })
}
export function casterPicks(a: Actor, c: Actor, options: string[]) {
  const available = new Set(options)
  return a.features.filter((f) => {
    if (f.category !== 'Feat' || f.choices?.Companion !== c.id || !featureActive(a, f)) return false
    const title = companionTitle(f.name)
    // A copied or imported row cannot grant the same benefit twice.
    return !!title && available.delete(title)
  })
}
export function featReminders(names: string[], hd: number, con: number) {
  const notes: Record<string, string> = {
    'Companion Concentration': 'Swift action · pass concentration in close range with line of effect',
    'Greater Earth Creature': 'Earth glide',
    Hungry: 'Free action swallow whole · +2 competence to grapple CMB and CMD for swallow whole',
    'Spell Channel': 'Cast through Spell Conduit',
    'Technical Companion': 'Share feats and talents for known techniques · contribute up to 1 SP',
    'Variable Armaments': 'Exchange enhancement for special abilities · keep at least +1',
    'Venomous Blood':
      'Contact poison on a piercing or slashing melee critical except reach weapons · swift action to coat an attack for 1d4 self-damage, waived while bleeding or below half HP',
    'Venomous Focus': 'Poison DC +' + (1 + Math.floor(hd / 5)) + ' · one additional save to cure',
    'Venomous Spit': 'Ranged touch poison · 20 ft',
    'Watchful Companion': 'Day summon persists through rest · may renew while unconscious',
    'Web Exemplar':
      'Web ' +
      Math.max(0, con) +
      '/minute · full-round action to bind an entangled foe in reach · bound escape DC ' +
      (20 + Math.floor(hd / 2) + con),
  }
  return Object.entries(notes)
    .filter(([name]) => names.includes(name))
    .map(([, note]) => note)
}
