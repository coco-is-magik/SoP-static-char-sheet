import { apparatusSchema } from './apparatus.ts'
import { curseSkillPenalty, curseSource, innateCurse } from './innateCurse.ts'
import { activeAlternates } from './ancestry.ts'
import { derived } from './derived.ts'
import { defenseAbility, defenseTalents, towerShield, wornDefenses } from './defenses.ts'
import { selectedTraits, traitAdjustments, traitLanguage } from './traits.ts'
import { vocation } from './vocation.ts'
import { skillKey } from './trade.ts'
import { hedge, hedgeClass } from './hedge.ts'
import { grace } from './classPowers.ts'
import { deniesDex, loss, permanent, skillPenalty } from './oaths.ts'
import { z } from 'zod'
import {
  adjustment,
  effectAdjustment,
  running,
  bonus,
  contributions,
  fearCondition,
  defeatism,
} from './effects.ts'
import { sizes } from './presets.ts'
import { gear, type Gear } from './gear.ts'
import { modes, lightenMode } from './lighten.ts'
import { optionalRules } from './optionalRules.ts'
import { skillClassValue, selectionCost, effectiveRanks } from './rules.ts'
import { moves } from './effects.ts'
import { creation, baseMovement } from './movement.ts'
import { equipped } from './effects.ts'
import { castingChoices, baseEarned, sphereActive, featureActive } from './progression.ts'
import {
  replaced,
  bab,
  casting,
  castingAbility,
  martialTraining,
  sharesCasting,
  progression,
  has,
  specialization,
  drawbackPoints,
  grantedSpheres,
  hasSeparateSphereCost,
  table,
} from './progression.ts'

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
  'Character drawback',
  'Boon',
  'Drawback',
  'Tradition',
  'Special ability',
  'Attack',
  'Special attack action',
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
  'Damage type',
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
  'Held',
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
export function defaultSkillAbility(name: string) {
  const key = name.toLowerCase()
  const found =
    defaultSkills.find((s) => s.split(':')[0].toLowerCase() === key) ??
    defaultSkills.find((s) => key.startsWith(s.split(':')[0].toLowerCase() + ' ('))
  return found?.split(':')[1] ?? (/^(artistry|lore)\b/i.test(name) ? 'INT' : '')
}
export const row = {
  classes: z.strictObject({
    ...named,
    twoPlusInt: z.boolean().optional(),
    specializations: z.array(z.string()).optional(),
    choices: z.record(z.string(), z.string()).optional(),
    rolls: z.record(z.string(), z.number().int().min(1).max(100)).optional(),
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
    lighten: z
      .strictObject({
        itemId: z.string(),
        size: z.enum(sizes),
        cl: z.number().int().min(1).max(1000),
        mode: z.enum(modes),
      })
      .optional(),
    source: text,
    concentrating: flag,
    extend: z.number().int().nonnegative().default(0),
    modifiers: z.array(effectAdjustment).default([]),
    active: z.boolean().default(true),
    rounds: optional,
    notes: text,
  }),
  pools: z.strictObject({ ...named, current: num, max: num }),
  skills: skill,
  spheres: z.strictObject({
    ...linked,
    dc: text,
    cl: text,
    origin: z.enum(['Magic', 'Combat', 'Skill', 'Tradition', 'Granted']).optional(),
    grantSource: z.string().optional(),
    grantTradition: z.enum(['Casting tradition', 'Martial tradition', 'Trade tradition']).optional(),
  }),
  features: z.strictObject({
    ...linked,
    skillId: z.string().optional(),
    drawbackId: z.string().optional(),
    choices: z.record(z.string(), z.string()).optional(),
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
  budgets: z.strictObject({ ...named, earned: num, customAllowance: z.boolean().optional() }),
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
export const strainAbilities = ['CON', 'INT', 'WIS', 'CHA'] as const
const strainAbility = z.enum(strainAbilities)
const strain = z.strictObject({
  abilities: z
    .tuple([strainAbility, strainAbility])
    .refine(([a, b]) => a !== b, 'Choose two different strain abilities')
    .optional(),
  damage: z.int().nonnegative().default(0),
  abilityDamage: z.int().nonnegative().default(0),
  notes: text,
  insanity: z.boolean().default(false),
})
export const oathStatuses = ['Kept', 'Broken', 'Lapsed', 'Forsworn'] as const
// Funding keys are the published oath names, stable across exports and
// removal/re-entry. They are local to this character and unique below.
export const swornOath = z.strictObject({
  name: z.string().trim().min(1),
  status: z.enum(oathStatuses).default('Kept'),
  choices: values,
  notes: text,
})
export const oathBoon = z.strictObject({
  ...named,
  points: z.int().nonnegative().default(1),
  funding: z.record(z.string(), z.int().nonnegative()).default({}),
  choice: text,
  complexity: z.int().nonnegative().optional(),
  apparatus: apparatusSchema.optional(),
  suppressed: flag,
  modifiers: z.array(adjustment).default([]),
  notes: text,
})
export const actor = z
  .object({
    ...named,
    portrait: z
      .string()
      .regex(/^(?:data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/=]+)?$/)
      .default(''),
    details: values,
    strain: strain.prefault({}),
    oaths: z.array(swornOath).default([]),
    oathBoons: z.array(oathBoon).default([]),
    layout: z
      .record(
        z.string(),
        z.strictObject({
          order: z.array(z.string()),
          closed: z.array(z.string()),
          right: z.array(z.string()).optional(),
        }),
      )
      .optional(),
    ancestry: z
      .strictObject({
        name: z.string(),
        alternate: z.array(z.string()).optional(),
        creation: creation.optional(),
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
    classes: z.array(row.classes).default([]),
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
          row.budgets.parse({ name, earned: name === 'Traits' ? 2 : 0 }),
        ),
      ),
    history: z.array(row.history).default([]),
    items: z.array(row.items).default([]),
    containers: z.array(row.containers).default([]),
    notes: z.array(row.notes).default([]),
    coins: flag,
  })
  .superRefine((a, ctx) => {
    const names = new Set<string>()
    for (const [i, o] of a.oaths.entries()) {
      if (names.has(o.name))
        ctx.addIssue({ code: 'custom', path: ['oaths', i, 'name'], message: 'Oath already recorded' })
      names.add(o.name)
    }
    const seen = new Set()
    for (const [i, b] of a.oathBoons.entries()) {
      if (seen.has(b.id))
        ctx.addIssue({ code: 'custom', path: ['oathBoons', i, 'id'], message: 'Duplicate boon ID' })
      seen.add(b.id)
    }
    for (const k of Object.keys(row) as ListKey[])
      for (const [i, obj] of a[k].entries()) {
        if (seen.has(obj.id))
          ctx.addIssue({ code: 'custom', path: [k, i, 'id'], message: 'Duplicate row ID' })
        seen.add(obj.id)
      }
  })
export type Actor = z.infer<typeof actor> & {
  readonly cardTraining?: import('./cardTraining.ts').CardTraining
  readonly optionalRules?: z.infer<typeof optionalRules>
}
// Pre-catalog saves gave the Traits budget a zero placeholder. Normalize
// heroes at both entry points, leaving compact companion records untouched.
function restoreTraits(a: Actor) {
  const b = a.budgets.find((b) => b.name === 'Traits')
  if (!b) add(a, 'budgets', { name: 'Traits', earned: 2 })
  else if (!b.customAllowance && b.earned === 0) b.earned = 2
  return a
}
export const sheet = z.object({
  version: z.literal(1),
  optionalRules: optionalRules.default({}),
  hero: actor.transform(restoreTraits),
  companions: z.array(actor),
})
// Read sheet rules without copying them into any serialized actor. Forward edits to Vue.
export function withRules(a: Actor, s: Sheet): Actor {
  return new Proxy(a, {
    get(target, key) {
      return key === 'optionalRules' ? s.optionalRules : Reflect.get(target, key)
    },
  })
}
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
    if (a.features.some((f) => f.budget === 'Traits') && !a.budgets.some((b) => b.name === 'Traits'))
      add(a, 'budgets', { name: 'Traits', earned: 2 })
    a.features.forEach((feature, i) => {
      if (feature.drawbackId)
        feature.drawbackId = resolve(feature.drawbackId, a.features, ['features', i, 'drawbackId'])
      if (feature.skillId)
        feature.skillId = resolve(feature.skillId, a.skills, ['features', i, 'skillId'])
      feature.sphere = resolve(feature.sphere, a.spheres, ['features', i, 'sphere'])
      feature.budget = resolve(feature.budget, a.budgets, ['features', i, 'budget'])
    })
    a.items.forEach((item, i) => {
      item.container = resolve(item.container, a.containers, ['items', i, 'container'])
    })
    a.conditions.forEach((e, i) => {
      e.modifiers.forEach((m, j) => {
        if ('itemId' in m)
          m.itemId = resolve(m.itemId, a.items, ['conditions', i, 'modifiers', j, 'itemId'])
      })
      if (e.lighten)
        e.lighten.itemId = resolve(e.lighten.itemId, a.items, ['conditions', i, 'lighten', 'itemId'])
    })
    return a
  })

export const characterInput = z.strictObject({
  optionalRules: optionalRules.default({}),
  version: z.literal(1),
  hero: inputActor.transform(restoreTraits),
  companions: z
    .array(
      inputActor.refine(
        (a) => !a.oaths.length && !a.oathBoons.length,
        'Track oaths on the controlling character',
      ),
    )
    .default([]),
})
export function importSheet(data: unknown) {
  const result = characterInput.parse(data)
  result.hero.id = uid()
  const cards = new Map<string, string>()
  for (const c of result.companions) {
    const previous = c.id
    c.id = uid()
    if (!cards.has(previous)) cards.set(previous, c.id)
  }
  for (const f of result.hero.features)
    for (const key of ['Cohort', 'Companion']) {
      const old = f.choices?.[key]
      if (old && cards.has(old)) f.choices![key] = cards.get(old)!
    }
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
  if (key === 'skills') for (const f of a.features) if (f.skillId === id) delete f.skillId
  if (key === 'features') for (const f of a.features) if (f.drawbackId === id) delete f.drawbackId
  const list = a[key]
  const i = list.findIndex((t) => t.id === id)
  if (i < 0) return
  if (key === 'containers') for (const item of a.items) if (item.container === id) item.container = ''
  if (key === 'items')
    for (const e of a.conditions) {
      if (e.lighten?.itemId === id) e.lighten.itemId = ''
      for (const m of e.modifiers) if ('itemId' in m && m.itemId === id) m.itemId = ''
    }
  if (key === 'spheres')
    for (const f of a.features)
      if (f.sphere === id) {
        if (/talent$/i.test(f.category) || f.source === 'Sphere drawback') {
          f.source ||= a.spheres[i].name + ' sphere'
          f.archived = true
        }
        f.sphere = ''
      }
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
export function movement(a: Actor, key: (typeof moves)[number]): number {
  if (loss(a) === key) return 0
  const speed = rawMovement(a, key)
  return permanent(a)?.Severance === 'Halted Movements' ? Math.floor(speed / 2) : speed
}
function rawMovement(a: Actor, key: (typeof moves)[number]): number {
  let base = baseMovement(a, key)
  const curse = innateCurse(a)
  const lame = curse?.active && curse.name === 'Lame'
  const deep = curse?.active && curse.name === 'Deep One'
  if (key === 'Swim' && deep && curse.mastery) base = base ? base + 10 : rawMovement(a, 'Speed')
  if (key === 'Speed') {
    if (lame) base -= base >= 30 ? 10 : 5
    if (deep) base -= 5
    const gear = restrictions(a)
    const training = specialization(a, 'Fast Movement')?.level ?? 0
    const barbarian = a.classes.some((c) => c.level > 0 && /^(Unchained )?Barbarian$/.test(c.name))
    const fast = [3, 6, 11, 16].filter((n) => training >= n).length + Number(barbarian)
    let land = Math.max(0, base + bonus(a, key) + (gear.heavy ? 0 : fast * 10))
    const ignoreLoad = lame && curse.mastery
    if (gear.over && !ignoreLoad) return Math.min(land, 5)
    if (ignoreLoad && curse.msb >= 10) return land
    if (!['Dwarf', 'Duergar'].includes(a.ancestry?.name ?? '')) {
      if (ignoreLoad ? gear.armorSlow : gear.slow)
        land = Math.min(land, Math.ceil((land * 2) / 15) * 5 + bonus(a, 'Armored'))
      land = Math.min(land, gear.maxSpeed)
    }
    return Math.max(0, land)
  }
  if (key === 'Armored' && lame && curse.mastery && curse.msb >= 10) return rawMovement(a, 'Speed')
  if (key === 'Armored' && (a.ancestry || a.nums.Armored == null)) {
    const land = rawMovement(a, 'Speed')
    base = ['Dwarf', 'Duergar'].includes(a.ancestry?.name ?? '')
      ? land
      : Math.min(land, Math.ceil((land * 2) / 15) * 5)
  }
  return Math.max(0, base + bonus(a, key))
}
export const speed = (a: Actor) => movement(a, 'Speed')
export const restrictions = derived(calculateRestrictions)
function calculateRestrictions(a: Actor) {
  const { category } = load(a),
    over = category === 'Overloaded'
  let heavy = over || category === 'Heavy',
    armorSlow = false,
    gearPenalty = 0,
    maxSpeed = Infinity
  let dex = over ? 0 : heavy ? 1 : category !== 'Light' ? 3 : Infinity
  const loadPenalty = heavy ? 6 : category !== 'Light' ? 3 : 0
  const penaltyItems = []
  const expert = selectedTraits(a).some((t) => t.name === 'Armor Expert')
  const talents = defenseTalents(a)
  const unfettered = talents.active.has('Unfettering Armor')
  const fighter = a.classes.find((c) => c.name === 'Fighter')?.level ?? 0,
    conscript = specialization(a, 'Armor Training')?.level ?? 0
  const training = Math.max(
    [3, 7, 11, 15].filter((n) => n <= fighter).length,
    [3, 6, 10, 14, 18].filter((n) => n <= conscript).length,
  )
  for (const item of a.items.filter((i) => equipped(a, i))) {
    const { stats: s, armor, shield, basePenalty, checkPenalty, label } = effectiveGear(a, item)
    const tower = shield && towerShield(item) ? talents.tower : 0
    const adjust = armor ? training : tower
    if (armor && /heavy/i.test(s.Type)) {
      heavy = true
      if (fighter < 7 && conscript < 8 && !(unfettered && talents.attack >= 7)) armorSlow = true
    }
    if (armor && /medium/i.test(s.Type) && !training && !unfettered) armorSlow = true
    if (armor && parseFloat(s['Max speed']) > 0)
      maxSpeed = Math.min(maxSpeed, parseFloat(s['Max speed']))
    if (s['Max DEX']?.trim() && Number.isFinite(Number(s['Max DEX'])))
      dex = Math.min(dex, Number(s['Max DEX']) + adjust)
    if (!basePenalty) continue
    // Armor Expert affects the suit only. Apply it after quality and training,
    // before adding shields or comparing the total against encumbrance.
    const trained = Math.min(checkPenalty, adjust)
    const reduction = armor && expert ? Math.min(1, checkPenalty - trained) : 0
    const talent = Math.min(
      checkPenalty - trained - reduction,
      armor ? talents.armorReduction : shield ? talents.shieldReduction : 0,
    )
    const penalty = checkPenalty - trained - reduction - talent
    gearPenalty += penalty
    penaltyItems.push({
      id: item.id,
      name: item.name,
      label,
      base: basePenalty,
      quality: basePenalty - checkPenalty,
      training: armor ? trained : 0,
      tower: tower ? trained : 0,
      talent,
      talentName: armor ? 'Armor Expert' : 'Shield Expert',
      expert: armor && expert ? reduction : undefined,
      penalty,
    })
  }
  return {
    heavy,
    slow: armorSlow || category !== 'Light',
    armorSlow,
    over,
    maxSpeed,
    dex,
    penaltyItems,
    gearPenalty,
    loadPenalty,
    category,
    penalty: Math.max(loadPenalty, gearPenalty),
  }
}
export const hitPoints = derived(calculateHitPoints)
function calculateHitPoints(a: Actor) {
  // Cohorts use average dice, not a maximized first PC level.
  const cohort = a.cardTraining?.cohort
  if (cohort) return { max: cohort.max, temporary: cohort.temporary }
  const con = abilityMod(a, 'CON')
  let max = 0,
    count = 0
  for (const c of a.classes) {
    const { die } = progression(c)
    if (!die) continue
    for (let i = 1; i <= Math.min(100, Math.floor(c.level)); i++) {
      const base = count === 0 ? die : Math.min(die, c.rolls?.[i] ?? Math.floor(die / 2) + 1)
      max +=
        Math.max(1, base + con) +
        Number(c.name === a.details['Favored class'] && c.choices?.['Favored ' + i] === 'HP')
      count++
    }
  }
  if (!count) max = a.maxHp
  if (has(a, 'Toughness')) max += Math.max(3, count)
  return {
    max: Math.max(0, max + bonus(a, 'Maximum HP')),
    temporary: Math.max(0, bonus(a, 'Temporary HP')),
  }
}
export function bodyForm(a: Actor) {
  const change = bonus(a, 'Body')
  if (change) return change > 0 ? 'Quadruped' : 'Biped'
  if (a.ancestry)
    return a.ancestry.name === 'Created' && (a.ancestry.creation?.Legs ?? 0) >= 2 ? 'Quadruped' : 'Biped'
  return a.body === 'Quadruped' ? 'Quadruped' : 'Biped'
}
export const effectiveSize = (a: Actor) => sizes[sizeIndex(a)]
export const knownLanguages = (a: Actor) => [
  ...new Set(
    [
      ...(a.ancestry?.name === 'Dwarf' && activeAlternates(a).includes('Xenophobic')
        ? ['Dwarven']
        : replaced(a, 'Languages')
          ? []
          : (a.ancestry?.tongues ?? [])),
      ...a.languages.map((l) => l.name),
      a.details.Languages,
      traitLanguage(a),
      ...(innateCurse(a)?.languages ?? []),
    ].filter(Boolean),
  ),
]
function skillSizeModifier(a: Actor, skill: string) {
  return skill === 'Stealth' ? sizeSteps(a) * 4 : skill === 'Fly' ? sizeSteps(a) * 2 : 0
}
export function skillParts(a: Actor, s: Actor['skills'][number]) {
  const size = skillSizeModifier(a, s.name)
  const penalty = Math.max(s.armor, ['STR', 'DEX'].includes(s.ability) ? restrictions(a).penalty : 0)
  const c = permanent(a)
  const misc =
    s.misc +
    (['Wasting', 'Shattered Psyche'].includes(curseSource(a)?.name ?? '')
      ? curseSkillPenalty(a, s.name, skillAbility(a, s).ability)
      : 0) +
    (c ? skillPenalty(c, s) - defeatism(c) - (fearCondition(a, c) ? 2 : 0) : 0) +
    (a.ancestry?.name === 'Created' &&
    ((s.name === 'Swim' && a.ancestry.creation?.Fins) ||
      (s.name === 'Climb' && a.ancestry.creation?.Climber))
      ? 8
      : 0) +
    bonus(a, 'Skill: ' + s.name) +
    size
  return { penalty, misc, size }
}
export function skillAbility(
  a: Actor,
  s: Actor['skills'][number],
  adjustments = vocation(a).adjustments,
) {
  let ability = s.ability
  let source = ''
  let mod = abilityMod(a, ability)
  for (const adjustment of [...adjustments, ...traitAdjustments(a)]) {
    if (!adjustment.active || !adjustment.skills.some((n) => skillKey(n) === skillKey(s.name))) continue
    for (const alternative of adjustment.abilities) {
      const next = abilityMod(a, alternative)
      if (next > mod) {
        mod = next
        ability = alternative
        source = adjustment.talent
      }
    }
  }
  return { ability, mod, source }
}
export function skillTotal(
  a: Actor,
  s: Actor['skills'][number],
  resolved = skillAbility(a, s),
  { misc, penalty } = skillParts(a, s),
  ranks = effectiveRanks(a, s.name, s.ranks),
) {
  return s.override === ''
    ? resolved.mod + ranks + misc - penalty + (ranks > 0 ? skillClassValue(a, s) : 0)
    : s.override
}
export const parts = {
  'Armor class': ['10', 'DEX', 'Armor', 'Shield', 'Dodge', 'Deflection', 'Natural', 'Size', 'Misc'],
  Touch: ['10', 'DEX', 'Dodge', 'Deflection', 'Size', 'Misc'],
  'Flat-footed': ['10', 'DEX', 'Armor', 'Shield', 'Deflection', 'Natural', 'Size', 'Misc'],
  Initiative: ['DEX', 'Feats', 'Class', 'Misc'],
  Fortitude: ['CON', 'Base', 'Divine Grace', 'Racial', 'Resistance', 'Misc'],
  Reflex: ['DEX', 'Base', 'Divine Grace', 'Racial', 'Resistance', 'Misc'],
  Will: ['WIS', 'Base', 'Divine Grace', 'Racial', 'Resistance', 'Misc'],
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
  return p === 'Size' || p === '10' || p === '11' || p === 'BAB' || p === 'MSB' || abilities.includes(p)
}
export function sizeModifier(a: Actor, k: Stat) {
  if (!a.ancestry && !customSize(a) && !bonus(a, 'Size')) {
    const manual = a.nums[partKey(k, 'Size')]
    if (manual != null) return { source: 'Size (manual)', value: manual }
    if (a.body === 'Manual') return { source: 'Size', value: 0 }
  }
  const index = sizeIndex(a)
  const value = [8, 4, 2, 1, 0, -1, -2, -4, -8][index]
  return { source: 'Size (' + sizes[index] + ')', value: k === 'CMB' || k === 'CMD' ? -value : value }
}
// These values are already included in attack rolls, stat components and skill misc.
export const sizeModifiers = derived((a) => {
  const ac = sizeModifier(a, 'Armor class')
  const cmb = sizeModifier(a, 'CMB')
  const cmd = sizeModifier(a, 'CMD')
  const source = [ac, cmb, cmd].find((m) => m.value)?.source ?? ac.source
  const bonuses = {
    Attack: ac.value,
    AC: ac.value,
    CMB: cmb.value,
    CMD: cmd.value,
    Stealth: skillSizeModifier(a, 'Stealth'),
    Fly: skillSizeModifier(a, 'Fly'),
  }
  return { source, bonuses }
})
export function sizeSummary(a: Actor) {
  const { source, bonuses } = sizeModifiers(a)
  const parts = Object.entries(bonuses)
    .filter(([, value]) => value)
    .map(([key, value]) => key + ' ' + signed(value))
  return parts.length ? [source, ...parts].join(' · ') : ''
}
export function component(a: Actor, k: Stat, p: string): number {
  if (p === 'DEX' && (k === 'Armor class' || k === 'Touch' || k === 'Flat-footed')) {
    const mod = defenseAbility(a)
    return Math.min(mod, k === 'Flat-footed' || deniesDex(a) ? 0 : restrictions(a).dex)
  }
  if (['Armor class', 'Touch', 'CMD'].includes(k) && deniesDex(a)) {
    if (p === 'DEX') return Math.min(0, abilityMod(a, p))
    if (p === 'Dodge') return Math.min(0, a.nums[partKey(k, p)] ?? 0)
  }
  if (p === 'Size') return sizeModifier(a, k).value
  if (p === '10' || p === '11') return Number(p)
  if (p === 'MSB') return stat(a, 'MSB')
  if (p === 'BAB') return bab(a)
  if (p === 'Divine Grace') return grace(a, k)
  if (
    p === 'Base' &&
    saves.includes(k) &&
    a.classes.some((c) => table(c) || c.choices?.[k] !== undefined)
  )
    return a.classes.reduce((n, c) => n + progression(c).saves[saves.indexOf(k)], 0)
  const cast = casting(a)
  if (p === 'Base' && k === 'MSB' && a.cardTraining?.casting && !cast.enabled) return a.cardTraining.hd
  if (p === 'CAM' && cast.basic) return 0
  if (
    p === 'PAM' &&
    a.cardTraining &&
    (a.cardTraining.cohort || a.cardTraining.practitioner !== undefined)
  ) {
    const ability = a.cardTraining.cohort?.practitioner ?? a.cardTraining.practitioner
    return ability ? abilityMod(a, ability) : 0
  }
  if (p === 'CAM' || (p === 'PAM' && a.classes.some(sharesCasting))) {
    const ab = castingAbility(a)
    if (ab) return abilityMod(a, ab)
    if (cast.enabled || a.details['Casting ability']) return 0
  }
  if (
    p === 'PAM' &&
    a.classes.some((c) => martialTraining(c) === 'Expert') &&
    !abilities.slice(3).includes(a.details['Practitioner ability'])
  )
    return 0
  if (p === 'PAM' && a.details['Practitioner ability'])
    return abilityMod(a, a.details['Practitioner ability'])
  if (p === 'Half level / BAB' && level(a)) return Math.floor(bab(a) / 2)
  if (cast.enabled) {
    if (p === 'Base' && k === 'MSB') return cast.msb
    if (p === 'Base' && k === 'Spell points') return cast.basic ? 1 : cast.levels
    if (p === 'Bonus' && k === 'Spell points')
      return (
        drawbackPoints(a) +
        (hedgeClass(a) ? hedge(a).sp : 0) +
        2 *
          a.features.filter(
            (f) => f.category === 'Feat' && f.name === 'Extra Spell Points' && featureActive(a, f),
          ).length
      )
    if (p === 'Half CL') return Math.floor(cast.cl / 2)
  }
  if (
    ['Armor', 'Shield'].includes(p) &&
    [...wornDefenses(a).items.values()].some((item) => item.type === p)
  )
    return 0
  if (abilities.includes(p)) return abilityMod(a, p)
  return a.nums[partKey(k, p)] ?? 0
}
export function calc(a: Actor, k: Stat): number {
  const value = parts[k].reduce((sum, p) => sum + component(a, k, p), bonus(a, k))
  return k === 'Spell points' && casting(a).enabled ? Math.max(1, value) : value
}
export const stat = (a: Actor, k: Stat) => a.overrides[k] ?? calc(a, k)
export const spent = (a: Actor, id: string) =>
  (a.budgets.some((b) => b.id === id && b.name === 'Feats') &&
  a.classes.some(
    (c) =>
      c.name === 'Incanter' && Object.keys(c.choices ?? {}).some((k) => k.startsWith('Bonus feat ')),
  )
    ? castingChoices(a).featGrants.filter((g) => g.source.startsWith('Incanter ')).length
    : 0) +
  a.features
    .filter((f) => !f.archived && (!f.choices?.Slot || featureActive(a, f)) && f.budget === id)
    .reduce((n, f) => n + selectionCost(a, f), 0) +
  a.spheres.filter(
    (s) =>
      s.origin &&
      hasSeparateSphereCost(s.name) &&
      (s.grantTradition === 'Casting tradition' && sphereActive(a, s) ? 'Magic' : s.origin) +
        ' talents' ===
        a.budgets.find((b) => b.id === id)?.name &&
      !grantedSpheres(a).includes(s.name),
  ).length
export function wikiLink(url: string) {
  try {
    const u = new URL(url)
    if (['https:', 'http:'].includes(u.protocol)) return u.href
  } catch {}
  return ''
}
export const blended = derived(calculateBlended)
function calculateBlended(a: Actor) {
  const total = a.classes.reduce((n, c) => n + progression(c).blended, 0)
  const used: Record<string, number> = {}
  let left = total
  for (const name of ['Magic talents', 'Combat talents']) {
    const b = a.budgets.find((b) => b.name === name)
    if (!b) continue
    const amount = Math.min(left, Math.max(0, spent(a, b.id) - baseEarned(a, b)))
    used[name] = amount
    left -= amount
  }
  return { total, left, used }
}
export function earned(a: Actor, b: Actor['budgets'][number]) {
  return baseEarned(a, b) + (blended(a).used[b.name] ?? 0)
}
export const currency = ['Platinum', 'Gold', 'Silver', 'Copper']
export const assets = ['Valuables', 'Loans owed to you', 'Debts', 'Other assets']
export function wealth(a: Actor) {
  const n = a.nums
  const money = currency.map((key) => n[key] || 0)
  const cash = round(money.reduce((v, c, i) => v + c * [1000, 100, 10, 1][i], 0) / 100)
  const goods = round(a.items.reduce((sum, i) => sum + i.qty * gear(i).value, 0))
  const net = round(
    assets.reduce((sum, key) => sum + (n[key] || 0) * (key === 'Debts' ? -1 : 1), cash + goods),
  )
  return { cash, goods, net, coins: money.reduce((sum, c) => sum + c, 0) }
}
export function effectiveGear(a: Actor, i: Gear) {
  const result = gear(i, effectiveSize(a), i.id ? lightenMode(a, i.id) : undefined)
  if (i.id)
    for (const e of a.conditions) {
      if (!running(e)) continue
      for (const m of e.modifiers) if ('itemId' in m && m.itemId === i.id) result.weight *= m.value
    }
  return result
}
export function weight(a: Actor, i: Actor['items'][number]) {
  const bag = a.containers.find((b) => b.id === i.container)
  return i.stored || bag?.stored ? 0 : round(i.qty * effectiveGear(a, i).weight * (bag?.factor ?? 1))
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
function customSize(a: Actor) {
  return customRace(a) && sizes.includes(a.details['Custom size']) ? a.details['Custom size'] : ''
}
function sizeSteps(a: Actor) {
  if (a.cardTraining?.skills) return 4 - a.cardTraining.skills.size
  return !a.ancestry && !customSize(a) && a.body === 'Manual' && !bonus(a, 'Size') ? 0 : 4 - sizeIndex(a)
}
export function sizeIndex(a: Actor) {
  if (a.cardTraining?.skills) return a.cardTraining.skills.size
  const size = sizes.findIndex(
    (s) => s.toLowerCase() === (a.ancestry?.size || customSize(a) || a.details.Size || '').toLowerCase(),
  )
  return Math.max(0, Math.min(sizes.length - 1, (size < 0 ? 4 : size) + bonus(a, 'Size')))
}
export const load = derived(calculateLoad)
function calculateLoad(a: Actor) {
  const n = a.nums
  const strength = abilityScore(a, 0)
  const pack = a.items.some((i) => equipped(a, i) && gear(i).carryingStr)
  const adjustment = (n['Carrying STR'] ?? 0) + bonus(a, 'Carrying STR') + (pack ? 1 : 0)
  const str = a.overrides.Strength ?? Math.max(0, strength + adjustment)
  const whole = Math.min(1000, Math.max(0, Math.floor(str)))
  const steps = Math.max(0, Math.floor(whole / 10) - 2)
  const base = heavy(whole - steps * 10)
  const autoSize = (
    bodyForm(a) === 'Biped'
      ? [0.125, 0.25, 0.5, 0.75, 1, 2, 4, 8, 16]
      : [0.25, 0.5, 0.75, 1, 1.5, 3, 6, 12, 24]
  )[sizeIndex(a)]
  const sizeFactor =
    !a.ancestry && !customSize(a) && !bonus(a, 'Size') && !bonus(a, 'Body')
      ? (n['Size factor'] ?? (a.body === 'Manual' ? 1 : autoSize))
      : autoSize
  const capacity = (n['Capacity factor'] ?? 1) * bonus(a, 'Capacity')
  const factor = sizeFactor * capacity
  const thresholds = limits.map(
    (key, i) =>
      a.overrides[key] ??
      round(
        Math.floor((base * (i + 1)) / 3) * 4 ** steps * factor +
          (n['Extra lb'] ?? 0) +
          bonus(a, 'Extra lb'),
      ),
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
