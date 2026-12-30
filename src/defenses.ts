import { derived } from './derived.ts'
import { type Actor, type Stat, load, abilityMod, component, sizeModifier, signed } from './model.ts'
import { type Adjustment, equipped, running } from './effects.ts'
import { gearCategory, gear } from './gear.ts'
import { curseSource } from './innateCurse.ts'
import { grip, hands } from './hands.ts'
import { bab, featureActive, tradition } from './progression.ts'
import { automaticClassSkill, effectiveRanks } from './rules.ts'

// https://spheresofpower.wikidot.com/equipment-sphere
// https://spheresofpower.wikidot.com/shield
const equipment = [
  'Armored Defense',
  'Armored Deflection',
  'Armor Expert',
  'Shield Expert',
  'Tower Shield Mastery',
  'Magic Armor',
  'Unfettering Armor',
  'Unarmored Training',
  'Balanced Defense',
  'Force Redirection Technique',
  'Guarded Combatant',
  'Immovable Object',
]
const shields = ['Deflecting Shield', 'Tough Shield']
const names = new Map([...equipment, ...shields].map((name) => [name.toLowerCase(), name]))
const canonical = (name: string) => names.get(name.split(' [')[0].trim().toLowerCase())

// Keep the Equipment talent distinct from the Pathfinder trait of the same name.
// A manual modifier on a talent takes precedence for that target only.
export const defenseTalents = derived((a: Actor) => {
  const active = new Set<string>()
  const manual = new Set<string>()
  const granted = a.details['Martial tradition'] ? tradition(a, 'Combat')?.equipment : undefined
  for (const entry of granted ?? []) {
    const name = canonical(entry)
    if (name) active.add(name)
  }
  for (const f of a.features) {
    if (f.category !== 'Combat talent') continue
    const name = canonical(f.name)
    if (!name || !featureActive(a, f)) continue
    const linked = f.sphere && a.spheres.find((s) => s.id === f.sphere)
    if (linked && linked.name !== (shields.includes(name) ? 'Shield' : 'Equipment')) continue
    active.add(name)
    for (const m of f.modifiers) manual.add(name + ' / ' + m.target)
  }
  const applies = (name: string, target: string) =>
    active.has(name) && !manual.has(name + ' / ' + target)
  const attack = active.size ? bab(a) : 0
  const expert = Math.max(0, Math.floor(attack / 8))
  return {
    active,
    applies,
    attack,
    armorReduction: active.has('Armor Expert') ? expert : 0,
    shieldReduction: active.has('Shield Expert') ? expert : 0,
    tower: active.has('Tower Shield Mastery') ? 1 + Math.floor(attack / 5) : 0,
  }
})
type Item = Actor['items'][number]
type Entry = Adjustment & { source: string }
export function towerShield(item: Item) {
  return /\btower\b/i.test(item.name + ' ' + item.stats.Type)
}

// Combine an enhancement attached to a suit or shield with that item's AC.
// A spell or unrelated magic item's armor bonus is never worn armor.
export const wornDefenses = derived((a: Actor) => {
  const talents = defenseTalents(a)
  const items = new Map<string, { type: 'Shield' | 'Armor'; value: number; source: string }>()
  let armor = 0,
    shield = 0,
    enhancement = 0,
    armored = false,
    heavy = false
  for (const item of a.items) {
    if (!equipped(a, item)) continue
    const type = gearCategory(item)
    if (type !== 'Armor' && type !== 'Shield') continue
    if (type === 'Armor') {
      armored = true
      if (talents.active.has('Immovable Object') && /heavy/i.test(gear(item).stats.Type)) heavy = true
    }
    // Custom suits can specify the same armor bonus via an equipped modifier.
    // Use the highest of the typed bonuses, just as the AC total does.
    const mods = item.modifiers.filter((m) => m.target === 'Armor class' && m.value > 0)
    const stat = Number(item.stats.AC)
    const base = Math.max(
      item.stats.AC && Number.isFinite(stat) ? stat : -Infinity,
      ...mods.filter((m) => m.type === type).map((m) => m.value),
    )
    if (!Number.isFinite(base)) continue
    const suspended = item.stats.Blade === 'Klar' && item.stats['Shield suspended'] === 'yes'
    const bonus = Math.max(0, ...mods.filter((m) => m.type === 'Enhancement').map((m) => m.value))
    const expert = type + ' Expert'
    const improved = talents.applies(expert, 'Armor class')
    const broken = type === 'Shield' && curseSource(a)?.name === 'Wrecker' && grip(a, item).used > 0
    const full = suspended ? 0 : base + bonus + Number(improved)
    const value = broken ? Math.floor(full / 2) : full
    const source = [
      item.name || type,
      broken ? 'Wrecker' : '',
      bonus ? '+' + bonus + ' enhancement' : '',
      improved ? expert : '',
    ]
      .filter(Boolean)
      .join(' · ')
    items.set(item.id, { type, value, source })
    if (type === 'Shield') shield = Math.max(shield, value)
    else {
      armor = Math.max(armor, value)
      enhancement = Math.max(enhancement, bonus)
    }
  }
  // The minimum belongs to the BAB ceiling. Half of worn armor still rounds down.
  const cap = Math.max(1, Math.floor(talents.attack / 3))
  const half = Math.floor(armor / 2)
  return {
    items,
    armor,
    shield,
    armored,
    heavy,
    enhancement,
    cap,
    half,
    armoredBonus: Math.min(half, cap),
  }
})

function balancedWeapon(a: Actor) {
  const held = hands(a)
  if (held.used !== 1 || held.over) return false
  const weapon = held.held.find((i) => i.used === 1)
  const item = a.items.find((i) => i.id === weapon?.id)
  return !!item && gearCategory(item) === 'Weapon' && /\b(light|one[- ]handed)\b/i.test(item.stats.Type)
}
export const defenseEffects = derived((a: Actor) => {
  const { active, applies, attack } = defenseTalents(a)
  const entries: Entry[] = []
  if (!active.size) return entries
  const { armoredBonus, shield, enhancement } = wornDefenses(a)
  function apply(source: string, target: string, type: Adjustment['type'], value: number) {
    if (value > 0 && applies(source, target)) entries.push({ source, target, type, value })
  }
  apply('Armored Deflection', 'Touch', 'Circumstance', armoredBonus)
  apply('Armored Defense', 'CMD', 'Circumstance', armoredBonus)
  apply('Deflecting Shield', 'Touch', 'Shield', shield)
  apply('Tough Shield', 'CMD', 'Shield', shield)
  apply('Magic Armor', 'Armor class', 'Deflection', enhancement)
  if (
    active.has('Balanced Defense') &&
    a.details['Suspend Balanced Defense'] !== 'yes' &&
    balancedWeapon(a)
  )
    apply('Balanced Defense', 'Armor class', 'Shield', 1 + Math.floor(attack / 4))
  return entries
})

function classRanks(a: Actor, skill: string) {
  const row = a.skills.find((s) => s.name.toLowerCase() === skill.toLowerCase())
  if (!row?.classSkill && !automaticClassSkill(a, skill)) return undefined
  return effectiveRanks(a, skill)
}
export const trainingOptions = derived((a: Actor) => {
  const { active, attack } = defenseTalents(a)
  const options = (name: string, skills: string[]) => {
    if (!active.has(name)) return []
    const choices = [{ name: 'BAB', value: attack }]
    for (const skill of skills) {
      const ranks = classRanks(a, skill)
      if (ranks !== undefined) choices.push({ name: skill, value: ranks })
    }
    return choices
  }
  const unarmored = options('Unarmored Training', ['Acrobatics'])
  const force = options('Force Redirection Technique', ['Climb', 'Swim'])
  const scale = (name: string, choices: typeof force) =>
    choices.find((c) => c.name === a.details[name]) ?? { name: 'BAB', value: attack }
  const trainingBasis = scale('Unarmored Training scaling', unarmored)
  const forceBasis = scale('Force Redirection scaling', force)
  return {
    unarmored,
    force,
    trainingBasis: trainingBasis.name,
    forceBasis: forceBasis.name,
    training: 3 + Math.floor(trainingBasis.value / 3),
    cap: 3 + Math.floor(forceBasis.value / 2),
  }
})
export const unarmoredTraining = derived((a: Actor) => {
  if (!defenseTalents(a).applies('Unarmored Training', 'Armor class')) return 0
  if (
    wornDefenses(a).armored ||
    a.details['Suspend Unarmored Training'] === 'yes' ||
    a.conditions.some((c) => running(c) && /^(helpless|immobilized)$/i.test(c.name.trim())) ||
    load(a).category !== 'Light'
  )
    return 0
  return trainingOptions(a).training
})
export function redirected(a: Actor) {
  return (
    a.details['Force Redirection Technique'] === 'STR' &&
    defenseTalents(a).active.has('Force Redirection Technique')
  )
}
export function defenseAbility(a: Actor) {
  return redirected(a) ? Math.min(abilityMod(a, 'STR'), trainingOptions(a).cap) : abilityMod(a, 'DEX')
}

export function partText(a: Actor, stat: Stat, part: string) {
  if (part === '10' || part === '11') return part
  if (part === 'Size') {
    const { source, value } = sizeModifier(a, stat)
    return source + ' ' + signed(value)
  }
  const label =
    part === 'DEX' && ['Armor class', 'Touch', 'Flat-footed'].includes(stat) && redirected(a)
      ? 'STR'
      : part
  return label + ' ' + component(a, stat, part)
}

// A compact rules readout for Combat, print and the static API. Conditional
// maneuver bonuses belong here, never in the unconditional CMD total.
export const defensiveReport = derived((a: Actor) => {
  const { active, applies, attack, tower } = defenseTalents(a)
  if (!active.size) return null
  const { armor, shield, half, cap, armoredBonus, heavy, enhancement } = wornDefenses(a)
  const scaling = trainingOptions(a)
  const notes: string[] = []
  const everyFour = 1 + Math.floor(attack / 4)
  if (active.has('Armored Deflection') || active.has('Armored Defense')) {
    notes.push(
      'Worn armor +' + armor + ' · half rounded down ' + half + ' · BAB +' + attack + ' · cap +' + cap,
    )
    for (const [name, target] of [
      ['Armored Deflection', 'Touch'],
      ['Armored Defense', 'CMD'],
    ]) {
      if (active.has(name))
        notes.push(
          name +
            ' · ' +
            (applies(name, target) ? '+' + armoredBonus : 'manual') +
            ' to ' +
            (target === 'Touch' ? 'Touch AC' : target),
        )
    }
  }
  for (const kind of ['Armor', 'Shield']) {
    if (active.has(kind + ' Expert')) {
      const n = Math.floor(attack / 8)
      notes.push(
        kind +
          ' Expert · +1 to the ' +
          kind.toLowerCase() +
          ' bonus. ' +
          (n ? 'Reduce its check penalty by ' + n + '.' : 'Check penalty reduction starts at BAB +8.'),
      )
    }
  }
  if (tower)
    notes.push(
      'Tower Shield Mastery · +' +
        tower +
        ' max DEX and ' +
        tower +
        ' less check penalty with a tower shield.',
    )
  if (active.has('Unfettering Armor'))
    notes.push(
      'Unfettering Armor · normal speed in medium' +
        (attack >= 7 ? ' and heavy' : '') +
        ' armor. Load still applies.',
    )
  if (active.has('Magic Armor'))
    notes.push(
      'Magic Armor · +' + enhancement + ' deflection from the worn suit’s AC enhancement modifier.',
    )
  if (active.has('Deflecting Shield'))
    notes.push('Deflecting Shield · shield bonus to Touch AC +' + shield)
  if (active.has('Tough Shield')) notes.push('Tough Shield · shield bonus to CMD +' + shield)
  if (active.has('Guarded Combatant'))
    notes.push(
      'Guarded Combatant · +' +
        everyFour +
        ' competence to CMD against disarm and sunder only. Use the better of this or the matching Improved or Greater feat bonus.',
    )
  if (active.has('Immovable Object'))
    notes.push(
      'Immovable Object · +' +
        everyFour +
        ' competence to CMD against bull rush, drag and reposition only.' +
        (heavy ? '' : ' Requires heavy armor.'),
    )
  if (active.has('Balanced Defense'))
    notes.push(
      'Balanced Defense · +' +
        everyFour +
        ' shield AC with a light or one-handed weapon and other hands empty.' +
        (balancedWeapon(a) && !a.details['Suspend Balanced Defense'] ? '' : ' Inactive.'),
    )
  if (active.has('Unarmored Training'))
    notes.push(
      'Unarmored Training · +' +
        unarmoredTraining(a) +
        ' armor to AC, Touch and Flat-footed. Requires no armor and a light load.',
    )
  if (active.has('Force Redirection Technique'))
    notes.push(
      'Force Redirection Technique · ' +
        (redirected(a) ? 'STR' : 'DEX') +
        ' to AC. STR cap +' +
        scaling.cap +
        ' before armor and load limits.',
    )
  return { talents: [...active], bab: attack, armor, shield, half, cap, armoredBonus, scaling, notes }
})
