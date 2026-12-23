import { z } from 'zod'
import type { Actor } from './model.ts'

export const targets = [
  'STR',
  'DEX',
  'CON',
  'INT',
  'WIS',
  'CHA',
  'Carrying STR',
  'Capacity',
  'Speed',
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
export type Adjustment = z.infer<typeof adjustment>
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
  `${m.target} ${m.target === 'Capacity' ? '×' : m.value >= 0 ? '+' : ''}${m.value}${m.type === 'Untyped' ? '' : ' ' + m.type}`
export function energized(cl: number) {
  if (!Number.isSafeInteger(cl) || cl < 1 || cl > 1000) throw new RangeError('Enter caster level 1–1000')
  return {
    name: 'Energize Body',
    concentrating: true,
    extend: cl * 10,
    source: `Enhancement · CL ${cl}`,
    modifiers: [{ target: 'Capacity', value: 2 + Math.floor(cl / 5), type: 'Enhancement' as const }],
  }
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
export function contributions(a: Actor) {
  const entries = a.conditions
    .filter(running)
    .flatMap((e) => e.modifiers.map((m) => ({ ...m, source: e.name || 'Condition' })))
  for (const item of a.items) {
    if (
      item.slot &&
      item.qty > 0 &&
      !item.stored &&
      !a.containers.some((c) => c.id === item.container && c.stored)
    )
      for (const m of item.modifiers) entries.push({ ...m, source: item.name || 'Equipment' })
  }
  for (const f of a.features)
    if (!f.archived) for (const m of f.modifiers) entries.push({ ...m, source: f.name || 'Ability' })
  const ancestryStart = entries.length
  if (a.ancestry) for (const m of a.ancestry.modifiers) entries.push({ ...m, source: a.ancestry.name })
  return entries.map((m, i) => {
    const baseline = m.target === 'Capacity' ? 1 : 0
    const index = targets.indexOf(m.target as (typeof targets)[number])
    const existing = index >= 0 && index < 6 && m.type === 'Enhancement' ? a.scores[index].enhance : 0
    const suppressed =
      m.value > baseline &&
      !['Untyped', 'Dodge', 'Circumstance'].includes(m.type) &&
      (existing >= m.value ||
        entries.some(
          (n, j) =>
            n.target === m.target &&
            n.type === m.type &&
            (n.value > m.value || (n.value === m.value && j < i)),
        ))
    return { ...m, suppressed, ancestryAbility: i >= ancestryStart && index >= 0 && index < 6 }
  })
}
export function bonus(a: Actor, target: string) {
  const multiply = target === 'Capacity'
  const index = targets.indexOf(target as (typeof targets)[number])
  const existing = index >= 0 && index < 6 ? Math.max(0, a.scores[index].enhance) : 0
  return contributions(a)
    .filter((m) => m.target === target && !m.suppressed)
    .reduce(
      (sum, m) =>
        multiply
          ? sum * m.value
          : sum + m.value - (m.type === 'Enhancement' && m.value > 0 ? existing : 0),
      multiply ? 1 : 0,
    )
}
