import type { Actor } from './model.ts'
import { table, type ClassRow } from './progression.ts'
import { acquired } from './slots.ts'
import facts from './talentIndex.json' with { type: 'json' }
import presets from './tradeTraditions.json' with { type: 'json' }
import vocation from './tradeSkills.json' with { type: 'json' }
import spheres from './spheresData.json' with { type: 'json' }

// https://spheresofpower.wikidot.com/trade-traditions
// https://spheresofpower.wikidot.com/vocation
export const tradeNames = Object.keys(presets).sort()
export const tradeTalents = Object.keys(vocation)
const skillSpheres = Object.keys(spheres).filter(
  (n) => spheres[n as keyof typeof spheres].kind === 'Skill',
)
const catalog = new Map(skillSpheres.map((n) => [n, spheres[n as keyof typeof spheres]]))
const short = (s: string) => s.split(/ \[| \(/)[0]
const talents = new Map(
  [...catalog].map(([s, data]) => [
    s,
    new Map(
      Object.entries(data.talents).map(([name, anchor]) => [
        short(name),
        { name, url: data.url + '#' + anchor },
      ]),
    ),
  ]),
)
const vocationFacts: Record<string, (boolean | string)[]> = facts.Vocation
const repeatable = new Set(
  Object.entries(spheres.Vocation.talents)
    .filter(([, anchor]) => vocationFacts[anchor]?.[1])
    .map(([n]) => short(n)),
)
const canTake = (name: string, taken: string[]) =>
  name === 'Dilettante' || taken.filter((x) => x === name).length < (repeatable.has(name) ? 2 : 1)

export function classRanks(c: ClassRow) {
  if (table(c)) return table(c)!.ranks
  const n = Number(c.choices?.['Skill ranks per level'])
  return c.twoPlusInt ? 2 : Number.isInteger(n) && n > 0 ? n : 0
}
const adroit = (c: ClassRow) => c.name === 'Bravo' || classRanks(c) >= 5
export function startingClasses(a: Actor) {
  const seen = new Set<string>()
  return a.classes.filter((c) => {
    const name = c.name.trim().toLowerCase()
    if (!name || c.level < 1 || seen.has(name)) return false
    seen.add(name)
    return true
  })
}
export function tradeRank(a: Actor) {
  const [first, ...others] = startingClasses(a)
  if (!first) return
  const ranks = classRanks(first)
  const initial = adroit(first)
  // The wiki separately allows a higher number of ranks and a higher trade rank.
  const upgrade =
    initial || !ranks
      ? undefined
      : others
          .filter((c) => adroit(c) || classRanks(c) > ranks)
          .sort((x, y) => (acquired(a, x.id, 1) || Infinity) - (acquired(a, y.id, 1) || Infinity))[0]
  return { first, others, ranks, initial, upgrade, count: !ranks ? 0 : initial || upgrade ? 6 : 3 }
}

export type TradeGrant = {
  name: string
  level: number | ''
  source: string
  category: string
  skillSphere: string
  url: string
}
export type TradeChoice = {
  key: string
  label: string
  options: string[]
  selected: string
}
export function tradeKey(name: string, label: string) {
  return 'Trade: ' + name + ' · ' + label
}

export function tradeTradition(a: Actor) {
  const name = a.details['Trade tradition']
  if (!name || !(name === 'Custom' || Object.hasOwn(presets, name))) return
  const rank = tradeRank(a)
  if (!rank?.count) return
  const preset = name === 'Custom' ? undefined : presets[name as keyof typeof presets]
  const grants: TradeGrant[] = []
  const choices: TradeChoice[] = []
  const trade: string[] = []
  const bases: string[] = []
  const source = name + ' · Trade tradition'
  const bonusLevel = rank.upgrade ? acquired(a, rank.upgrade.id, 1) : 1
  const key = (label: string) => tradeKey(name, label)
  function pick(label: string, options: string[], save = key(label)) {
    const value = a.details[save]
    const selected = options.includes(value) ? value : ''
    choices.push({ key: save, label, options, selected })
    return selected
  }
  function grantTalent(sphere: string, talent: string, level: number | '', from: string) {
    const entry = talents.get(sphere)?.get(talent)
    if (!entry) return
    if (sphere === 'Vocation' && Object.hasOwn(vocation, talent)) trade.push(talent)
    grants.push({ ...entry, level, source: from, category: 'Skill talent', skillSphere: sphere })
  }
  const availableTrades = () => tradeTalents.filter((t) => canTake(t, trade))
  function pair(fixed: string[] | undefined, offset: number, level: number | '') {
    for (let i = 1; i <= 2; i++) {
      const selected = fixed?.[i - 1] ?? pick('Trade talent ' + (offset + i), availableTrades())
      if (selected) grantTalent('Vocation', selected, level, source)
    }
  }
  const training = skillSpheres.filter((n) => n !== 'Vocation')
  function selectBenefit(label: string, options: string[], level: number | '') {
    const selected =
      options.length === 1 && label === 'Automatic skill' ? options[0] : pick(label, options)
    if (!selected) return
    if (selected === 'Skill feat') {
      const feat = a.details[key('Skill feat')]?.trim()
      if (feat) grants.push({ name: feat, category: 'Feat', source, level, skillSphere: '', url: '' })
      return
    }
    const [base, talent] = selected.split(': ')
    if (talent) grantTalent(base, talent, level, source)
    else {
      const sphere = short(base)
      bases.push(base)
      grants.push({
        name: base,
        category: 'Skill sphere',
        skillSphere: sphere,
        level,
        source,
        url: catalog.get(sphere)!.url,
      })
    }
  }
  pair(preset?.trade, 0, 1)
  selectBenefit('Automatic skill', preset?.base ?? [...training, 'Skill feat'], 1)
  if (rank.count === 6) {
    pair(preset?.adroit, 2, bonusLevel)
    const known = ['Vocation', ...bases.map(short)]
    const options = (
      preset?.bonus ?? [
        ...training.filter((n) => !known.includes(n)),
        ...known.flatMap((n) =>
          [...talents.get(n)!]
            .filter(([, t]) => t.name.includes('[utility]'))
            .map(([t]) => n + ': ' + t),
        ),
      ]
    ).flatMap((n) =>
      n === 'Vocation: any' ? [...talents.get('Vocation')!.keys()].map((t) => 'Vocation: ' + t) : [n],
    )
    selectBenefit(
      'Adroit bonus',
      options.filter((option) => {
        const [sphere, talent] = option.split(': ')
        if (!talent) return true
        if (!known.includes(sphere) && !a.spheres.some((s) => s.name === sphere && !s.grantSource))
          return false
        if (sphere === 'Vocation' && !canTake(talent, trade)) return false
        if (talent === 'Pleasant Serenade' && bases.includes('Performance (act)')) return false
        if (talent === 'A Gilded Tower' && bases.includes('Performance (lyric)')) return false
        return !grants.some(
          (g) => g.skillSphere === sphere && short(g.name) === talent && !trade.includes(talent),
        )
      }),
      bonusLevel,
    )
  }
  for (const c of rank.others) {
    const label = c.name + ' · Multiclass trade talent'
    const talent = pick(label, availableTrades(), tradeKey('Multiclass', c.name))
    if (talent) grantTalent('Vocation', talent, acquired(a, c.id, 1), label)
  }
  // A duplicate grant converts to a pick in its own sphere. A paid sphere
  // remains a purchase. Rows created just to link a granted talent are free.
  const owned = a.spheres.filter((s) => !s.grantSource && s.origin === 'Skill')
  const paid = a.features.filter(
    (f) => !f.archived && f.category === 'Skill talent' && f.budget && f.cost > 0,
  )
  const granted = bases.map(short)
  if (trade.length || grants.some((g) => g.skillSphere === 'Vocation')) granted.push('Vocation')
  for (const g of [...grants]) {
    const sphere = g.skillSphere
    if (!sphere) continue
    const learned = paid.filter((f) => a.spheres.some((s) => s.id === f.sphere && s.name === sphere))
    const duplicate =
      g.category === 'Skill sphere'
        ? owned.some((s) => s.name === sphere)
        : learned.some((f) => short(f.name) === short(g.name)) && !repeatable.has(short(g.name))
    if (!duplicate) continue
    grants.splice(grants.indexOf(g), 1)
    if (sphere === 'Vocation' && trade.includes(short(g.name)))
      trade.splice(trade.indexOf(short(g.name)), 1)
    const options = [...talents.get(sphere)!]
      .filter(
        ([n, t]) =>
          (!g.name.includes('[utility]') || t.name.includes('[utility]')) &&
          !learned.some((f) => short(f.name) === n) &&
          !grants.some((h) => h.skillSphere === sphere && short(h.name) === n),
      )
      .map(([n]) => n)
    const replacement = pick('Replace ' + short(g.name) + ' · ' + sphere, options)
    if (replacement) grantTalent(sphere, replacement, g.level, g.source)
  }
  return {
    name,
    rank,
    grants,
    choices,
    trade,
    bases,
    spheres: granted.filter((n) => !owned.some((s) => s.name === n)),
    swaps: preset?.swaps ?? [],
  }
}

export type Trade = NonNullable<ReturnType<typeof tradeTradition>>
export const skillKey = (name: string) => name.trim().toLowerCase()
export function tradeSkills(
  a: Actor,
  plan: Trade,
  independent: (n: string) => boolean,
  background: (n: string) => boolean,
  menus = false,
) {
  const skills = ['Craft', 'Perception', 'Perform', 'Profession']
  if (a.optionalRules?.backgroundSkills) skills.push('Artistry', 'Lore')
  const available = [...new Set(a.skills.map((s) => s.name.trim()).filter(Boolean))]
  const overlaps: string[] = []
  const choices: TradeChoice[] = []
  let dilettante = 0
  const chosenSkills = new Set<string>()
  const extra = a.features
    .filter(
      (f) =>
        !f.archived &&
        f.category === 'Skill talent' &&
        f.name.includes('(trade)') &&
        (!f.sphere || a.spheres.some((s) => s.id === f.sphere && s.name === 'Vocation')),
    )
    .map((f) => short(f.name))
    .filter((n) => Object.hasOwn(vocation, n))
  const all = [...plan.trade, ...extra]
  for (const talent of all) {
    const list: string[] = [...vocation[talent as keyof typeof vocation]]
    if (talent === 'Dilettante') {
      dilettante++
      for (let i = 1; i <= 4; i++) {
        const label = 'Dilettante ' + dilettante + ' · Skill ' + i
        const key = tradeKey(plan.name, label)
        const options = available.filter(
          (n) => !chosenSkills.has(n) && (i < 4 || list.some(background) || background(n)),
        )
        const selected = options.includes(a.details[key]) ? a.details[key] : ''
        choices.push({ key, label, options, selected })
        if (selected) {
          list.push(selected)
          chosenSkills.add(selected)
        }
      }
    }
    for (const skill of list) {
      const seen = skills.some((s) => skillKey(s) === skillKey(skill))
      if (seen || independent(skill)) overlaps.push(skill)
      if (!seen) skills.push(skill)
    }
  }
  const limit = Math.floor(all.length / 2)
  const increased: string[] = []
  const swaps: TradeChoice[] = []
  let used = 0
  // The sample lists are summaries. Apply their suggested replacements only
  // when the underlying Vocation talents actually grant the duplicate.
  const ordered = [...overlaps].sort(
    (x, y) => Number(plan.swaps.some(([n]) => n === y)) - Number(plan.swaps.some(([n]) => n === x)),
  )
  for (const [i, skill] of ordered.entries()) {
    const index = ordered.slice(0, i).filter((n) => n === skill).length
    const label = skill + (index ? ' (' + (index + 1) + ')' : '')
    const key = tradeKey(plan.name, 'Replace ' + label)
    const preferred = plan.swaps.filter(([n]) => n === skill)[index]?.[1]
    const value = a.details[key] ?? preferred
    const options =
      used < limit
        ? available.filter(
            (n) =>
              (menus || skillKey(n) === skillKey(value ?? '')) &&
              !skills.some((s) => skillKey(s) === skillKey(n)) &&
              !independent(n),
          )
        : []
    const selected = options.find((n) => skillKey(n) === skillKey(value ?? '')) ?? ''
    if (selected) {
      skills.push(selected)
      used++
    } else if (!increased.includes(skill)) increased.push(skill)
    swaps.push({ key, label, options, selected })
  }
  return { skills, increased, swaps, choices, limit, used }
}

// The base sphere grants five ranks, capped at HD. Packages/alternate starts
// supplied by a preset can change the associated skill.
const fixedSkills: Record<string, string> = {
  'Body Control': 'Escape Artist',
  Infiltration: 'Disable Device',
  'Infiltration (Ghost)': 'Stealth',
  Investigation: 'Sense Motive',
  'Communication (Animal Whisperer)': 'Handle Animal',
  'Herbalism (Rancher)': 'Handle Animal',
  'Herbalism (remedy)': 'Heal',
  'Herbalism (herbal)': 'Profession (herbalist)',
  'Herbalism (herbal, Unconventional Practices, Profession (cook))': 'Profession (cook)',
  'Faction (supply)': 'Appraise',
  'Faction (retainer, Knowledge (religion))': 'Knowledge (religion)',
  Spellhacking: 'Use Magic Device',
  Subterfuge: 'Disguise',
  Survivalism: 'Survival',
}
const alternatives: Record<string, string[]> = {
  Bluster: ['Bluff', 'Intimidate'],
  Communication: ['Diplomacy', 'Linguistics'],
  Herbalism: ['Heal', 'Profession (herbalist)'],
  Navigation: [
    'Fly',
    'Profession (pilot)',
    'Profession (sailor)',
    'Swim',
    'Acrobatics',
    'Climb',
    'Profession (guide)',
    'Profession (driver)',
    'Survival',
  ],
  'Navigation (nautical)': ['Profession (sailor)', 'Swim'],
  Occultism: ['Knowledge (arcana)', 'Knowledge (nature)', 'Knowledge (religion)', 'Knowledge (planes)'],
  'Performance (act)': ['Perform (act)', 'Perform (comedy)'],
  'Performance (lyric)': ['Perform (comedy)', 'Perform (oratory)', 'Perform (sing)'],
}
const matching: Record<string, RegExp> = {
  Study: /^(Knowledge|Lore)\b/i,
  Artifice: /^(Artistry|Craft)\b/i,
  Performance: /^Perform\b/i,
  Faction: /^(Appraise|Knowledge|Profession)\b/i,
}
export function associations(a: Actor, plan: Trade) {
  return plan.bases.map((base) => {
    const sphere = short(base)
    const fixed = base.startsWith('Investigation (Unorthodox Methods')
      ? 'Heal'
      : (fixedSkills[base] ?? fixedSkills[sphere])
    const label = sphere + ' associated skill'
    const key = tradeKey(plan.name, label)
    const options = fixed
      ? [fixed]
      : (alternatives[base] ??
        alternatives[sphere] ??
        a.skills.map((s) => s.name).filter((n) => matching[sphere]?.test(n)))
    const selected =
      options.length === 1
        ? options[0]
        : (options.find((n) => skillKey(n) === skillKey(a.details[key] ?? '')) ?? '')
    const linked = a.spheres.filter((s) => s.name === sphere).map((s) => s.id)
    const spent =
      1 +
      plan.grants.filter((g) => g.skillSphere === sphere && g.category === 'Skill talent').length +
      a.features.filter(
        (f) =>
          !f.archived &&
          !!f.sphere &&
          linked.includes(f.sphere) &&
          f.category === 'Skill talent' &&
          f.source !== 'Sphere drawback',
      ).length
    const ranks = Math.min(
      spent * 5,
      a.classes.reduce((n, c) => n + Math.max(0, c.level), 0),
    )
    return { key, label, options, selected, sphere, ranks }
  })
}
