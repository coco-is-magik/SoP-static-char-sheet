import { oathLedger } from './oathLedger.ts'
import { crimsonThrone, inactivePath } from './adventurePath.ts'
import { derived } from './derived.ts'
import { definition, packageAllows, selectPackages } from './packages.ts'
import { startingClasses, tradeTradition } from './trade.ts'
import { bonusSlots, validSlot } from './slots.ts'
import { hedge, hedgeClass } from './hedge.ts'
import { traitAllowance, traitCL, selectedTraits } from './traits.ts'
import data from './progressions.json' with { type: 'json' }
import { baseGrants } from './acquisitions.ts'
import benefits from './specializations.json' with { type: 'json' }
import { racialGifts, racialMagic, replaced } from './ancestry.ts'
export { alternates, replaced } from './ancestry.ts'
import type { Actor } from './model.ts'
import { evaluateCasting, baseName } from './castingChoices.ts'
import presets from './traditionGrants.json' with { type: 'json' }
type Kind = 'Magic' | 'Combat' | 'Skill'
const training: Record<string, string> = {
  Armorist: 'Blended',
  Mageknight: 'Blended',
  'Shifter (Spheres)': 'Blended',
  Thaumaturge: 'Odd',
  Hedgewitch: 'Odd',
  Elementalist: 'Proficient',
  Raveler: 'Expert',
}
export function martialOption(c: ClassRow) {
  return Object.hasOwn(training, c.name) ? 'Martial ' + c.name.replace(' (Spheres)', '') : ''
}
export function martialTraining(c: ClassRow) {
  return c.level > 0 && martialOption(c) && c.choices?.Archetype === martialOption(c)
    ? training[c.name]
    : ''
}
export function sharesCasting(c: ClassRow) {
  return !!martialTraining(c) && c.name !== 'Raveler'
}
export function castingClass(c: ClassRow) {
  return (
    c.level > 0 && martialTraining(c) !== 'Expert' && (!!table(c)?.cl.length || (!table(c) && c.cl > 0))
  )
}
// Eligibility is upstream of sphere activity. Only independent features can unlock a tradition.
export function eligible(a: Actor, kind: Kind) {
  const card = a.cardTraining
  if (card) return kind === 'Magic' ? card.casting : kind === 'Combat' ? card.martial : card.trade
  const first = a.classes.find((c) => c.level > 0)
  const explicit = (names: string[]) =>
    a.features.some((f) => !f.archived && !f.sphere && names.includes(f.name.trim().toLowerCase()))
  if (kind === 'Magic')
    return (
      (a.oathBoons.length > 0 && oathLedger(a).training) ||
      racialMagic(a) ||
      a.classes.some(castingClass) ||
      explicit([
        'casting',
        'spherecasting',
        'casting tradition',
        'basic magic training',
        'advanced magic training',
      ])
    )
  if (kind === 'Skill') return !!startingClasses(a).length
  return (
    (hedgeClass(a) && hedge(a).access.includes('Combat')) ||
    explicit(['martial tradition']) ||
    !!(
      first &&
      (martialTraining(first) ||
        table(first)?.combat.length ||
        [
          'Advisor',
          'Bravo',
          'Conduit',
          'Crimson Dancer',
          'Dissident',
          'Dragoon',
          'Genius',
          'Mountebank',
          'Necros',
          'Prodigy',
          'Raveler',
          'Reaper',
          'Warden',
        ].includes(first.name))
    )
  )
}
const mental = ['INT', 'WIS', 'CHA']
const classAbilities: Record<string, string[]> = {
  Armorist: ['WIS'],
  'Shifter (Spheres)': ['WIS'],
  Symbiat: ['INT'],
  Elementalist: ['CHA'],
  Eliciter: ['CHA'],
  'Fey Adept': ['CHA'],
  'Soul Weaver': ['CHA'],
  Troubadour: ['CHA'],
  Wraith: ['CHA'],
  Dragoon: ['WIS', 'CHA'],
  Mountebank: ['INT', 'CHA'],
  Necros: ['INT', 'CHA'],
}
export function castingOptions(a: Actor) {
  if (!eligible(a, 'Magic')) return []
  if (a.cardTraining?.ability) return [a.cardTraining.ability]
  const classes = a.classes.filter(castingClass)
  const options = new Set(
    classes.length
      ? classes.flatMap((c) => (Object.hasOwn(classAbilities, c.name) ? classAbilities[c.name] : mental))
      : mental,
  )
  if (castingChoices(a).active.has('Fortified Casting')) options.add('CON')
  return [...options]
}
export function unorthodoxCasting(a: Actor) {
  const chosen = selectedTraits(a).find((t) => t.name === 'Unorthodox Casting')?.c['Casting ability']
  return chosen && mental.includes(chosen) && eligible(a, 'Magic') ? chosen : ''
}
export function castingAbility(a: Actor) {
  const chosen = unorthodoxCasting(a)
  if (chosen) return chosen
  const options = castingOptions(a)
  const saved = a.details['Casting ability']
  return options.includes(saved) ? saved : options.length === 1 ? options[0] : ''
}
export function tradition(a: Actor, kind: 'Magic' | 'Combat') {
  if (!eligible(a, kind)) return undefined
  const key = kind + ':' + a.details[{ Magic: 'Casting tradition', Combat: 'Martial tradition' }[kind]]
  return Object.hasOwn(presets, key) ? presets[key as keyof typeof presets] : undefined
}

export type ClassRow = Actor['classes'][number]
type Table = {
  url: string
  die: number
  ranks: number
  skills: string
  levels: (string | number)[][]
  cl: number[]
  magic: number[]
  combat: number[]
  skill: number[]
  utility: number[]
  blended: number[]
  specs?: Record<string, [number, string]>
}
// The two licensed classes omitted by Archives of Nethys use the d20PFSRD tables.
function licensed(vampire: boolean, skills: string, features: string): Table {
  const slug = vampire ? 'vampire-hunter' : 'omdura'
  return {
    url: `https://www.d20pfsrd.com/classes/base-classes/${slug}/`,
    die: 8,
    ranks: vampire ? 6 : 4,
    skills,
    cl: [],
    magic: [],
    combat: [],
    skill: [],
    utility: [],
    blended: [],
    levels: features.split('|').map((name, i) => {
      const l = i + 1,
        good = 2 + Math.floor(l / 2),
        poor = Math.floor(l / 3)
      return [
        vampire ? l : Math.floor((l * 3) / 4),
        vampire ? poor : good,
        vampire ? good : poor,
        good,
        name,
      ]
    }),
  }
}
const tables: Record<string, Table> = {
  ...(data as unknown as Record<string, Table>),
  'Vampire Hunter': licensed(
    true,
    'Bluff, Climb, Craft, Handle Animal, Heal, Intimidate, Knowledge (arcana), Knowledge (geography), Knowledge (local), Knowledge (religion), Perception, Profession, Ride, Sense Motive, Spellcraft, Stealth, Survival, Swim',
    'Detect undead, Technique feat, Track, Vampiric focus|Relentless|Technique feat|Spellcasting, Stake|Relentless band|Technique feat|Vampire tracker|Second vampiric focus|Technique feat|Swift tracker|Vampire bane|Technique feat|Remove vampirism|Quarry|Technique feat|Third vampiric focus|Critical reflexes|Technique feat|Improved quarry|Master vampire hunter',
  ),
  Omdura: licensed(
    false,
    'Appraise, Bluff, Craft, Diplomacy, Heal, Intimidate, Knowledge (arcana), Knowledge (nobility), Knowledge (planes), Knowledge (religion), Linguistics, Perception, Profession, Sense Motive, Spellcraft',
    'Aura, Detect alignment, Invocation, Orisons, Spells|Divine touch|Divine infusion|Divine might|Divine weapon|Divine infusion|Commune 1/day|Divine weapon|Divine might 2/day, Divine infusion||Divine weapon +3, Improved invocation|Divine infusion||Divine might 3/day, Divine weapon|Commune 2/day, Divine infusion||Divine weapon +5|Divine infusion, Greater divine might|Divine might 4/day|Divine weapon +6, Greater invocation',
  ),
}
export const table = (c: ClassRow) => (Object.hasOwn(tables, c.name) ? tables[c.name] : undefined)
export const has = (a: Actor, name: string) =>
  (name === 'Advanced Magic Training' && a.oathBoons.length > 0 && oathLedger(a).training) ||
  a.features.some(
    (f) =>
      f.name
        .split(/\s+[([]/)[0]
        .trim()
        .toLowerCase() === name.toLowerCase() && featureActive(a, f),
  ) ||
  (['Toughness', 'Improved Initiative', 'Weapon Finesse', 'Admixture'].includes(name) &&
    baseGrants(a).some((g) => g.name === name))
export const specs = (c: ClassRow) =>
  [...new Set(c.specializations ?? [])].filter((n) => Object.hasOwn(table(c)?.specs ?? {}, n))
export const points = (c: ClassRow) => specs(c).reduce((v, s) => v + table(c)!.specs![s][0], 0)
const lost = [
  [],
  [1, 10, 20],
  [1, 6, 10, 14, 20],
  [1, 2, 6, 10, 14, 18, 20],
  [1, 2, 6, 8, 10, 14, 16, 18, 20],
]
export function activation(c: ClassRow, name: string) {
  const list = specs(c),
    index = list.indexOf(name)
  if (index < 0) return Infinity
  if (c.name !== 'Incanter') return 1
  let slots = 0,
    firstSingle = -1
  for (const n of list) {
    const single = table(c)!.specs![n][0] === 1
    let start = 1 + 2 * slots
    if (single && firstSingle >= 0) {
      start = firstSingle
      firstSingle = -1
    } else {
      if (single) firstSingle = start
      slots++
    }
    if (n === name) return start
  }
  return Infinity
}
export const activeSpecs = (c: ClassRow) => specs(c).filter((s) => activation(c, s) <= c.level)
const delayed = (c: ClassRow) => (c.name === 'Conscript' && c.choices?.['Additional sphere']) || ''
export function sphereBenefits(c: ClassRow, at: number) {
  const entries: Record<string, Record<string, string>> = c.name === 'Incanter'
    ? benefits.Incanter
    : benefits.Conscript
  const selected = c.name === 'Incanter' ? 'Sphere Specialization' : 'Sphere Specializations'
  const sphere = c.choices?.[selected] ?? ''
  const standard = activation(c, selected) <= at ? entries[sphere]?.[at] : undefined
  const second = delayed(c) && entries[delayed(c)]?.[at === 4 || at === 9 ? at - 1 : at === 20 ? 20 : 0]
  return [standard, second].filter((x): x is string => !!x)
}
export function grants(c: ClassRow) {
  const cost = points(c)
  const mode = martialTraining(c)
  return (table(c)?.levels ?? []).slice(0, Math.max(0, c.level)).map((r, i) => {
    const features = String(r[4])
      .split(/,\s*/)
      .filter(
        (n) =>
          n &&
          !/^[-—]$/.test(n) &&
          !(
            mode &&
            ((c.name === 'Thaumaturge' && /^bonus feat$/i.test(n)) ||
              (c.name === 'Elementalist' && /^combat feat$/i.test(n)) ||
              (c.name === 'Shifter (Spheres)' &&
                ((!i && /^quick transformation$/i.test(n)) ||
                  (i === 1 && /^bestial trait$/i.test(n)))) ||
              (c.name === 'Hedgewitch' && /^paths$/i.test(n)))
          ) &&
          !(/^bonus feat$/i.test(n) && (cost >= 5 || lost[cost]?.includes(i + 1))),
      )
    features.push(
      ...specs(c)
        .filter((n) => activation(c, n) === i + 1)
        .map((s) => [s, c.choices?.[s]].filter(Boolean).join(': ')),
    )
    if (mode === 'Expert') {
      const level = i + 1
      const retained = features.filter(
        (n) =>
          !/^(casting|limited pool|magicweaving|mightweaving|bonus talent|bonus feat|metaweaving|(?:improved |greater )?combat casting)/i.test(
            n,
          ),
      )
      features.splice(0, features.length, ...retained)
      if (level === 1 || level % 2 === 0) features.push('Bonus combat talent')
      if ([3, 5, 9, 11, 15, 17].includes(level)) features.push('Bonus feat')
      if (i % 3 === 0) features.push(`Focused Mightweaving (+${2 + i / 3})`)
    }
    if (mode && !i) {
      features.push(martialOption(c), mode === 'Blended' ? 'Blended Training' : 'Combat Training')
      if (c.name === 'Hedgewitch') features.push('One path')
    }
    if (mode && c.name === 'Shifter (Spheres)' && i === 1) features.push('Quick transformation')
    features.push(...sphereBenefits(c, i + 1))
    if (c.name === 'Conscript') {
      const selected = specs(c)
      if (selected.includes('Coordinated Combatant') && [1, 8].includes(i + 1))
        features.push('Teamwork feat')
      if (selected.includes('Squadron Commander') && [1, 10, 18].includes(i + 1))
        features.push('Squadron feat')
    }
    if (delayed(c)) {
      if (i % 4 === 0) {
        const index = features.findIndex((s) => /^bonus talent$/i.test(s))
        if (index >= 0) features.splice(index, 1)
      }
      if (i === 1) features.push('Additional sphere: ' + delayed(c))
    }
    return { level: i + 1, features }
  })
}
export function progression(c: ClassRow) {
  const t = table(c),
    i = Math.min(20, Math.floor(c.level)) - 1,
    r = t?.levels[i]
  const count = (values?: number[]) => values?.[i] ?? 0
  const mode = martialTraining(c)
  const transfer = mode === 'Blended' ? count(t?.magic) : 0
  return {
    bab: Number(r?.[0] ?? (t ? 0 : c.bab)),
    saves: ['Fortitude', 'Reflex', 'Will'].map((key, k) => {
      if (!t) return c.level > 0 ? Number(c.choices?.[key]) || 0 : 0
      if (key === 'Will' && c.name === 'Conscript' && activeSpecs(c).includes('Indomitable Will'))
        return 2 + Math.floor(c.level / 2)
      return Number(r?.[k + 1] ?? 0)
    }),
    die: t?.die || Number(c.hd.replace(/^d/i, '')) || 0,
    cl: mode === 'Expert' ? 0 : t ? count(t.cl) : c.cl,
    magic:
      count(t?.magic) - transfer + (c.name === 'Incanter' ? Math.max(0, Math.ceil(c.level / 2)) : 0),
    combat:
      (mode === 'Expert' ? c.level + 1 + Math.floor(c.level / 2) : count(t?.combat)) +
      (mode === 'Odd' ? Math.ceil(c.level / 2) : mode === 'Proficient' ? Math.floor(c.level / 2) : 0) +
      (c.name === 'Conscript' ? Math.max(0, Math.ceil(c.level / 2)) : 0) -
      (delayed(c) ? Math.ceil(c.level / 4) : 0),
    skill: count(t?.skill),
    utility: count(t?.utility),
    blended: mode === 'Expert' ? 0 : count(t?.blended) + transfer,
  }
}
export const bab = (a: Actor) => a.classes.reduce((n, c) => n + progression(c).bab, 0)
export function trained(c: ClassRow, name: string) {
  if (!c.level || !name.trim()) return false
  const list = (table(c)?.skills ?? '')
    .toLowerCase()
    .replace(/\s*\((str|dex|con|int|wis|cha)\)/g, '')
    .split(/,\s*| and /)
    .map((x) => x.replace(/^and /, '').trim())
  const key = name.trim().toLowerCase()
  if (key === 'ride' && c.name === 'Conscript' && activeSpecs(c).includes('Mount')) return true
  if (c.name === 'Hedgewitch' && martialTraining(c) && ['acrobatics', 'climb', 'swim'].includes(key))
    return true
  return (
    list.includes(key) ||
    list.includes(key.split(' (')[0]) ||
    (key.startsWith('knowledge (') && list.some((x) => x.startsWith('knowledge (all'))) ||
    Object.entries(c.choices ?? {}).some(([k, v]) => k.startsWith('Class skill ') && v === name)
  )
}
export const casting = derived(calculateCasting)
function calculateCasting(a: Actor) {
  const classes = a.classes.filter(castingClass)
  const levels = classes.reduce((n, c) => n + c.level, 0)
  const advanced = has(a, 'Advanced Magic Training'),
    basic = (racialMagic(a) || has(a, 'Basic Magic Training')) && !levels && !advanced
  const full = !!levels || advanced || has(a, 'Casting') || has(a, 'Spherecasting')
  const extra = advanced
    ? Math.floor(a.classes.reduce((n, c) => n + (classes.includes(c) ? 0 : c.level), 0) / 2)
    : 0
  const cl = classes.reduce((n, c) => n + progression(c).cl, 0) + extra
  return {
    enabled: full || basic,
    full,
    basic,
    levels,
    advanced,
    drawbackLevels: advanced ? a.classes.reduce((n, c) => n + c.level, 0) : levels,
    cl: Math.max(full || basic ? 1 : 0, cl),
    msb: basic ? 1 : advanced ? a.classes.reduce((n, c) => n + c.level, 0) : levels,
  }
}
export function specialization(a: Actor, name: string) {
  return a.classes.find((c) => c.level > 0 && activeSpecs(c).includes(name))
}
// Conscript #toc7 and #toc10. A pre-existing purchase can change what
// the specialization pays for. Never treat a placeholder for a grant as paid.
export const purchasedCombatSphere = (a: Actor, name: string) =>
  a.spheres.find((s) => s.name === name && s.origin === 'Combat' && !s.grantSource)
export const removesBerserking = (name: string) => /^(Undying|Savage Offense)(?: \[|$)/.test(name)
export const barbarianBuyoff = derived((a) => {
  if (!specialization(a, 'Barbarian Training')) return
  return a.features.find(
    (d) =>
      !d.archived &&
      d.category === 'Drawback' &&
      d.source === 'Sphere drawback' &&
      removesBerserking(d.name) &&
      a.spheres.some((s) => s.id === d.sphere && s.name === 'Berserker'),
  )
})
function classSpheres(a: Actor, c: ClassRow) {
  const selected = activeSpecs(c)
  const result = selected
    .filter((n) => n.startsWith('Sphere Specialization'))
    .map((n) => c.choices?.[n] ?? '')
  if (c.name === 'Conscript') {
    if (c.level >= 2) result.push(delayed(c))
    if (selected.includes('Barbarian Training')) {
      const boughtOff = barbarianBuyoff(a)
      if (!boughtOff || purchasedCombatSphere(a, 'Berserker')?.id !== boughtOff.sphere)
        result.push('Berserker')
    }
    if (selected.includes('Cavalier Training') && !purchasedCombatSphere(a, 'Guardian'))
      result.push('Guardian')
    if (selected.includes('Swashbuckler Training')) result.push('Fencing')
    if (selected.includes('Supply Line')) result.push('Faction')
    if (selected.includes('Monstrous Form (Ex/Su)') && c.level >= 10) result.push('Alteration')
  }
  return result.filter(Boolean)
}
function independentSpheres(a: Actor, trade = tradeTradition(a)) {
  return [
    ...new Set([
      ...(a.cardTraining?.student ? ['Alchemy'] : []),
      ...racialGifts(a)
        .filter((g) => !g.talentOnly)
        .map((g) => g.sphere)
        .filter(Boolean),
      ...(hedgeClass(a) ? hedge(a).sphereGrants : []),
      ...(trade?.spheres ?? []),
      ...(tradition(a, 'Combat')?.spheres ?? []),
      ...a.classes.flatMap((c) => classSpheres(a, c)),
    ]),
  ]
}
// Drawback feat prerequisites read sphere grants. Evaluate them against a
// separate view without this pending boon, never against their own result.
const checkingBound = Symbol('checkingBound')
export const boundCreatureGrant = derived((a) => {
  if (checkingBound in a) return
  const selected =
    a.features.some(
      (f) => !f.archived && f.category === 'Boon' && baseName(f.name) === 'Bound Creature',
    ) || tradition(a, 'Magic')?.boon.some((name) => name === 'Bound Creature')
  if (!selected) return
  const view = { ...a, [checkingBound]: true }
  if (!castingChoices(view).active.has('Bound Creature')) return
  const known =
    independentSpheres(view).includes('Conjuration') ||
    a.spheres.some((s) => s.name === 'Conjuration' && sphereActive(view, s))
  return known ? 'Extra Companion' : 'Conjuration'
})
export function grantedSpheres(a: Actor, trade = tradeTradition(a)) {
  const grants = independentSpheres(a, trade)
  if (boundCreatureGrant(a) === 'Conjuration') grants.push('Conjuration')
  return grants
}
export function sphereActive(a: Actor, s: Actor['spheres'][number]) {
  if (!s.grantSource) return true
  if (s.grantTradition === 'Trade tradition') return grantedSpheres(a).includes(s.name)
  if (s.grantTradition && a.details[s.grantTradition] === s.grantSource)
    return eligible(a, s.grantTradition === 'Casting tradition' ? 'Magic' : 'Combat')
  return grantedSpheres(a).includes(s.name)
}
export function featureActive(a: Actor, f: Actor['features'][number]) {
  if (a.cardTraining?.inactiveFeatures?.includes(f.id)) return false
  if (f.archived || inactivePath(a, f) || !validSlot(a, f)) return false
  if (f.category === 'Drawback' && removesBerserking(f.name) && barbarianBuyoff(a)?.id === f.id)
    return false
  if (f.choices?.Exchange === 'yes' && !a.optionalRules?.traitExchange) return false
  const s = f.sphere && a.spheres.find((s) => s.id === f.sphere)
  if (!s) return true
  if (!sphereActive(a, s)) return false
  if (!f.category.endsWith(' talent') || !f.name.includes('(') || !definition(s.name)) return true
  const trade = tradeTradition(a)
  const base = trade?.bases.find((n) => n.split(' (')[0] === s.name) ?? s.name
  const state = selectPackages(a, s.name, base, trade?.grants ?? [])
  return packageAllows(s.name, f.name, state.selected, state.spirit)
}
export function guideFeat(a: Actor, name: string) {
  return a.features.some(
    (f) =>
      f.category === 'Feat' &&
      f.name === name &&
      f.choices?.AdventurePath === crimsonThrone &&
      featureActive(a, f),
  )
}
export const sphereLevel = (a: Actor, name: string) =>
  Number(a.spheres.find((s) => s.name === name)?.cl) ||
  traitCL(
    a,
    name,
    casting(a).cl +
      Number(
        !!name &&
          specialization(a, 'Sphere Specialization')?.choices?.['Sphere Specialization'] === name,
      ),
  )
export function startingMagic(a: Actor) {
  if (a.cardTraining) return a.cardTraining.initial
  if (a.oathBoons.length && oathLedger(a).training) return 2
  const cast = casting(a)
  // The racial training pick is already spent on its prescribed sphere.
  if (racialMagic(a) && !cast.levels) return 0
  return cast.advanced && !cast.levels
    ? 1
    : cast.full
      ? 2
      : cast.basic
        ? 1
        : eligible(a, 'Magic')
          ? 2
          : 0
}
// Equipment includes its first talent. The sheet charges each purchased
// pick through its feature, so the sphere row itself has no additional cost.
// https://spheresofpower.wikidot.com/equipment-sphere
export const hasSeparateSphereCost = (name: string) => name !== 'Equipment'

export function martialChoices(a: Actor) {
  const name = a.details['Martial tradition']
  if (!name || !eligible(a, 'Combat')) return 0
  const preset = tradition(a, 'Combat')
  if (!preset && name !== 'Custom') return 0
  const fixed = baseGrants(a).filter((g) => g.source === `${name} · Equipment`).length
  const saved = a.spheres
    .filter((s) => s.grantTradition === 'Martial tradition' && s.grantSource === name)
    .map((s) => s.name)
  const spheres = new Set([...(preset?.spheres ?? []), ...saved].filter(hasSeparateSphereCost))
  return Math.max(0, 4 - fixed - spheres.size)
}
export function baseEarned(a: Actor, b: Actor['budgets'][number]) {
  const card = a.cardTraining
  if (card) {
    if (b.name === 'Feats') return card.Feats
    if (b.name === 'Magic talents') return card.Magic
    if (b.name === 'Combat talents') return card.Combat + martialChoices(a)
    if (b.name === 'Skill talents') return card.Skill
  }
  const rows = a.classes.map(progression),
    l = a.classes.reduce((n, c) => n + c.level, 0)
  switch (b.name) {
    case 'Traits':
      return traitAllowance(a)
    case 'Feats':
      return (
        Math.ceil(l / 2) +
        Number(a.ancestry?.name === 'Human' && !replaced(a, 'Bonus Feat')) +
        bonusSlots(a).length
      )
    case 'Magic talents':
      return (
        rows.reduce((n, r) => n + r.magic, startingMagic(a)) +
        a.features.filter((f) => /^Extra Magic Talent$/i.test(f.name) && featureActive(a, f)).length
      )
    case 'Combat talents':
      return (
        hedge(a).count('Combat Talent') +
        hedge(a).grants.filter((g) => g.name === 'Extra Combat Talent').length +
        rows.reduce((n, r) => n + r.combat, martialChoices(a)) +
        a.features.filter((f) => /^Extra Combat Talent$/i.test(f.name) && featureActive(a, f)).length
      )
    case 'Skill talents':
      return (
        a.features.filter((f) => /^Extra Skill Talent$/i.test(f.name) && featureActive(a, f)).length +
        hedge(a).count('Skill Talent') +
        rows.reduce((n, r) => n + r.skill + r.utility, 0)
      )
    default:
      return b.earned
  }
}
export function castingChoices(a: Actor) {
  const conflicts = a.features
    .filter(
      (f) =>
        f.sphere &&
        f.category === 'Drawback' &&
        /^(Crystalline|Manifest Totem)\b/.test(f.name) &&
        featureActive(a, f),
    )
    .map((f) => baseName(f.name))
  return evaluateCasting(a, tradition(a, 'Magic'), conflicts)
}
export function drawbackBalance(a: Actor) {
  return castingChoices(a).boon
}
export function drawbackPoints(a: Actor) {
  const n = castingChoices(a).spell
  const l = casting(a).drawbackLevels
  return !l
    ? 0
    : [0, 1 + Math.floor(l / 6), 1 + Math.floor(l / 3), Math.ceil(l / 2), 1 + Math.floor(l / 1.5), l][
        Math.max(0, Math.min(5, n))
      ]
}
