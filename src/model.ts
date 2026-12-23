import { z } from 'zod'
import { adjustment, bonus, contributions } from './effects.ts'
import { sizes } from './presets.ts'

export const abilities = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA']
export const fullNames = ['Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma']
export const categories = [
  'Magic talent',
  'Combat talent',
  'Skill talent',
  'Sphere',
  'Feat',
  'Class feature',
  'Archetype feature',
  'Racial ability',
  'Trait',
  'Boon',
  'Drawback',
  'Tradition',
  'Special ability',
  'Custom',
]
export const equipmentFields = [
  'Type',
  'AC',
  'Max DEX',
  'Check penalty',
  'Spell failure',
  'Max speed',
  'Attack modifiers',
  'Damage',
  'Critical',
  'Range',
  'Ammo',
]
export const gearTypes = [
  'Weapon',
  'Armor',
  'Shield',
  'Ammunition',
  'Consumable',
  'Worn item',
  'Gear',
  'Treasure',
]
export const slots = [
  'Head',
  'Headband',
  'Eyes',
  'Neck',
  'Shoulders',
  'Body',
  'Armor',
  'Chest',
  'Belt',
  'Wrists',
  'Hands',
  'Ring 1',
  'Ring 2',
  'Feet',
  'Shield',
  'Weapon',
  'Slotless',
  'Other',
]
export const costs = [-4, -2, -1, 0, 1, 2, 3, 5, 7, 10, 13, 17]
export const bio = [
  'Player',
  'Campaign',
  'Race',
  'Alignment',
  'Deity',
  'Gender',
  'Size',
  'Height',
  'Weight',
  'Skin',
  'Hair',
  'Eyes',
  'Creature type',
  'XP',
  'Next level XP',
  'Languages',
  'Favored class',
  'Favored class HP',
  'Favored class skills',
  'Racial favored bonus',
  'INT bonus / level',
  'CON bonus / level',
]
export const combatText = [
  'Spell resistance',
  'Damage reduction',
  'Resistances',
  'Immunities',
  'Conditional bonuses',
  'Movement notes',
]
export const magicStats: Stat[] = ['MSB', 'MSD', 'Concentration', 'Spell save DC', 'Talent save DC']
export const sphereText = [
  'Casting ability',
  'Practitioner ability',
  'Caster level',
  'Casting tradition',
  'Martial tradition',
  'Spell engines & implements',
]
export const uid = () => crypto.randomUUID()
const text = z.string().default('')
const num = z.number().default(0)
const optional = z.union([z.number(), z.literal('')]).default('')
const flag = z.boolean().default(false)
const id = z.uuid().default(uid)
const named = { id, name: text }
const linked = { ...named, notes: text, wiki: text }
const skill = z.strictObject({
  ...named,
  ability: text,
  ranks: num,
  misc: num,
  armor: num,
  classSkill: flag,
  override: optional,
})
const defaultSkills = [
  'Acrobatics:DEX',
  'Appraise:INT',
  'Bluff:CHA',
  'Climb:STR',
  'Diplomacy:CHA',
  'Disable Device:DEX',
  'Disguise:CHA',
  'Escape Artist:DEX',
  'Fly:DEX',
  'Handle Animal:CHA',
  'Heal:WIS',
  'Intimidate:CHA',
  'Linguistics:INT',
  'Perception:WIS',
  'Ride:DEX',
  'Sense Motive:WIS',
  'Sleight of Hand:DEX',
  'Spellcraft:INT',
  'Stealth:DEX',
  'Survival:WIS',
  'Swim:STR',
  'Use Magic Device:CHA',
  ...[
    'Arcana',
    'Dungeoneering',
    'Engineering',
    'Geography',
    'History',
    'Local',
    'Nature',
    'Nobility',
    'Planes',
    'Religion',
  ].map((k) => 'Knowledge (' + k + '):INT'),
  'Craft:INT',
  'Profession:WIS',
  'Perform:CHA',
]
export const row = {
  classes: z.strictObject({
    ...named,
    level: z.number().default(1),
    bab: num,
    cl: num,
    ranks: num,
    hd: text,
  }),
  attacks: z.strictObject({
    ...linked,
    bonus: text,
    damage: text,
    range: text,
    critical: text,
    ammo: text,
    type: text,
  }),
  conditions: z.strictObject({
    ...named,
    source: text,
    concentrating: flag,
    extend: z.number().int().nonnegative().default(0),
    modifiers: z.array(adjustment).default([]),
    active: z.boolean().default(true),
    rounds: optional,
    notes: text,
  }),
  pools: z.strictObject({ ...named, current: num, max: num }),
  skills: skill,
  spheres: z.strictObject({ ...linked, dc: text, cl: text }),
  features: z.strictObject({
    ...linked,
    modifiers: z.array(adjustment).default([]),
    category: z.string().default('Magic talent'),
    sphere: text,
    level: optional,
    source: text,
    book: text,
    budget: text,
    cost: z.number().default(1),
    archived: flag,
  }),
  budgets: z.strictObject({ ...named, earned: num }),
  history: z.strictObject({ ...named, level: optional, hp: num, ranks: num, notes: text }),
  containers: z.strictObject({ ...named, factor: z.number().min(0).default(1), stored: flag }),
  items: z.strictObject({
    ...linked,
    modifiers: z.array(adjustment).default([]),
    qty: z.number().nonnegative().default(1),
    weight: z.number().nonnegative().default(0),
    value: num,
    category: text,
    slot: text,
    container: text,
    location: text,
    stored: flag,
    charges: text,
    details: text,
    stats: z.record(z.string(), z.string()).default({}),
  }),
  notes: z.strictObject({ ...named, notes: text }),
}
export type ListKey = keyof typeof row
const score = z.strictObject({
  base: z.number().default(10),
  racial: num,
  enhance: num,
  misc: num,
  temp: num,
  total: optional,
  mod: optional,
})
export type Score = z.infer<typeof score>
const numbers = z.record(z.string(), z.number()).default({})
const values = z.record(z.string(), z.string()).default({})
export const actor = z
  .object({
    ...named,
    portrait: z
      .string()
      .regex(/^(?:data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/=]+)?$/)
      .default(''),
    details: values,
    ancestry: z
      .strictObject({
        name: z.string(),
        modifiers: z.array(adjustment),
        speed: z.number().nonnegative(),
        size: z.enum(sizes),
        senses: text,
        tongues: z.array(z.string()),
      })
      .optional(),
    body: z.enum(['Manual', 'Biped', 'Quadruped']).default('Manual'),
    languages: z.array(z.strictObject({ name: z.string().trim().min(1), source: text })).default([]),
    nums: numbers,
    overrides: numbers,
    scores: z
      .array(score)
      .length(6)
      .default(() => abilities.map(() => score.parse({}))),
    pointBuy: z
      .strictObject({
        budget: z.number().default(20),
        costs: z
          .array(z.number())
          .length(12)
          .default(() => [...costs]),
        purchased: z.array(z.number()).length(6).optional(),
      })
      .prefault({}),
    hp: num,
    maxHp: num,
    tempHp: num,
    nonlethal: num,
    sp: num,
    tempSp: num,
    focus: flag,
    greater: flag,
    classes: z.array(row.classes).default(() => [row.classes.parse({})]),
    attacks: z.array(row.attacks).default([]),
    conditions: z.array(row.conditions).default([]),
    skills: z.array(skill).default(() =>
      defaultSkills.map((s) => {
        const [name, ability] = s.split(':')
        return skill.parse({ name, ability })
      }),
    ),
    pools: z.array(row.pools).default([]),
    spheres: z.array(row.spheres).default([]),
    features: z.array(row.features).default([]),
    budgets: z
      .array(row.budgets)
      .default(() =>
        ['Magic talents', 'Combat talents', 'Skill talents', 'Feats', 'Traits'].map((name) =>
          row.budgets.parse({ name }),
        ),
      ),
    history: z.array(row.history).default([]),
    items: z.array(row.items).default([]),
    containers: z.array(row.containers).default([]),
    notes: z.array(row.notes).default([]),
    coins: flag,
  })
  .superRefine((a, ctx) => {
    const seen = new Set()
    for (const k of Object.keys(row) as ListKey[])
      for (const [i, obj] of a[k].entries()) {
        if (seen.has(obj.id))
          ctx.addIssue({ code: 'custom', path: [k, i, 'id'], message: 'Duplicate row ID' })
        seen.add(obj.id)
      }
  })
export type Actor = z.infer<typeof actor>
export const sheet = z.object({ version: z.literal(1), hero: actor, companions: z.array(actor) })
export type Sheet = z.infer<typeof sheet>
export function newSheet(): Sheet {
  return sheet.parse({ version: 1, hero: {}, companions: [] })
}
// File input is shared by the two pages. Keep shortcuts out of saved records.
const inputActor = actor
  .strict()
  .safeExtend({
    name: z.string(),
    race: z.string().optional(),
    alignment: z.string().optional(),
    abilities: z
      .strictObject({
        STR: z.number().optional(),
        DEX: z.number().optional(),
        CON: z.number().optional(),
        INT: z.number().optional(),
        WIS: z.number().optional(),
        CHA: z.number().optional(),
      })
      .optional(),
  })
  .transform(({ race, alignment, abilities: bases, ...a }, ctx): Actor => {
    if (race !== undefined) a.details.Race = race
    if (alignment !== undefined) a.details.Alignment = alignment
    if (bases)
      for (const [key, value] of Object.entries(bases)) {
        if (value !== undefined) a.scores[abilities.indexOf(key)].base = value
      }
    function resolve(value: string, entries: { id: string; name: string }[], path: (string | number)[]) {
      if (!value || entries.some((e) => e.id === value)) return value
      const matches = entries.filter((e) => e.name === value)
      if (matches.length === 1) return matches[0].id
      ctx.addIssue({
        code: 'custom',
        path,
        message: matches.length
          ? 'Ambiguous name. Supply a unique name or ID.'
          : 'No matching name or ID on this character.',
      })
      return ''
    }
    a.features.forEach((feature, i) => {
      feature.sphere = resolve(feature.sphere, a.spheres, ['features', i, 'sphere'])
      feature.budget = resolve(feature.budget, a.budgets, ['features', i, 'budget'])
    })
    a.items.forEach((item, i) => {
      item.container = resolve(item.container, a.containers, ['items', i, 'container'])
    })
    return a
  })

export const characterInput = z.strictObject({
  version: z.literal(1),
  hero: inputActor,
  companions: z.array(inputActor).default([]),
})
export function importSheet(data: unknown) {
  const result = characterInput.parse(data)
  result.hero.id = uid()
  for (const c of result.companions) c.id = uid()
  return result
}
export function copy<T>(data: T): T {
  return JSON.parse(JSON.stringify(data))
}
export function add<K extends ListKey>(a: Actor, key: K, seed: Partial<Actor[K][number]> = {}) {
  const record = row[key].parse(seed)
  ;(a[key] as { id: string }[]).push(record)
  return record.id
}
export function remove(a: Actor, key: ListKey, id: string) {
  const list = a[key]
  const i = list.findIndex((t) => t.id === id)
  if (i < 0) return
  if (key === 'containers') for (const item of a.items) if (item.container === id) item.container = ''
  if (key === 'spheres') for (const f of a.features) if (f.sphere === id) f.sphere = ''
  if (key === 'budgets') for (const f of a.features) if (f.budget === id) f.budget = ''
  list.splice(i, 1)
}
export const nameOf = (a: Actor) => a.name.trim() || 'Unnamed Character'
export const level = (a: Actor) => a.classes.reduce((n, c) => n + c.level, 0)
export const signed = (n: number) => (n >= 0 ? '+' + n : String(n))
export const round = (n: number) => Math.round(n * 10000) / 10000
export const total = (s: Score) =>
  s.total === '' ? s.base + s.racial + s.enhance + s.misc + s.temp : s.total
export const mod = (s: Score) => (s.mod === '' ? Math.floor((total(s) - 10) / 2) : s.mod)
// Older sheets may have only a free-text name or manually entered racial scores.
export const customRace = (a: Actor) =>
  !a.ancestry && (a.details.Race !== undefined || a.scores.some((s) => s.racial !== 0))
export function racialScore(a: Actor, i: number) {
  if (!a.ancestry) return a.scores[i].racial
  return contributions(a).reduce(
    (sum, m) => sum + (m.ancestryAbility && !m.suppressed && m.target === abilities[i] ? m.value : 0),
    0,
  )
}
export function abilityScore(a: Actor, i: number) {
  const s = a.scores[i]
  // Preset adjustments already participate in bonus resolution. Park custom values until Custom is selected again.
  return s.total === '' ? total(a.ancestry ? { ...s, racial: 0 } : s) + bonus(a, abilities[i]) : s.total
}
export function abilityMod(a: Actor, key: string) {
  const i = abilities.indexOf(key)
  if (i < 0) return 0
  const manual = a.scores[i].mod
  return manual === '' ? Math.floor((abilityScore(a, i) - 10) / 2) : manual
}
export const speed = (a: Actor) => (a.nums.Speed ?? a.ancestry?.speed ?? 0) + bonus(a, 'Speed')
export const knownLanguages = (a: Actor) => [
  ...new Set(
    [...(a.ancestry?.tongues ?? []), ...a.languages.map((l) => l.name), a.details.Languages].filter(
      Boolean,
    ),
  ),
]
export function skillTotal(a: Actor, s: Actor['skills'][number]) {
  return s.override === ''
    ? abilityMod(a, s.ability) +
        s.ranks +
        s.misc -
        s.armor +
        (s.ranks > 0 && s.classSkill ? 3 : 0) +
        bonus(a, 'Skill: ' + s.name) +
        (a.body !== 'Manual' && s.name === 'Stealth' ? (4 - sizeIndex(a)) * 4 : 0)
    : s.override
}
export const parts = {
  'Armor class': ['10', 'DEX', 'Armor', 'Shield', 'Dodge', 'Deflection', 'Natural', 'Size', 'Misc'],
  Touch: ['10', 'DEX', 'Dodge', 'Deflection', 'Size', 'Misc'],
  'Flat-footed': ['10', 'DEX', 'Armor', 'Shield', 'Deflection', 'Natural', 'Size', 'Misc'],
  Initiative: ['DEX', 'Feats', 'Class', 'Misc'],
  Fortitude: ['CON', 'Base', 'Racial', 'Resistance', 'Misc'],
  Reflex: ['DEX', 'Base', 'Racial', 'Resistance', 'Misc'],
  Will: ['WIS', 'Base', 'Racial', 'Resistance', 'Misc'],
  CMB: ['BAB', 'STR', 'Size', 'Misc'],
  CMD: ['10', 'BAB', 'STR', 'DEX', 'Size', 'Dodge', 'Deflection', 'Misc'],
  'Spell points': ['Base', 'CAM', 'Bonus'],
  MSB: ['Base', 'Misc'],
  MSD: ['11', 'MSB', 'Misc'],
  Concentration: ['MSB', 'CAM', 'Misc'],
  'Spell save DC': ['10', 'CAM', 'Half CL', 'Misc'],
  'Talent save DC': ['10', 'PAM', 'Half level / BAB', 'Misc'],
}
export type Stat = keyof typeof parts
export const saves: Stat[] = ['Fortitude', 'Reflex', 'Will']
export const combatStats: Stat[] = ['Armor class', 'Touch', 'Flat-footed', 'Initiative', 'CMB', 'CMD']
export function partKey(stat: Stat, p: string) {
  if (p === 'CAM') return 'CAM'
  if (
    p === 'Dodge' ||
    p === 'Deflection' ||
    p === 'Shield' ||
    p === 'Armor' ||
    p === 'Natural' ||
    (p === 'Size' && ['Armor class', 'Touch', 'Flat-footed'].includes(stat))
  )
    return 'AC ' + p
  return stat + ' ' + p
}
export function fixed(p: string) {
  return p === '10' || p === '11' || p === 'BAB' || p === 'MSB' || abilities.includes(p)
}
export function component(a: Actor, k: Stat, p: string): number {
  if (k === 'Flat-footed' && p === 'DEX') return Math.min(0, abilityMod(a, 'DEX'))
  if (p === 'Size' && a.body !== 'Manual' && a.nums[partKey(k, p)] == null) {
    const value = [8, 4, 2, 1, 0, -1, -2, -4, -8][sizeIndex(a)]
    return k === 'CMB' || k === 'CMD' ? -value : value
  }
  if (p === '10' || p === '11') return Number(p)
  if (p === 'MSB') return stat(a, 'MSB')
  if (p === 'BAB') return a.classes.reduce((n, c) => n + c.bab, 0)
  if (abilities.includes(p)) return abilityMod(a, p)
  return a.nums[partKey(k, p)] ?? 0
}
export function calc(a: Actor, k: Stat): number {
  return parts[k].reduce((sum, p) => sum + component(a, k, p), bonus(a, k))
}
export const stat = (a: Actor, k: Stat) => a.overrides[k] ?? calc(a, k)
export const spent = (a: Actor, id: string) =>
  a.features.filter((f) => !f.archived && f.budget === id).reduce((n, f) => n + f.cost, 0)
export function wikiLink(url: string) {
  try {
    const u = new URL(url)
    if (['https:', 'http:'].includes(u.protocol)) return u.href
  } catch {}
  return ''
}
export const currency = ['Platinum', 'Gold', 'Silver', 'Copper']
export const assets = ['Valuables', 'Loans owed to you', 'Debts', 'Other assets']
export function wealth(a: Actor) {
  const n = a.nums
  const money = currency.map((key) => n[key] || 0)
  const cash = round(money.reduce((v, c, i) => v + c * [1000, 100, 10, 1][i], 0) / 100)
  const goods = round(a.items.reduce((sum, i) => sum + i.qty * i.value, 0))
  const net = round(
    assets.reduce((sum, key) => sum + (n[key] || 0) * (key === 'Debts' ? -1 : 1), cash + goods),
  )
  return { cash, goods, net, coins: money.reduce((sum, c) => sum + c, 0) }
}
export function weight(a: Actor, i: Actor['items'][number]) {
  const bag = a.containers.find((b) => b.id === i.container)
  return i.stored || bag?.stored ? 0 : round(i.qty * i.weight * (bag?.factor ?? 1))
}
export const limits = ['Light', 'Medium', 'Heavy']
export function heavy(strength: number): number {
  let s = Math.max(0, Math.min(1000, Math.floor(strength)))
  let factor = 1
  while (s > 29) {
    factor *= 4
    s -= 10
  }
  return (
    factor *
    [
      0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 115, 130, 150, 175, 200, 230, 260, 300, 350, 400, 460,
      520, 600, 700, 800, 920, 1040, 1200, 1400,
    ][s]
  )
}
export function sizeIndex(a: Actor) {
  const size = sizes.findIndex(
    (s) => s.toLowerCase() === (a.details.Size || a.ancestry?.size || '').toLowerCase(),
  )
  return size < 0 ? 4 : size
}
export function load(a: Actor) {
  const n = a.nums
  const strength = abilityScore(a, 0)
  const adjustment = (n['Carrying STR'] ?? 0) + bonus(a, 'Carrying STR')
  const str = a.overrides.Strength ?? Math.max(0, strength + adjustment)
  const whole = Math.min(1000, Math.max(0, Math.floor(str)))
  const steps = Math.max(0, Math.floor(whole / 10) - 2)
  const base = heavy(whole - steps * 10)
  const autoSize =
    a.body === 'Manual'
      ? 1
      : (a.body === 'Biped'
          ? [0.125, 0.25, 0.5, 0.75, 1, 2, 4, 8, 16]
          : [0.25, 0.5, 0.75, 1, 1.5, 3, 6, 12, 24])[sizeIndex(a)]
  const sizeFactor = n['Size factor'] ?? autoSize
  const capacity = (n['Capacity factor'] ?? 1) * bonus(a, 'Capacity')
  const factor = sizeFactor * capacity
  const thresholds = limits.map(
    (key, i) =>
      a.overrides[key] ??
      round(Math.floor((base * (i + 1)) / 3) * 4 ** steps * factor + (n['Extra lb'] ?? 0)),
  )
  const coins = a.coins ? wealth(a).coins / 50 : 0
  const carried = round(a.items.reduce((sum, i) => sum + weight(a, i), coins))
  const category = limits[thresholds.findIndex((t) => carried <= t)] || 'Overloaded'
  const overhead = thresholds[2]
  return {
    str,
    thresholds,
    carried,
    category,
    coins,
    strength,
    adjustment,
    sizeFactor,
    autoSize,
    capacity,
    overhead,
    lift: round(overhead * 2),
    drag: round(overhead * 5),
  }
}
