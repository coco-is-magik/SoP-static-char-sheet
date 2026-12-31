import { racialGift } from './ancestry.ts'
import { purchasedCombatSphere, specialization } from './progression.ts'
import type { Actor } from './model.ts'
import type { TradeChoice, TradeGrant } from './trade.ts'

// Each entry follows the Packages and expansion talent sections of that
// sphere's wiki page (URLs in spheresData.json). Empty lists grant no ranks.
type Definition = {
  packages: Record<string, string[]>
  expansion: string
  count?: number
  tags?: Record<string, string>
  shared?: string
}
const specialties = (skill: string, list: string) => list.split(', ').map((n) => skill + ' (' + n + ')')
const packages = (...names: string[]) => Object.fromEntries(names.map((n) => [n, []]))
const definitions: Record<string, Definition> = {
  Faction: {
    packages: { Retainer: ['Knowledge (local)'], Supply: ['Appraise'] },
    expansion: 'Extra Faction Package',
  },
  Artifice: {
    packages: {
      Artwork: [
        ...specialties('Artistry', 'choreography, literature, musical composition, playwriting'),
        ...specialties(
          'Craft',
          'books, calligraphy, carpentry, cloth, clothing, glass, jewelry, musical instruments, paintings, pottery, sculptures, stonemasonry, tattoos, taxidermy',
        ),
      ],
      Fabrication: specialties(
        'Craft',
        'baskets, blacksmithing, carpentry, clockwork, cloth, clothing, glass, leather, locks, mechanical, shoes, stonemasonry',
      ),
      Gear: specialties(
        'Craft',
        'alchemy, armor, blacksmithing, bows, clothing, firearms, leather, shoes, traps, weapons',
      ),
    },
    expansion: 'Expanded Artifice',
  },
  Herbalism: {
    packages: { Herbal: ['Profession (herbalist)'], Remedy: ['Heal'] },
    expansion: 'Expanded Herbalist',
    tags: { tincture: 'Herbal', tonic: 'Herbal' },
  },
  Navigation: {
    packages: {
      Aerial: ['Fly', 'Profession (pilot)'],
      Nautical: ['Profession (sailor)', 'Swim'],
      Urban: ['Acrobatics', 'Climb'],
      Wilderness: ['Climb', 'Profession (guide)', 'Profession (driver)', 'Survival'],
    },
    expansion: 'Expanded Wayfarer',
  },
  Performance: {
    packages: {
      Act: specialties('Perform', 'act, comedy'),
      Dance: ['Perform (dance)'],
      Instrumental: specialties('Perform', 'keyboard, percussion, string, wind'),
      Lyric: specialties('Perform', 'comedy, oratory, sing'),
    },
    expansion: 'Expanded Repertoire',
  },
  Survivalism: {
    packages: packages('Dredge', 'Harvest'),
    shared: 'Survival',
    expansion: 'Expanded Survivalism',
    tags: { ground: 'Dredge' },
  },
  Nature: {
    packages: packages('Air', 'Earth', 'Fire', 'Metal', 'Plant', 'Water'),
    expansion: 'Expanded Geomancing',
  },
  Alchemy: {
    packages: packages('Formulae', 'Poison'),
    shared: 'Craft (alchemy)',
    expansion: 'Master Chemist',
    tags: { toxin: 'Poison' },
  },
  Athletics: {
    packages: {
      Climb: ['Climb'],
      Fly: ['Fly'],
      Leap: ['Acrobatics'],
      Run: ['Acrobatics'],
      Swim: ['Swim'],
    },
    expansion: 'Expanded Training',
    count: 2,
  },
  Beastmastery: {
    packages: { Ride: ['Ride'], 'Handle Animal': ['Handle Animal'] },
    expansion: 'Extra Beastmastery Package',
  },
  Guardian: { packages: packages('Challenge', 'Patrol'), expansion: 'Expanded Guardian' },
  Leadership: {
    packages: packages('Cohort', 'Follower'),
    shared: 'Diplomacy',
    expansion: 'Expanded Leadership',
  },
  Tinker: {
    packages: packages('Augmentation', 'Computation', 'Modification', 'Transmission', 'Transportation'),
    shared: 'Craft (mechanical)',
    expansion: 'Expanded Tinkering',
    count: 2,
  },
  Pilot: {
    packages: {
      Naval: ['Profession (sailor)', 'Piloting'],
      Stellar: ['Fly', 'Piloting'],
      Terrestrial: ['Ride', 'Piloting'],
    },
    expansion: 'Expanded Piloting',
  },
}
export function definition(sphere: string) {
  if (Object.hasOwn(definitions, sphere)) return definitions[sphere]
}

const lower = (n: string) => n.trim().toLowerCase()
export function packageName(sphere: string, raw: string) {
  const name = lower(raw).replace(/^followers$/, 'follower')
  return Object.keys(definition(sphere)?.packages ?? {}).find((n) => lower(n) === name)
}

function presetPackage(sphere: string, base: string) {
  if (base === 'Herbalism (Rancher)') return 'Herbal'
  if (base === 'Survivalism (Hunter, Meat)') return 'Harvest'
  return packageName(sphere, base.match(/^[^(]+\(([^,)]+)/)?.[1] ?? '')
}

export function packageExpansions(a: Actor, sphere: string, grants: TradeGrant[]) {
  const expansion = definition(sphere)?.expansion
  const expands = (name: string) => name.split(/ \[| \(/)[0] === expansion
  const extras = a.features.filter(
    (f) =>
      !f.archived &&
      f.category.endsWith(' talent') &&
      expands(f.name) &&
      a.spheres.some((s) => s.id === f.sphere && s.name === sphere),
  )
  const granted = grants.filter((g) => g.skillSphere === sphere && expands(g.name))
  return { extras, granted }
}

export function selectPackages(a: Actor, sphere: string, base: string, grants: TradeGrant[]) {
  const def = definition(sphere)
  const selected: string[] = []
  const choices: TradeChoice[] = []
  const spirit: string[] = []
  if (!def) return { selected, choices, spirit, full: false }
  const names = Object.keys(def.packages)
  const challenge = sphere === 'Guardian' && specialization(a, 'Cavalier Training')
  const fixed = challenge ? 'Challenge' : (racialGift(a, sphere)?.pack ?? presetPackage(sphere, base))
  const { extras, granted } = packageExpansions(a, sphere, grants)
  const patrol =
    challenge &&
    (presetPackage(sphere, base) === 'Patrol' ||
      (purchasedCombatSphere(a, sphere) &&
        packageName(sphere, a.details['Guardian package'] ?? '') === 'Patrol'))
  const count = 1 + (def.count ?? 1) * (extras.length + granted.length) + Number(!!patrol)
  for (let i = 0; i < Math.min(count, names.length); i++) {
    if (i > 0 && i === names.length - 1) break
    const key = sphere + ' package' + (i ? ' ' + (i + 1) : '')
    const options = names.filter((n) => !selected.includes(n))
    const legacy =
      i > 0 && (i - 1) % (def.count ?? 1) === 0
        ? extras[Math.floor((i - 1) / (def.count ?? 1))]?.choices?.Package
        : undefined
    const saved = packageName(sphere, a.details[key] ?? legacy ?? '')
    const forced = i === 0 ? fixed : undefined
    const value = forced ?? (saved && options.includes(saved) ? saved : '')
    if (!forced) choices.push({ key, label: key, options, selected: value })
    if (value) selected.push(value)
  }
  // With all packages unlocked, the order of any unfinished choices is immaterial.
  if (count >= names.length) for (const n of names) if (!selected.includes(n)) selected.push(n)
  if (sphere === 'Nature') {
    // Master Of Elements counts only for gaining and using (spirit) talents.
    const masters = a.features.filter(
      (f) =>
        !f.archived &&
        f.category === 'Magic talent' &&
        f.name.split(' (')[0] === 'Master Of Elements' &&
        a.spheres.some((s) => s.id === f.sphere && s.name === sphere),
    ).length
    const remaining = names.filter((n) => !selected.includes(n))
    // With one remaining package per copy the talent retrains into Expanded Geomancing.
    if (remaining.length <= masters) selected.push(...remaining)
    else if (remaining.length <= 3 * masters) spirit.push(...remaining)
    else if (masters)
      for (let i = 1; i <= 3; i++) {
        const key = 'Nature spirit package ' + i
        const options = remaining.filter((n) => !spirit.includes(n))
        const value = options.find((n) => lower(n) === lower(a.details[key] ?? '')) ?? ''
        choices.push({ key, label: key, options, selected: value })
        if (value) spirit.push(value)
      }
  }
  return { selected, choices, spirit, full: selected.length === names.length }
}

export const spiritTalent = (name: string) => /\([^)]*\bspirit\b/.test(name)
export function packageAllows(sphere: string, name: string, owned: string[], spirit: string[] = []) {
  const def = definition(sphere)
  if (!def || !name.includes('(')) return true
  if (sphere === 'Nature' && spiritTalent(name)) owned = [...owned, ...spirit]
  // Four exceptional Faction talents explicitly require both, overriding the usual either-tag rule.
  if (
    sphere === 'Faction' &&
    /^(Inspector|Magical Mercenary|Skilled Mercenary|Survivalist) Retainer\b/.test(name)
  )
    return owned.includes('Retainer') && owned.includes('Supply')
  for (const [, group] of name.matchAll(/\(([^()]+)\)/g)) {
    const tags = lower(group)
      .split(/\s*,\s*| or | and |\//)
      .map((t) => packageName(sphere, t) ?? def.tags?.[t])
      .filter((t): t is string => !!t)
    if (!tags.length) continue
    if (group.includes(' and ') || (sphere === 'Nature' && !group.includes(' or '))) {
      if (!tags.every((n) => owned.includes(n))) return false
    } else if (!tags.some((n) => owned.includes(n))) return false
  }
  return true
}

export function packageSkills(a: Actor, sphere: string, pack: string, base: string) {
  if (sphere === 'Faction' && pack === 'Retainer') {
    if (base.includes('Knowledge (religion)')) return ['Knowledge (religion)']
    const options = ['Knowledge (local)']
    for (const { name } of a.skills)
      if (
        /^(Knowledge|Profession) \([^)]+\)$/i.test(name) &&
        !options.some((n) => lower(n) === lower(name))
      )
        options.push(name)
    return options
  }
  if (pack === 'Herbal') {
    if (base === 'Herbalism (Rancher)') return ['Handle Animal']
    if (base.includes('Profession (cook)')) return ['Profession (cook)']
  }
  return definition(sphere)?.packages[pack] ?? []
}
