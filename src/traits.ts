import { innateCurse } from './innateCurse.ts'
import { derived } from './derived.ts'
import { skillRule, traitFields, adoptedTrait } from './traitChoices.ts'
import { adventurePath, backgroundEffect, guide } from './adventurePath.ts'
import records from './traitCatalog.json' with { type: 'json' }
import {
  activeAlternates,
  ancestryState,
  alternates,
  norm,
  dwarven,
  detailedAncestry,
  ancestrySkills,
  racialFields,
  racialGifts,
  racialKey,
} from './ancestry.ts'
import { description as dwarfDescription, racialRule as dwarfRule } from './dwarven.ts'
import { ratfolk, ratRule } from './ratfolk.ts'
import { koboldRule, scaleEnergy } from './kobold.ts'
function racialRule(race: string, name: string) {
  if (race === 'Kobold') return koboldRule(name)
  return ratfolk(race)
    ? ratRule(race, name)
    : { ...dwarfRule(race, name), description: dwarfDescription(race, name) }
}
export { activeAlternates, norm } from './ancestry.ts'
import { type Actor, spent, abilityMod, abilityScore, level } from './model.ts'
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
    if (
      r.race &&
      r.race !== 'Bloodline' &&
      r.race !== a.ancestry?.name &&
      r.race !== a.details.Race &&
      !(r.race === 'Ratfolk' && ratfolk(a.ancestry?.name))
    )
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
  if (detailedAncestry(a)) {
    const sources = [...activeAlternates(a)]
    if (a.ancestry?.name === 'Kobold' && !ancestryState(a).used.has('crafty')) sources.push('Crafty')
    if (ratfolk(a.ancestry?.name))
      for (const row of ancestryState(a).rows)
        if (!row.replacedBy && ['Tinker', 'Jolly Explorers'].includes(row.name)) sources.push(row.name)
    for (const source of sources) {
      for (const name of ancestrySkills(a, source)) {
        const row = a.skills.find((s) => s.name.toLowerCase() === name.toLowerCase())
        out.push({ source, target: 'Skill: ' + (row?.name ?? name), type: 'Racial', value: 2 })
      }
    }
  }
  if (a.ancestry?.name === 'Human' && activeAlternates(a).includes('Heart of the Sea')) {
    for (const target of ['Skill: Swim', 'Skill: Profession (sailor)'])
      out.push({ source: 'Heart of the Sea', target, type: 'Racial', value: 2 })
  }
  return out
}
export { feySkills } from './ancestry.ts'
export function fey(a: Actor) {
  const active = activeAlternates(a)
  return (
    active.includes('Fey Thoughts') ||
    (a.ancestry?.name === 'Human' && active.some((n) => ['Fey Magic', 'Low-Light Vision'].includes(n)))
  )
}
export function traitSkill(a: Actor, name: string) {
  const k = name.toLowerCase()
  if (a.ancestry?.name === 'Kobold') {
    const { active, used } = ancestryState(a)
    if (!used.has('crafty')) return ['craft (traps)', 'stealth'].includes(k)
    if (active.includes('Beast Bond')) return ['handle animal', 'ride'].includes(k)
    if (active.includes('Jester')) return k === 'diplomacy' || /^perform(?:$|\s*\()/.test(k)
    if (active.includes('Wild Forest Kobold')) return ['stealth', 'survival'].includes(k)
    if (active.includes('Wyrmcrowned'))
      return !!k && racialFields(a, 'Wyrmcrowned')[0].selected.toLowerCase() === k
  }
  if (dwarven(a)) {
    const active = activeAlternates(a)
    if (active.includes('Iron Citizen') && k === 'diplomacy') return true
    if (active.includes('Wanderer') && ['climb', 'swim'].includes(k)) return true
  }
  if (
    fey(a) &&
    [a.details['Fey skill 1'], a.details['Fey skill 2']].some(
      (n) => n?.toLowerCase() === k || (n === 'Perform' && k.startsWith('perform (')),
    )
  )
    return true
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
export function senses(a: Actor) {
  const current = [
    racialSenses(a),
    ...(innateCurse(a)?.senses ?? []),
    a.ancestry?.name === 'Dwarf' && activeAlternates(a).includes('Treasure Sense')
      ? 'Scent (precious metals)'
      : '',
  ]
    .filter(Boolean)
    .join(' · ')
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
  if (a.ancestry?.name === 'Kobold' && active.includes('Day Raider')) return 'Low-light vision'
  if (ratfolk(a.ancestry?.name))
    return [
      active.includes('Surface Sprinter') ? 'Low-light vision' : raw,
      active.includes('Scent') ? 'Scent' : '',
    ]
      .filter(Boolean)
      .join(' · ')
  if (a.ancestry?.name === 'Duergar' && active.includes('Daysighted')) return 'Darkvision 60 ft'
  if (a.ancestry?.name === 'Dwarf' && active.includes('Minesight')) return 'Darkvision 90 ft'
  if (a.ancestry?.name === 'Dwarf' && active.includes('Dusksight')) return 'Low-light vision'
  if (active.includes('Drow-Blooded')) return 'Darkvision 60 ft · Light blindness'
  if (active.includes('Blended View')) return 'Low-light vision · Darkvision 60 ft'
  if (a.ancestry?.name === 'Human' && fey(a)) return 'Low-light vision'
  if (active.includes('Low-Light Vision')) return 'Low-light vision'
  if (active.includes('Darkvision')) return 'Darkvision 60 ft'
  if (!active.length) return raw
  return ancestryState(a).rows.some((r) => r.replacedBy && norm(raw).startsWith(norm(r.name))) ? '' : raw
}

// Daily counters use the same keys as the sheet's other limited-use powers.
// Park the count while a trait is replaced, so swapping never refills it.
export function racialUses(a: Actor) {
  if (!detailedAncestry(a)) return []
  const { race, active, used } = ancestryState(a)
  const hd = level(a)
  const result: { trait: string; name: string; key: string; max: number; detail: string }[] = []
  function daily(trait: string, name: string, detail = 'CL ' + hd, slot = name, max = 1) {
    result.push({ trait, name, key: 'Pool Racial ' + race + ' ' + slot, max, detail })
  }
  if (race === 'Kobold') {
    for (const n of active) {
      if (n === 'Dragonmaw') {
        const energy = scaleEnergy(racialFields(a, n)[0].selected)
        if (energy) daily(n, n, 'Bite +1d6 ' + energy)
      }
      if (n === 'Echo Whistler' || n === 'Secret Strider')
        daily(n, n, koboldRule(n).description, n, n === 'Echo Whistler' ? 3 : 2)
      if (n === 'Spellcaster Sneak') daily(n, 'Silent Spell', koboldRule(n).description)
    }
  } else if (ratfolk(race)) {
    if (active.includes('Lab Rat'))
      daily(
        'Lab Rat',
        'Lab Rat',
        '+1 CL for a potion you drink or double a remedy’s duration on yourself (maximum 4 hours).',
      )
  } else if (race === 'Duergar') {
    for (const name of ['Enlarge Person', 'Invisibility']) if (!used.has(norm(name))) daily(name, name)
    if (active.includes('Ironskinned')) daily('Ironskinned', 'Ironskin')
    if (active.includes('Twilight-Touched')) daily('Twilight-Touched', 'Dust of Twilight')
    if (active.includes('Magical Taskmaster'))
      daily(
        'Magical Taskmaster',
        'Charm Person',
        'Will DC ' + (10 + Math.floor(hd / 2) + abilityMod(a, 'WIS')),
      )
  } else {
    if (active.includes('Breath Weapon'))
      daily(
        'Breath Weapon',
        'Breath Weapon',
        Math.min(5, Math.max(1, Math.ceil(hd / 2))) +
          'd4 · Reflex DC ' +
          (10 + Math.floor(hd / 2) + Math.max(0, abilityMod(a, 'CON'))),
      )
    if (active.includes('Fey Magic') && abilityScore(a, 5) >= 11) {
      for (const label of ['Orison 1', 'Orison 2', 'Orison 3', '1st-level spell']) {
        const spell = a.details[racialKey('Fey Magic', label)]?.trim()
        if (spell)
          daily(
            'Fey Magic',
            spell,
            'CL ' + hd + ' · DC ' + (10 + Number(label === '1st-level spell') + abilityMod(a, 'CHA')),
            label,
          )
      }
    }
  }
  return result
}

function racialDescription(a: Actor, name: string) {
  const race = a.ancestry?.name ?? ''
  const summary = racialRule(race, name).description
  if (!summary) return ''
  if (race === 'Kobold' && name === 'Dragon-Scaled') {
    const energy = scaleEnergy(racialFields(a, name)[0].selected)
    if (energy) return energy + ' resistance 5.'
  }
  if (name === 'Magic Resistant') return summary + ' Current SR ' + (5 + level(a)) + '.'
  if (name === 'Poison Minion')
    return summary + ' Fortitude DC ' + (10 + Math.floor(level(a) / 2) + abilityMod(a, 'CON')) + '.'
  if (name === 'Fey Magic' && abilityScore(a, 5) < 11) return summary + ' Inactive until CHA 11.'
  if (name === 'Greed' && activeAlternates(a).includes('Saltbeard'))
    return '+2 Appraise for treasure found in or under water.'
  return summary
}

// These bonuses depend on the attack or environment, so keep the conditions
// beside the defenses instead of adding them to the unconditional totals.
export const racialDefenses = derived((a: Actor) => {
  if (!detailedAncestry(a)) return []
  const { active, rows } = ancestryState(a)
  const names = [...rows.filter((r) => !r.replacedBy).map((r) => r.name), ...active]
  return names
    .filter((n) =>
      [
        'Defensive Training',
        'Dragon-Scaled',
        'Shoulder to Shoulder',
        'Brave',
        'Cornered Fury',
        'Cleanliness',
        'Lab Rat',
        'Unnatural',
        'Hardy',
        'Stability',
        'Duergar Immunities',
        'Light Sensitivity',
        'Desert Delver',
        'Magic Resistant',
        'Healthy',
        'Minesight',
        'Stubborn',
        'Viscous Blood',
        'Mountaineer',
        'Tightfisted',
        'Assumed Aberration',
      ].includes(n),
    )
    .map((name) => ({ name, description: racialDescription(a, name) }))
})
export function racialMap(a: Actor) {
  const { race, rows, used, active, inactive } = ancestryState(a)
  const index = alternates(a)
  const detailed = detailedAncestry(a)
  function entry(name: string) {
    const cost = Object.hasOwn(index, name) ? index[name] : []
    return { name, replaces: [...cost], ...racialRule(race, name) }
  }
  const options = Object.keys(index)
    .filter(
      (name) =>
        index[name].length &&
        index[name].every((k) => !used.has(norm(k))) &&
        !(race === 'Dwarf' && name === 'Voice in the Darkness' && abilityScore(a, 5) < 13),
    )
    .map(entry)
  const selections = active.map((name) => {
    return {
      ...entry(name),
      description: racialDescription(a, name),
      fields: detailed ? racialFields(a, name) : [],
    }
  })
  return {
    active: [...active],
    inactive: [...inactive],
    options,
    selections,
    rows: rows.map((row) => ({ ...row, description: racialDescription(a, row.name) })),
    gifts: racialGifts(a).map((g) => ({ ...g })),
    uses: racialUses(a).map((p) => ({ ...p, current: a.nums[p.key] ?? p.max })),
    url: racialRule(race, '').url,
  }
}
