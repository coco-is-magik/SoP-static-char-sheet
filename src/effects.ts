import { energizeBodyCapacity } from './apparatus.ts'
import { oathLedger } from './oathLedger.ts'
import { innateCurse, curseSource } from './innateCurse.ts'
import { derived } from './derived.ts'
import { isWeapon } from './gear.ts'
import { defenseEffects, defenseTalents, wornDefenses, unarmoredTraining } from './defenses.ts'
import sphereData from './spheresData.json' with { type: 'json' }
import { sharedSkills } from './training.ts'
import { skillKey } from './trade.ts'
import { hedgeEffects } from './hedge.ts'
import { traitEffects, activeAlternates } from './traits.ts'
import { deniesDex, ritual, recordedOath, permanent, checkPenalty } from './oaths.ts'
import { z } from 'zod'
import type { Actor } from './model.ts'
import { bab, replaced, has, featureActive } from './progression.ts'
import { passiveBonuses } from './acquisitions.ts'

export const moves = ['Speed', 'Armored', 'Swim', 'Fly', 'Climb', 'Burrow'] as const
export const physicalTargets: readonly string[] = [...moves, 'Size', 'Body']
export const targets = [
  'STR',
  'DEX',
  'CON',
  'INT',
  'WIS',
  'CHA',
  'Carrying STR',
  'Maximum HP',
  'Temporary HP',
  'Attack',
  'Damage',
  'Extra lb',
  'Capacity',
  ...moves,
  'Size',
  'Body',
  'Armor class',
  'Touch',
  'Flat-footed',
  'Initiative',
  'CMB',
  'CMD',
  'Fortitude',
  'Reflex',
  'Will',
  'Spell points',
  'MSB',
  'MSD',
  'Concentration',
  'Spell save DC',
  'Talent save DC',
] as const
export const types = [
  'Untyped',
  'Enhancement',
  'Resistance',
  'Deflection',
  'Armor',
  'Shield',
  'Dodge',
  'Circumstance',
  'Competence',
  'Insight',
  'Inherent',
  'Luck',
  'Morale',
  'Natural armor',
  'Racial',
  'Sacred',
  'Profane',
  'Size',
  'Trait',
  'Alchemical',
] as const
export const adjustment = z
  .strictObject({
    target: z.union([z.enum(targets), z.string().regex(/^Skill: .+/)]),
    value: z.number(),
    type: z.enum(types).default('Untyped'),
  })
  .refine((m) => m.target !== 'Capacity' || m.value > 0, 'Capacity needs a positive multiplier')
  .refine((m) => m.target !== 'Size' || Number.isSafeInteger(m.value), 'Size uses whole steps')
  .refine((m) => m.target !== 'Body' || [-1, 1].includes(m.value), 'Body must be -1 or 1')
export const effectAdjustment = z.union([
  adjustment,
  z.strictObject({
    target: z.literal('Item weight'),
    itemId: z.string(),
    value: z.number().nonnegative(),
    type: z.literal('Untyped').default('Untyped'),
  }),
])
export type Adjustment = z.infer<typeof adjustment> & { itemId?: string }
export function effectText(a: Actor, m: Adjustment) {
  if (m.target !== 'Item weight') return describe(m)
  const i = a.items.findIndex((item) => item.id === m.itemId)
  const name = i < 0 ? 'Choose an item' : `${i + 1}. ${a.items[i].name || 'Unnamed item'}`
  return `Item weight · ${name} ×${m.value}`
}
export type Effect = Actor['conditions'][number]
export const running = (e: Effect) => e.active && (e.rounds === '' || e.rounds > 0)
export const duration = (e: Effect) =>
  !running(e)
    ? e.rounds === 0
      ? 'Expired'
      : 'Inactive'
    : e.concentrating
      ? 'Concentration'
      : e.rounds === ''
        ? 'Until ended'
        : `${e.rounds} rounds`
export const describe = (m: Adjustment) =>
  m.target === 'Body'
    ? m.value === 1
      ? 'Quadruped'
      : 'Biped'
    : `${m.target} ${m.target === 'Capacity' ? '×' : m.value >= 0 ? '+' : ''}${m.value}${m.type === 'Untyped' ? '' : ' ' + m.type}`
export function energized(cl: number) {
  if (!Number.isSafeInteger(cl) || cl < 1 || cl > 1000) throw new RangeError('Enter caster level 1–1000')
  return {
    name: 'Energize Body',
    concentrating: true,
    extend: cl * 10,
    source: `Enhancement · CL ${cl}`,
    modifiers: [energizeBodyCapacity(cl)],
  }
}
export function imbuedEnergizeBody(a: Actor) {
  return (
    a.oathBoons.length > 0 &&
    oathLedger(a).boons.some((b) => b.active && b.apparatus?.power === 'Energize Body')
  )
}
export function advance(a: Actor, rounds: number, id?: string) {
  if (!Number.isSafeInteger(rounds) || rounds < 1) throw new RangeError('Use positive whole rounds')
  return a.conditions.map((e) => {
    if ((id && e.id !== id) || !running(e) || e.rounds === '' || e.concentrating) return e
    const left = Math.max(0, e.rounds - rounds)
    return { ...e, rounds: left, active: left > 0 }
  })
}
export function maintain(a: Actor, id: string) {
  const effect = a.conditions.find((e) => e.id === id)
  if (!effect || !running(effect) || !effect.concentrating || !effect.extend || a.sp < 1)
    throw new Error('Requires active concentration, a duration and 1 SP')
  return {
    sp: a.sp - 1,
    conditions: a.conditions.map((e) =>
      e === effect ? { ...e, rounds: e.extend, concentrating: false } : e,
    ),
  }
}
export function equipped(a: Actor, i: Actor['items'][number]) {
  return (
    !!i.slot && i.qty > 0 && !i.stored && !a.containers.some((c) => c.id === i.container && c.stored)
  )
}
export function discomfort(a: Actor, c: Record<string, string>) {
  return (
    c.Severance === 'Perpetual Discomfort' &&
    (c.HeavyClothing === 'yes' ||
      a.items.some((i) => equipped(a, i) && (i.category === 'Armor' || i.slot === 'Armor')))
  )
}
export function fearCondition(a: Actor, c: Record<string, string>) {
  if (discomfort(a, c)) return 'Shaken'
  if (
    ['Phobia', 'Isolation Terror'].includes(c.Severance) &&
    ['Shaken', 'Scared', 'Frightened'].includes(c.Fear)
  )
    return c.Fear
  return ''
}
export function defeatism(c: Record<string, string>) {
  return c.Severance === 'Defeatism' && /^\d+$/.test(c.Stacks) && Number.isSafeInteger(Number(c.Stacks))
    ? Number(c.Stacks)
    : 0
}
// Load depends on Strength and carrying modifiers. Resolve those independently
// of Unarmored Training, which itself needs the final load category.
const beforeLoad = derived((a) => calculateContributions(a, 0))
export const contributions = derived((a) => {
  const training = unarmoredTraining(a)
  const curse = innateCurse(a)
  return training || curse?.modifiers.length ? calculateContributions(a, training, curse) : beforeLoad(a)
})
function calculateContributions(
  a: Actor,
  training: number,
  curse?: { name: string; modifiers: Adjustment[] },
) {
  const entries = a.conditions
    .filter(running)
    .flatMap((e) =>
      e.modifiers
        .filter((m) => m.target !== 'Item weight')
        .map((m) => ({ ...m, source: e.name || 'Condition' })),
    )
  const worn = wornDefenses(a)
  for (const item of a.items) {
    if (equipped(a, item)) {
      const defense = worn.items.get(item.id)
      const type =
        defense?.type ?? (item.category === 'Shield' || item.slot === 'Shield' ? 'Shield' : 'Armor')
      const value = defense?.value ?? Number(item.stats.AC)
      if (Number.isFinite(value) && value)
        entries.push({
          target: 'Armor class',
          type,
          value,
          source: defense?.source || item.name || type,
        })
      for (const m of item.modifiers) {
        // Resolve weapon enhancements against other bonuses on that attack only.
        if (isWeapon(item) && weaponEnhancement(m)) continue
        if (
          defense &&
          m.target === 'Armor class' &&
          (m.type === 'Enhancement' || m.type === defense.type) &&
          m.value > 0
        )
          continue
        if (!physicalTargets.includes(m.target) && m.target !== 'Temporary HP')
          entries.push({ ...m, source: item.name || 'Equipment' })
      }
    }
  }
  for (const f of a.features)
    if (featureActive(a, f) && !(f.category === 'Feat' && f.choices?.Companion)) {
      const focus =
        f.category === 'Feat' &&
        /^(Improved )?Armor Focus\b/i.test(f.name) &&
        worn.armored &&
        defenseTalents(a).active.has('Armor Expert')
      for (const m of f.modifiers) {
        if (focus && (m.target === 'Armor class' || m.target === 'Flat-footed')) continue
        if (!physicalTargets.includes(m.target) && m.target !== 'Temporary HP')
          entries.push({ ...m, source: f.name || 'Ability' })
      }
    }
  if (a.oathBoons.length)
    for (const b of oathLedger(a).boons) {
      if (!b.active) continue
      for (const m of b.modifiers)
        if (m.target !== 'Temporary HP')
          entries.push({ ...m, source: 'Oath boon · ' + b.name + (b.choice ? ' · ' + b.choice : '') })
    }
  entries.push(...defenseEffects(a))
  if (training) {
    for (const target of ['Armor class', 'Touch'])
      entries.push({ source: 'Unarmored Training', type: 'Armor', value: training, target })
  }
  if (a.cardTraining?.skills?.camouflaged && a.details.Camouflage !== 'off')
    entries.push({
      source: 'Camouflaged Companion',
      target: 'Skill: Stealth',
      type: 'Circumstance',
      value: 1 + Math.floor(a.cardTraining.hd / 2),
    })
  entries.push(...hedgeEffects(a), ...passiveBonuses(a), ...traitEffects(a))
  if (a.ancestry?.name === 'Kobold' && !replaced(a, 'Armor'))
    entries.push({ target: 'Armor class', type: 'Natural armor', value: 1, source: 'Kobold · Armor' })
  for (const group of sharedSkills(a)) {
    const first = group[0].selected
    const skillSphere = group.some(
      (row) => sphereData[row.sphere as keyof typeof sphereData]?.kind === 'Skill',
    )
    const total = a.classes.reduce((n, c) => n + c.level, 0)
    const name = a.skills.find((s) => skillKey(s.name) === skillKey(first))?.name ?? first
    entries.push({
      target: 'Skill: ' + name,
      value: skillSphere
        ? Math.max(1, Math.floor(total / 2))
        : Math.floor((group.some((row) => row.sphere === 'Tinker') ? total : bab(a)) / 2),
      type: 'Competence',
      source: group.map((row) => row.sphere + (row.package ? ' (' + row.package + ')' : '')).join(' + '),
    })
  }
  if (
    has(a, 'Improved Initiative') &&
    !entries.some((e) => e.source === 'Improved Initiative' && e.target === 'Initiative')
  )
    entries.push({ target: 'Initiative', type: 'Untyped', value: 4, source: 'Improved Initiative' })
  if (has(a, 'Dodge')) entries.push({ target: 'Armor class', type: 'Dodge', value: 1, source: 'Dodge' })
  // Project shared AC types before stacking, without doubling explicit projections.
  for (const m of [...entries])
    if (m.target === 'Armor class') {
      const targets =
        m.type === 'Dodge'
          ? ['Touch', 'CMD']
          : m.type === 'Deflection'
            ? ['Touch', 'Flat-footed', 'CMD']
            : ['Shield', 'Armor', 'Natural armor'].includes(m.type)
              ? ['Flat-footed']
              : []
      for (const target of targets)
        if (!entries.some((e) => e.source === m.source && e.type === m.type && e.target === target))
          entries.push({ ...m, target })
    }
  const oath = ritual(a)
  if (oath?.Oath === 'Oath of Ritual' && (!oath.Tier || oath.Tier === '1') && oath.Sacrifice === 'yes')
    entries.push({
      source: recordedOath(a, oath.Oath) ? oath.Oath : 'Oathbound Casting · ' + oath.Oath,
      target: 'Maximum HP',
      type: 'Untyped',
      value: -a.classes.reduce((n, c) => n + c.level, 0),
    })
  const c = permanent(a)
  const source = c?.Severance
  if (c && source) {
    const apply = (value: number, ...targets: string[]) => {
      if (value) for (const target of targets) entries.push({ source, target, type: 'Untyped', value })
    }
    const defense = ['Armor class', 'Touch', 'Flat-footed', 'CMD']
    const saves = ['Fortitude', 'Reflex', 'Will']
    apply(checkPenalty(c, 'DEX'), 'Initiative')
    if (deniesDex(a)) apply(-2, ...defense)
    if (fearCondition(a, c)) apply(-2, 'Attack', 'CMB', 'Initiative', ...saves)
    switch (source) {
      case 'Cognitive Block':
        apply(-10, 'Concentration')
        break
      case 'Death Wish':
        apply(-10, ...defense)
        apply(-4, ...saves)
        break
      case 'Dead Senses':
        apply(-2, 'Fortitude', 'Reflex')
        break
      case 'Lethargic Surrender':
        apply(-2, 'Initiative')
        break
      case 'Night Terrors':
        if (c.Fatigued === 'yes' && !imbuedEnergizeBody(a)) apply(-2, 'STR', 'DEX')
        break
      case 'Fugue':
        apply(-2, 'Will')
        break
      case 'Passenger in the Mind':
        apply(-6, 'Will')
        break
      case 'Severed Senses':
        if (c.Loss === 'Deafened') apply(-4, 'Initiative')
        break
      case 'Defeatism':
        apply(
          -defeatism(c),
          'Attack',
          'CMB',
          'Initiative',
          'Concentration',
          'Spell save DC',
          'Talent save DC',
          ...saves,
        )
        break
    }
  }
  if (curse)
    for (const m of curse.modifiers) entries.push({ ...m, source: 'Innate Curse · ' + curse.name })
  const ancestryStart = entries.length
  if (
    activeAlternates(a).includes('Dual Talent') &&
    a.details['Dual Talent'] &&
    !a.ancestry?.modifiers.some((m) => m.target === a.details['Dual Talent'])
  )
    entries.push({ target: a.details['Dual Talent'], value: 2, type: 'Racial', source: 'Dual Talent' })
  const traits: Record<string, string> = {
    'Skill: Perception': 'Keen Senses',
    'Skill: Intimidate': 'Intimidating',
    'Skill: Acrobatics': 'Sure-Footed',
    'Skill: Climb': 'Sure-Footed',
    Fortitude: 'Halfling Luck',
    Will: 'Halfling Luck',
    Reflex: 'Halfling Luck',
  }
  if (a.ancestry)
    for (const m of a.ancestry.modifiers)
      if (!physicalTargets.includes(m.target) && !(traits[m.target] && replaced(a, traits[m.target])))
        entries.push({ ...m, source: a.ancestry.name })
  if (source === 'Lethargic Surrender')
    for (const m of entries) if (m.type === 'Morale' && m.value > 0) m.value = Math.floor(m.value / 2)
  const noMorale = curseSource(a)?.name === 'Acursed'
  const noDodge = deniesDex(a)
  return entries.map((m, i) => {
    const baseline = m.target === 'Capacity' ? 1 : 0
    const index = targets.indexOf(m.target as (typeof targets)[number])
    const existing = index >= 0 && index < 6 && m.type === 'Enhancement' ? a.scores[index].enhance : 0
    const suppressed =
      m.target === 'Body'
        ? entries.slice(i + 1).some((n) => n.target === 'Body')
        : m.value > baseline &&
          !['Untyped', 'Dodge', 'Circumstance'].includes(m.type) &&
          (existing >= m.value || outranked(entries, i))
    return {
      ...m,
      suppressed:
        suppressed ||
        (noMorale && m.type === 'Morale' && m.value > 0) ||
        (noDodge && m.type === 'Dodge' && m.value > 0),
      ancestryAbility: i >= ancestryStart && index >= 0 && index < 6,
    }
  })
}
function outranked(entries: Adjustment[], i: number) {
  const m = entries[i]
  return entries.some(
    (n, j) =>
      n.target === m.target &&
      n.type === m.type &&
      (n.value > m.value || (n.value === m.value && j < i)),
  )
}
function weaponEnhancement(m: Adjustment) {
  return m.type === 'Enhancement' && (m.target === 'Attack' || m.target === 'Damage')
}
export function weaponModifiers(
  shared: ReturnType<typeof contributions>,
  item: Actor['items'][number],
  masterwork: number,
) {
  const entries = [
    ...shared,
    ...item.modifiers.filter(weaponEnhancement).map((m) => ({
      ...m,
      source: item.name || 'Weapon',
      suppressed: false,
    })),
  ]
  if (masterwork)
    entries.push({
      target: 'Attack',
      type: 'Enhancement',
      source: 'Masterwork',
      value: masterwork,
      suppressed: false,
    })
  return entries.map((m, i) => ({
    ...m,
    suppressed: m.suppressed || (weaponEnhancement(m) && m.value > 0 && outranked(entries, i)),
  }))
}
export function bonus(a: Actor, target: string): number {
  const multiply = target === 'Capacity'
  const index = targets.indexOf(target as (typeof targets)[number])
  const existing = index >= 0 && index < 6 ? Math.max(0, a.scores[index].enhance) : 0
  // MSB and abilities feed the curse and its feat prerequisites. They must
  // come from the first pass, never from their own derived bonuses.
  const curseTarget =
    (target.startsWith('Skill: ') || ['Initiative', 'Concentration', 'Spell points'].includes(target)) &&
    curseSource(a)?.name
  const modifiers =
    curseTarget || ['Armor class', 'Touch', 'Flat-footed'].includes(target)
      ? contributions(a)
      : beforeLoad(a)
  return modifiers
    .filter((m) => m.target === target && !m.suppressed)
    .reduce(
      (sum, m) =>
        multiply
          ? sum * m.value
          : sum + m.value - (m.type === 'Enhancement' && m.value > 0 ? existing : 0),
      multiply ? 1 : 0,
    )
}
