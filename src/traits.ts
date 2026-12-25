import { derived } from './derived.ts'
import { skillRule, traitFields, adoptedTrait } from './traitChoices.ts'
import { adventurePath, backgroundEffect, guide } from './adventurePath.ts'
import records from './traitCatalog.json' with { type: 'json' }
import base from './racialBase.json' with { type: 'json' }
import replacements from './alternates.json' with { type: 'json' }
import { type Actor, spent } from './model.ts'
import { knownSpheres } from './play.ts'
import { featureActive } from './progression.ts'
type Feature = Actor['features'][number]
type Trait = {
  list: string
  race: string
  requires: string
  bonus: Record<string, number>
  skills: string[]
  url: string
  book?: string
}
const catalog: Record<string, Trait> = records
export const traitData = (n: string) => (Object.hasOwn(catalog, n) ? catalog[n] : undefined)
export const characterDrawback = 'Character drawback'
export const traitBudget = (a: Actor) => a.budgets.find((b) => b.name === 'Traits')
export function traitAllowance(a: Actor) {
  const feat = a.features.some(
    (f) => !f.archived && f.category === 'Feat' && /^Additional Traits(?:$| \[)/i.test(f.name),
  )
  const drawback = a.features.some((f) => !f.archived && f.category === characterDrawback)
  return (traitBudget(a)?.earned ?? 0) + (feat ? 2 : 0) + Number(drawback)
}
export function traitList(f: Feature) {
  return f.category === characterDrawback
    ? 'Drawback'
    : f.category === 'Trait'
      ? (traitData(f.name)?.list ?? (f.choices?.AdventurePath ? 'Campaign' : f.choices?.List))
      : ''
}
// Derive the single reserved pick from existing records. Keep its original
// cost and position intact so disabling the rule restores ordinary spending.
export const campaignTraitSlot = derived((a: Actor) => {
  if (!a.optionalRules?.extraCampaignTrait) return null
  const pick = a.features.find((f) => traitList(f) === 'Campaign' && featureActive(a, f))
  return { id: pick?.id ?? '', name: pick?.name ?? '' }
})
export function traitOptions(a: Actor, replacing?: string) {
  const active = a.features.filter((f) => f.id !== replacing && featureActive(a, f))
  const used = new Set(active.map(traitList))
  const budget = traitBudget(a)
  const full = !replacing && (!budget || traitAllowance(a) - spent(a, budget.id) < 1)
  const taken = new Set(active.map((f) => f.name))
  const known = knownSpheres(a)
  const guideTraits: [string, Trait][] = Object.entries(adventurePath(a)?.backgrounds ?? {}).map(
    ([name, t]) => [
      name,
      {
        list: 'Campaign',
        race: '',
        requires: '',
        bonus: {},
        skills: [],
        url: '',
        book: guide + ' p. ' + t.page,
      },
    ],
  )
  return [...guideTraits, ...Object.entries(catalog)].flatMap(([name, r]) => {
    if (used.has(r.list) || taken.has(name)) return []
    if (full && r.list !== 'Drawback' && !(a.optionalRules?.extraCampaignTrait && r.list === 'Campaign'))
      return []
    if (r.race && r.race !== 'Bloodline' && r.race !== a.ancestry?.name && r.race !== a.details.Race)
      return []
    const sphere = r.requires.match(/^(\w+) sphere/)
    if (sphere && !known.includes(sphere[1])) return []
    const d = r.requires.match(/^(.+) \((.+)\) drawback/)
    if (
      d &&
      !active.some(
        (f) =>
          f.category === 'Drawback' &&
          f.name.startsWith(d[1]) &&
          a.spheres.some((s) => s.name === d[2] && s.id === f.sphere),
      )
    )
      return []
    const check =
      !r.book &&
      (!!(r.requires && !d && !/^\w+ sphere\.?$/.test(r.requires)) ||
        ['Race', 'Religion', 'Campaign', 'Region'].includes(r.list))
    return [{ name, ...r, check }]
  })
}
export const selectedTraits = derived((a: Actor) =>
  a.features
    .filter((f) => f.category === 'Trait' && f.choices?.Catalog === 'yes' && featureActive(a, f))
    .map((f) => ({
      f,
      name: f.name === 'Adopted' ? (adoptedTrait(a, f.choices!) ?? f.name) : f.name,
      c: f.choices!,
    })),
)
const chosenSkills = derived((a: Actor) =>
  selectedTraits(a).flatMap(({ name, c, f }) => {
    const rule = skillRule(a, name)
    if (!rule) return []
    const selected = rule.options.find((n) => n.toLowerCase() === c.Skill?.toLowerCase())
    return [{ id: f.id, name, rule, selected }]
  }),
)
export const traitAdjustments = derived((a: Actor) =>
  chosenSkills(a).flatMap(({ name, rule, selected }) =>
    selected && rule.alternative
      ? [{ talent: name, skills: [selected], abilities: rule.alternative, active: true }]
      : [],
  ),
)
export function traitLanguage(a: Actor) {
  const t = selectedTraits(a).find((t) => t.name === 'Unintentional Linguist')
  return t && traitFields(a, t.name)[0].options.includes(t.c.Language) ? t.c.Language : ''
}
export function traitEffects(a: Actor) {
  const out: { source: string; target: string; type: 'Trait' | 'Racial'; value: number }[] = []
  for (const { name, f, c } of selectedTraits(a)) {
    if (c.AdventurePath) {
      const effect = backgroundEffect(a, f.name, c)
      if (effect?.target && effect.value && !f.modifiers.some((m) => m.target === effect.target))
        out.push({
          source: f.name + ' · ' + c.Benefit,
          target: effect.target,
          type: 'Trait',
          value: effect.value,
        })
      continue
    }
    const rule = traitData(name)
    if (!rule) continue
    const bonuses: Record<string, number> = { ...rule.bonus }
    if (name === 'Dangerously Curious') bonuses['Skill: Use Magic Device'] = 1
    const pick = chosenSkills(a).find((t) => t.id === f.id)
    if (pick) {
      const { rule: r, selected } = pick
      const targets = r.both ? r.options : selected && r.bonus ? [selected] : []
      for (const skill of targets) bonuses['Skill: ' + skill] = r.bonus ?? 1
      for (const skill of r.fixed ?? []) bonuses['Skill: ' + skill] = 1
    }
    if (name === 'Blood of Dragons' && c.Benefit === '+1 Perception') bonuses['Skill: Perception'] = 1
    if (name === 'Deathtouched' && c.Benefit === '+1 Fortitude') bonuses.Fortitude = 1
    if (name === 'Unintentional Linguist') bonuses['Skill: Linguistics'] = 1
    if (name === 'Cryptwood Survivor') bonuses.Initiative = 1
    if (name === 'Lore Seeker') bonuses['Skill: Knowledge (arcana)'] = 1
    if (name === 'Missionary') bonuses['Skill: Knowledge (religion)'] = 1
    for (const [key, value] of Object.entries(bonuses)) {
      const match =
        key.startsWith('Skill: ') &&
        a.skills.find((s) => s.name.toLowerCase() === key.slice(7).toLowerCase())
      const target = match ? 'Skill: ' + match.name : key
      if (!f.modifiers.some((m) => m.target.toLowerCase() === target.toLowerCase()))
        out.push({ source: f.name, target, type: 'Trait', value })
    }
  }
  if (a.ancestry?.name === 'Human' && activeAlternates(a).includes('Heart of the Sea')) {
    for (const target of ['Skill: Swim', 'Skill: Profession (sailor)'])
      out.push({ source: 'Heart of the Sea', target, type: 'Racial', value: 2 })
  }
  return out
}
export const feySkills = [
  'Acrobatics',
  'Bluff',
  'Climb',
  'Diplomacy',
  'Disguise',
  'Escape Artist',
  'Fly',
  'Knowledge (nature)',
  'Perception',
  'Perform',
  'Sense Motive',
  'Sleight of Hand',
  'Stealth',
  'Swim',
  'Use Magic Device',
]
export function fey(a: Actor) {
  const active = activeAlternates(a)
  return (
    active.includes('Fey Thoughts') ||
    (a.ancestry?.name === 'Human' && active.some((n) => ['Fey Magic', 'Low-Light Vision'].includes(n)))
  )
}
export function traitSkill(a: Actor, name: string) {
  const k = name.toLowerCase()
  if (fey(a) && [a.details['Fey skill 1'], a.details['Fey skill 2']].includes(name)) return true
  if (
    k.startsWith('knowledge (') &&
    a.ancestry?.name === 'Human' &&
    activeAlternates(a).includes('Comprehensive Education')
  )
    return true
  if (
    a.ancestry?.name === 'Human' &&
    activeAlternates(a).includes('Heart of the Sea') &&
    ['profession (sailor)', 'swim'].includes(k)
  )
    return true
  if (chosenSkills(a).some(({ rule, selected }) => rule.classSkill && selected?.toLowerCase() === k))
    return true
  return selectedTraits(a).some(
    ({ name: trait, c }) =>
      (c.AdventurePath && backgroundEffect(a, trait, c)?.classes.some((s) => s.toLowerCase() === k)) ||
      (trait === 'Dangerously Curious' && k === 'use magic device') ||
      (trait === 'Missionary' && k === 'knowledge (religion)') ||
      (trait === 'Lore Seeker' && k === 'knowledge (arcana)') ||
      (['Dramatic Teleportation', 'Talented'].includes(trait) && /^perform(?:$| \()/.test(k)) ||
      traitData(trait)?.skills.some((s) => s.toLowerCase() === k),
  )
}
export function traitCL(a: Actor, name: string, base: number) {
  const bonus = Math.max(
    0,
    ...a.features
      .filter((f) => f.category === 'Trait' && f.choices?.Catalog === 'yes' && featureActive(a, f))
      .map((f) =>
        f.name === 'Gift for Magic' && name === f.choices?.Sphere
          ? 2
          : f.name === 'Doom Cultist' && ['Blood', 'Death', 'Destruction'].includes(name)
            ? 1
            : 0,
      ),
  )
  const hd = a.classes.reduce((n, c) => n + c.level, 0)
  return Math.max(base, Math.min(hd, base + bonus))
}
export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
export function racialMap(a: Actor) {
  const race = a.ancestry?.name || ''
  const index: Record<string, string[]> = Object.hasOwn(replacements, race)
    ? replacements[race as keyof typeof replacements]
    : {}
  const basics = Object.hasOwn(base, race) ? base[race as keyof typeof base] : []
  const used = new Map<string, string>(),
    inactive: string[] = [],
    active: string[] = []
  for (const n of a.ancestry?.alternate ?? []) {
    const repl = Object.hasOwn(index, n) ? index[n] : []
    if (!repl.length || repl.some((k) => used.has(norm(k)))) {
      inactive.push(n)
      continue
    }
    active.push(n)
    for (const key of repl) used.set(norm(key), n)
  }
  const rows = [...basics]
  for (const name of active)
    for (const key of index[name]) if (!rows.some((k) => norm(k) === norm(key))) rows.push(key)
  return {
    active,
    inactive,
    rows: rows.map((name) => ({ name, replacedBy: used.get(norm(name)) })),
    url: 'https://www.aonprd.com/RacesDisplay.aspx?ItemName=' + encodeURIComponent(race),
  }
}
export function activeAlternates(a: Actor) {
  return a.ancestry?.alternate?.length ? racialMap(a).active : []
}
export function senses(a: Actor) {
  const current = racialSenses(a)
  if (
    !/low.light vision/i.test(current) &&
    selectedTraits(a).some((t) => t.name === 'Blood of Dragons' && t.c.Benefit === 'Low-light vision')
  )
    return [current, 'Low-light vision'].filter(Boolean).join(' · ')
  return current
}
function racialSenses(a: Actor) {
  const raw = a.ancestry?.senses ?? ''
  const active = activeAlternates(a)
  if (active.includes('Drow-Blooded')) return 'Darkvision 60 ft · Light blindness'
  if (active.includes('Blended View')) return 'Low-light vision · Darkvision 60 ft'
  if (a.ancestry?.name === 'Human' && fey(a)) return 'Low-light vision'
  if (active.includes('Low-Light Vision')) return 'Low-light vision'
  if (active.includes('Darkvision')) return 'Darkvision 60 ft'
  if (!active.length) return raw
  return racialMap(a).rows.some((r) => r.replacedBy && norm(raw).startsWith(norm(r.name))) ? '' : raw
}
