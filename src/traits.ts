import { adventurePath, backgroundEffect, guide } from './adventurePath.ts'
import records from './traitCatalog.json' with { type: 'json' }
import base from './racialBase.json' with { type: 'json' }
import replacements from './alternates.json' with { type: 'json' }
import type { Actor } from './model.ts'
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
      ? (traitData(f.name)?.list ?? f.choices?.List)
      : ''
}
export function traitOptions(a: Actor) {
  const active = a.features.filter((f) => featureActive(a, f))
  const used = new Set(active.map(traitList))
  const remaining =
    traitAllowance(a) -
    active.reduce((n, f) => n + (f.budget && f.budget === traitBudget(a)?.id ? f.cost : 0), 0)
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
    if (
      used.has(r.list) ||
      (r.list !== 'Drawback' && remaining < 1) ||
      active.some((f) => f.name === name)
    )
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
export function traitEffects(a: Actor) {
  const out: { source: string; target: string; type: 'Trait' | 'Racial'; value: number }[] = []
  for (const f of a.features) {
    if (f.category !== 'Trait' || f.choices?.Catalog !== 'yes' || !featureActive(a, f)) continue
    if (f.choices.AdventurePath) {
      const effect = backgroundEffect(a, f.name, f.choices)
      if (effect?.target && effect.value && !f.modifiers.some((m) => m.target === effect.target))
        out.push({
          source: f.name + ' · ' + f.choices.Benefit,
          target: effect.target,
          type: 'Trait',
          value: effect.value,
        })
      continue
    }
    const rule = traitData(f.name)
    if (!rule) continue
    const bonuses = { ...rule.bonus }
    if (f.name === 'Dangerously Curious') bonuses['Skill: Use Magic Device'] = 1
    if (f.name === 'Daysense') {
      bonuses['Skill: Knowledge (geography)'] = 1
      bonuses['Skill: Survival'] = 1
    }
    for (const [target, value] of Object.entries(bonuses))
      if (!f.modifiers.some((m) => m.target === target))
        out.push({ source: f.name, target, type: 'Trait', value })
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
  return a.features.some(
    (f) =>
      f.category === 'Trait' &&
      f.choices?.Catalog === 'yes' &&
      featureActive(a, f) &&
      ((f.choices.AdventurePath &&
        backgroundEffect(a, f.name, f.choices)?.classes.some((s) => s.toLowerCase() === k)) ||
        (f.name === 'Dangerously Curious' && k === 'use magic device') ||
        traitData(f.name)?.skills.some((s) => s.toLowerCase() === k) ||
        (f.name === 'Daysense' && f.choices?.Skill?.toLowerCase() === k)),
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
