import { oathLedger } from './oathLedger.ts'
import { curseSource, curseKey } from './innateCurse.ts'
import { bonusSlots } from './slots.ts'
import { drawbackFeat, featPool, type DrawbackFeat } from './drawbackFeats.ts'
import { castingFocus, focusTerms, forbidden, permanent } from './oaths.ts'
import type { Actor } from './model.ts'
import catalog from './traditions.json' with { type: 'json' }

type Choices = Record<string, string>
type Kind = 'Drawback' | 'Boon'
type Feature = Actor['features'][number]
export const repeatable = new Set([
  'Bonded Casting',
  'Consciousness Linked',
  'Coy Caster',
  'Extended Casting',
  'Somatic Casting',
  'Unreliable Replenishment',
  'Vampiric Casting',
])
const doubled = new Set(['Addictive Casting', 'Dedicated Wright', 'Diagram Magic', 'Extended Casting'])
const extraSpell = new Set([
  'Narcoleptic Casting',
  'Planebound Magic',
  'Unstable Storage',
  'Vampiric Casting',
])
const conflicts = [
  ['Age of Reason', 'Clarke Compliance'],
  ['Bonded Casting', 'Center Of Power', 'Focus Casting', 'Galvanized'],
  ['Bonded Casting', 'Spell Stand-In'],
  ['Charged Spells', 'Diagram Magic'],
  ['Charged Spells', 'Prepared Caster'],
  ['Dreamlost Casting', 'Narcoleptic Casting'],
  ['Madness Mantra', 'Emotional Casting', 'Madness Mantra, Variant'],
  ['Magical Signs', 'Witchmarked'],
  ['Extended Casting', 'Spell Tokens'],
  ['Extended Casting', 'Sequenced Magic'],
  ['Mana Pool', 'Ramp Up'],
  ['Colored Mana', 'Prepared Caster'],
  ['Substantial Magic', 'Crystalline'],
  ['Substantial Magic', 'Manifest Totem'],
  ...['Center Of Power', 'Magical Signs', 'Witchmarked'].map((n) => [n, 'Virtuoso']),
]
const requires = new Map([
  ['Bound Creature', 'Focus Casting'],
  ['Fortified Casting', 'Draining Casting'],
  ['Overconsumption', 'Vampiric Casting'],
  ['Virtuoso', 'Skilled Casting'],
])
const checks = [
  'Addictive Casting',
  'Diagram Magic',
  'Narcoleptic Casting',
  'Painful Magic',
  'Planebound Magic',
  'Skilled Casting',
  'Madness Mantra',
  'Madness Mantra, Variant',
]
export const details = new Map([
  ['Skilled Casting', 'Skill'],
  ['Area Bound', 'Area'],
  ['Focus Casting', 'Focus item'],
  ['Bonded Casting', 'Bonded creature'],
  ['Center Of Power', 'Body part'],
  ['Planebound Magic', 'Plane'],
  ['Expensive Locus', 'Locus'],
  ['Material Casting', 'Material'],
  ['Singular Pool', 'Qualifying class feature'],
  ['Benefactor', 'Benefactor'],
  ['Magical Signs', 'Sign'],
  ['Witchmarked', 'Mark'],
  ['Wild Will', 'Terrain'],
  ['Alien Source', 'Source and sphere'],
  ['Embodiment', 'Substance'],
  ['Bound Creature', 'Creature'],
  ['Confluent Casting', 'Celestial body'],
  ['Galvanized', 'Weapon'],
])
export const menus = new Map([
  ['Atmoturgy', ['Weather', 'Aridity', 'Cold', 'Heat', 'Precipitation', 'Wind']],
  ['Wild Magic', ['Version', 'Wild Magic', 'Variant Wild Magic']],
])
export const cardOptions = [
  'Cooldown',
  'Mana Pool',
  'Mana Graveyard',
  'Bleeding Hand',
  'Bleeding Hand x2',
  'Colored Mana',
  'Five colors',
  'Deckout',
  'Exposed Grip',
  'Gradual Ramp',
  'Lifebound Deck',
  'Singleton',
  'Stagnant Pool',
  'Strikable Assets',
  'Tight Hand',
]
export function conditions(name: string, c: Choices) {
  switch (name) {
    case 'Charged Spells':
      return ['Daily Power', 'Divided Power', 'Sequenced Magic']
    case 'Burdened Magic':
      return ['Growing Burden']
    case 'Material Casting':
    case 'Skilled Casting':
      return ['Counts twice (GM approval)']
    case 'Card Casting':
      return cardOptions.filter((n) => {
        switch (n) {
          case 'Mana Graveyard':
            return c.Cooldown === 'yes' && c['Mana Pool'] === 'yes' && c['Stagnant Pool'] !== 'yes'
          case 'Bleeding Hand x2':
            return c['Bleeding Hand'] === 'yes'
          case 'Five colors':
            return c['Colored Mana'] === 'yes' && c['Mana Pool'] === 'yes'
          case 'Deckout':
          case 'Exposed Grip':
          case 'Singleton':
            return c.Cooldown === 'yes'
          case 'Stagnant Pool':
            if (c['Mana Graveyard'] === 'yes' && c.Cooldown === 'yes') return false
            return c['Mana Pool'] === 'yes'
          case 'Gradual Ramp':
          case 'Colored Mana':
            return c['Mana Pool'] === 'yes'
          default:
            return true
        }
      })
    default:
      return []
  }
}
const clean = (s: string) =>
  s
    .replace(/\s*\[.*?\]$/, '')
    .replace(' / Variant Wild Magic', '')
    .trim()
const names = new Map(
  [...Object.keys(catalog.Drawback), ...Object.keys(catalog.Boon)].map((n) => [
    clean(n).toLowerCase(),
    clean(n),
  ]),
)
names.set('rigorous concentrating', 'Rigorous Concentration')
export const baseName = (s: string) => names.get(clean(s).toLowerCase()) ?? clean(s)
// Keep v1 choice keys stable in saved files, including under the two
// casting drawbacks that borrow their choice names from other rules.
export function castingChoiceLabel(feature: Feature, key: string) {
  if (feature.category !== 'Drawback' || feature.sphere) return key
  const name = baseName(feature.name)
  if (name === 'Innate Curse' && key === curseKey) return 'Curse hindrance'
  if (name === 'Oathbound Casting') {
    if (key === 'Oath') return 'Casting focus'
    if (key === 'Points') return 'Drawback credits'
    if (key === 'Suspended') return 'Spellcasting suspended'
  }
  return key
}
export const blockageOptions = Object.keys(catalog.Drawback).filter((key) => {
  const name = baseName(key)
  return !doubled.has(name) && name !== 'Oathbound Casting'
})
function conflict(name: string, active: Set<string>) {
  for (const group of conflicts)
    if (group.includes(name)) {
      const other = group.find((n) => n !== name && active.has(n))
      if (other) return 'Incompatible with ' + other
    }
  return ''
}
type Entry = { name: string; kind: Kind; choices: Choices; feature?: Feature; times: number }
function fixed(kind: Kind, parts: string[]): Entry[] {
  // The catalog splits even commas inside parenthesized choices.
  const result: Entry[] = []
  for (const text of parts.join(', ').split(/[,;]\s*(?![^()]*\))/)) {
    if (text.includes(' or ') && !text.includes('(')) continue
    const label = text.split(/\s*\(/)[0].replace(/ x2$/i, '').trim()
    const name = names.get(label.toLowerCase())
    if (!name) continue
    const choices: Choices = {}
    if (name === 'Drawback Feat') choices.Feat = text.match(/\((.*)\)/)?.[1] ?? ''
    if (name === 'Card Casting')
      for (const key of cardOptions) if (text.includes(key)) choices[key] = 'yes'
    result.push({
      kind,
      name,
      choices,
      times: / x2\b/i.test(text.split('(')[0]) || /any 2 Deck feats/.test(text) ? 2 : 1,
    })
  }
  return result
}
export function evaluateCasting(
  a: Actor,
  preset?: { drawback: string[]; boon: string[] },
  sphereConflicts: string[] = [],
) {
  const active = new Set(sphereConflicts)
  const counts = new Map<string, number>()
  const results = new Map<string, { reason: string; boon: number; spell: number; times: number }>()
  // Casting Blockage imposes the drawback without awarding credit.
  const c = permanent(a)
  if (c?.Severance === 'Casting Blockage' && blockageOptions.includes(c.Detail)) {
    const imposed = baseName(c.Detail)
    if (imposed !== 'Innate Curse' || curseSource(a)?.name) active.add(imposed)
    counts.set(imposed, 1)
  }
  const entries: Entry[] = []
  const featGrants: (DrawbackFeat & {
    level: Feature['level']
    category: 'Feat'
    source: string
    id?: string
  })[] = []
  let pool: ReturnType<typeof featPool> | undefined
  function feats() {
    return (pool ??= featPool(a, active, counts))
  }
  function award(feat: DrawbackFeat, f?: Feature) {
    feats().grant(feat.name, f?.id)
    featGrants.push({
      ...feat,
      category: 'Feat',
      level: f?.level ?? 1,
      source: 'Drawback Feat',
      id: f?.id,
    })
  }
  if (preset) entries.push(...fixed('Drawback', preset.drawback), ...fixed('Boon', preset.boon))
  for (const f of a.features) {
    if (
      f.archived ||
      f.sphere ||
      f.source === 'Sphere drawback' ||
      (f.category !== 'Boon' && f.category !== 'Drawback')
    )
      continue
    const name = baseName(f.name),
      choices = f.choices ?? {}
    if (f.category === 'Drawback' && f.source !== 'General drawback' && !names.has(name.toLowerCase()))
      continue
    entries.push({
      kind: f.category,
      name,
      choices,
      feature: f,
      times: repeatable.has(name) && choices.Times === '2' ? 2 : 1,
    })
  }
  const oathCredits = a.oathBoons.length ? oathLedger(a).drawbackCredits : 0
  let boon = oathCredits,
    spell = oathCredits
  const immune = (a.details.Immunities ?? '')
    .toLowerCase()
    .split(/[,;\n]/)
    .map((s) => s.trim())
  function reason(kind: Kind, name: string) {
    const count = counts.get(name) ?? 0
    if (count && !['Drawback Feat', 'Wild Will'].includes(name) && (!repeatable.has(name) || count >= 2))
      return 'Already selected'
    const blocked = conflict(name, active)
    if (blocked) return blocked
    const need = requires.get(name)
    if (need && !active.has(need)) return 'Requires ' + need
    if (name === 'Catastrophic Failure' && !checks.some((n) => active.has(n)))
      return 'Requires a casting skill check or saving throw drawback'
    if (name === 'Narcoleptic Casting' && immune.includes('sleep')) return 'Immune to sleep'
    if (name === 'Painful Magic' && immune.includes('sickened')) return 'Immune to sickened'
    if (name === 'Overcharge' && immune.includes('fatigue')) return 'Immune to fatigue'
    if (kind === 'Boon' && boon < 2) return 'Requires two unspent drawbacks'
    return ''
  }
  const order = (e: Entry) => (e.kind === 'Boon' ? 2 : e.name === 'Catastrophic Failure' ? 1 : 0)
  const deferred: Feature[] = []
  for (const e of entries.sort((x, y) => order(x) - order(y))) {
    const { name, choices: c, feature: f, kind, times } = e
    // Snapshot prerequisites here even for an empty picker so Vue observes
    // changes to spheres, class levels, grants and modifiers while it is open.
    if (kind === 'Boon' && name === 'Drawback Feat') feats()
    const prior = counts.get(name) ?? 0
    let issue = reason(kind, name)
    if (repeatable.has(name) && prior + times > 2) issue = 'Maximum two selections'
    const selected = conditions(name, c).filter((key) => c[key] === 'yes')
    const extra = selected.filter(
      (key) => !conflict(key, active) && !(key === 'Five colors' && active.has('Prepared Caster')),
    )
    let value = (doubled.has(name) ? 2 : 1) * times + extra.length
    if (kind === 'Drawback' && name === 'Innate Curse' && !issue) {
      // Use the same source as the hindrance. An unconfigured preset cannot
      // borrow a saved custom choice to earn credit or qualify for mastery.
      const source = curseSource(a)
      issue = source && source.id === f?.id ? source.reason : 'Another source supplies Innate Curse'
    }
    if (kind === 'Drawback' && name === 'Oathbound Casting') {
      const oath = castingFocus(focusTerms(a, c))
      value = oath?.drawbackCredits ?? 0
      if (!value)
        issue =
          oath?.name === forbidden
            ? 'Choose a permanent severance'
            : 'Choose a casting focus or enter a code and its drawback credits'
    }
    if (name === 'Drawback Feat' && kind === 'Boon' && f && !issue) {
      const pick = c.Feat?.trim()
      if (!pick)
        issue = feats().options().length
          ? 'Choose a drawback feat'
          : 'Check your active drawbacks and feat prerequisites'
      else if (!feats().accepts(pick)) {
        issue = 'Saved feat is unavailable or already taken'
        deferred.push(f)
      }
    }
    if (name === 'Singular Pool' && !c['Qualifying class feature']?.trim())
      issue = 'Enter a qualifying class feature'
    if (name === 'Wild Will' && f) {
      const terrain = c.Terrain?.trim().toLowerCase()
      if (!terrain || active.has('Terrain:' + terrain)) issue = 'Choose a distinct terrain'
      if (!issue) active.add('Terrain:' + terrain)
    }
    const b = issue ? 0 : kind === 'Boon' ? -2 * times : value + Number(name === 'Charged Spells')
    const s = issue ? 0 : kind === 'Boon' ? b : value + Number(extraSpell.has(name) && !prior)
    if (!issue) {
      if (name === 'Drawback Feat' && kind === 'Boon') {
        if (f) award(drawbackFeat(c.Feat)!, f)
        else {
          // Named preset grants are included in the tradition's existing boon cost.
          for (const featName of [c.Feat, ...(c.Feat ?? '').split(', ')]) {
            const feat = drawbackFeat(featName || '')
            if (feat) award(feat)
            if (feat && featName === c.Feat) break
          }
        }
      }
      active.add(name)
      extra.forEach((key) => active.add(key))
      counts.set(name, prior + times)
      boon += b
      spell += s
    }
    if (f) results.set(f.id, { reason: issue, boon: b, spell: s, times })
  }
  // Imported sheets can list a dependent feat before its prerequisite.
  // A class bonus pick costs no drawback points. Resolve both sources in
  // dependency order, without letting either grant satisfy its own conditions.
  const bonus = a.classes.some(
    (c) =>
      c.name === 'Incanter' &&
      c.choices &&
      Object.keys(c.choices).some((k) => k.startsWith('Bonus feat ')),
  )
    ? bonusSlots(a).filter((s) => s.casting && s.pick)
    : []
  const allowed = (f: DrawbackFeat) =>
    /\/(drawback-feats|theurge-feats|item-creation-feats)#/.test(f.url)
  while (bonus.length || boon >= 2) {
    const next = bonus.findIndex((s) => {
      const f = drawbackFeat(s.pick)
      return f && allowed(f) && feats().accepts(f.name)
    })
    if (next >= 0) {
      const [s] = bonus.splice(next, 1)
      const f = drawbackFeat(s.pick)!
      feats().grant(f.name, s.id)
      featGrants.push({ ...f, id: s.id, category: 'Feat', level: s.level, source: s.source })
      continue
    }
    if (boon < 2) break
    const index = deferred.findIndex((f) => feats().accepts(f.choices!.Feat))
    if (index < 0) break
    const [f] = deferred.splice(index, 1)
    award(drawbackFeat(f.choices!.Feat)!, f)
    counts.set('Drawback Feat', (counts.get('Drawback Feat') ?? 0) + 1)
    active.add('Drawback Feat')
    boon -= 2
    spell -= 2
    results.set(f.id, { reason: '', boon: -2, spell: -2, times: 1 })
  }
  function featOptions(id?: string) {
    if (boon < 2 && (!id || !featGrants.some((g) => g.id === id))) return []
    return (pool ?? featPool(a, active, counts)).options(id)
  }
  return {
    featGrants,
    incanterOptions: (id?: string) => feats().options(id).filter(allowed),
    featOptions,
    boon,
    spell: Math.max(0, spell),
    results,
    active,
    reason,
    counts,
    blocked: (key: string) => conflict(key, active),
  }
}
