import type { Actor } from './model.ts'
import type { Gear } from './gear.ts'

// Curse of the Crimson Throne Player's Guide (2008). Page references use
// the printed numbers. Retain the original checks, including Jump and
// Gather Information, instead of granting a bonus to a whole merged skill.
export const crimsonThrone = 'Curse of the Crimson Throne'
export const guide = crimsonThrone + ' Player’s Guide'
type Feature = Actor['features'][number]
export function inactivePath(a: Actor, f: Feature) {
  return f.choices?.AdventurePath === crimsonThrone && a.optionalRules?.adventurePath !== crimsonThrone
}

type Benefit = {
  name: string
  target?: string
  value?: number
  skills?: string[]
  classes?: string[]
}
type Background = { page: string; hook: string; benefits: Benefit[] }
const backgrounds: Record<string, Background> = {
  'Drug Addict': {
    hook: 'You trace a shiver overdose back to Gaedren Lamm’s drug trade.',
    page: '15',
    benefits: [
      { name: 'Addicted Friend', skills: ['Knowledge (local)', 'Gather Information'], value: 2 },
      { name: 'Personal Addiction', target: 'Fortitude', value: 1 },
    ],
  },
  Framed: {
    hook: 'Lamm coerced a witness into making a false murder accusation. You want to clear a name.',
    page: '15',
    benefits: [
      { name: 'Family Honor', target: 'Skill: Bluff', value: 2 },
      { name: 'Dropout', target: 'Skill: Spellcraft', value: 2 },
    ],
  },
  'Love Lost': {
    hook: 'A stolen ring links Lamm to the murder of someone you loved.',
    page: '15',
    benefits: [
      { name: 'Orphaned', skills: ['Craft', 'Perform', 'Profession'], value: 2 },
      { name: 'Widowed', target: 'Skill: Intimidate', value: 2 },
    ],
  },
  'Missing Child': {
    hook: 'You suspect the child you’re searching for is among Lamm’s young pickpockets.',
    page: '15–16',
    benefits: [
      { name: 'Missing Sibling', classes: ['Gather Information', 'Sense Motive'] },
      { name: 'Missing Son or Daughter', target: 'Will', value: 1 },
    ],
  },
  'Unhappy Childhood': {
    hook: 'You survived working for Lamm as a child. Now you have a chance to confront him.',
    page: '16',
    benefits: [
      { name: 'Tortured', target: 'Reflex', value: 1 },
      { name: 'Religious', target: 'Concentration', value: 2 },
    ],
  },
}
export function background(name: string) {
  return Object.hasOwn(backgrounds, name) ? backgrounds[name] : undefined
}
export function benefitSkills(a: Actor, benefit?: Benefit) {
  const skills = benefit?.skills ?? []
  if (benefit?.name !== 'Orphaned') return skills
  const result = new Set(skills)
  for (const s of a.skills) {
    if (skills.some((n) => s.name.toLowerCase().startsWith(n.toLowerCase() + ' ('))) result.add(s.name)
  }
  return [...result]
}
export function benefitLabel(b: Benefit) {
  if (b.classes) return b.classes.join(' and ') + ' are class skills'
  return '+' + b.value + ' ' + (b.target?.replace(/^Skill: /, '') ?? 'to one skill')
}
export function backgroundEffect(a: Actor, name: string, choices: Record<string, string>) {
  if (a.optionalRules?.adventurePath !== crimsonThrone || choices.AdventurePath !== crimsonThrone) return
  const b = background(name)?.benefits.find((b) => b.name === choices.Benefit)
  if (!b) return
  let target = b.target
  if (b.skills) {
    if (!benefitSkills(a, b).includes(choices.Skill)) return
    target = 'Skill: ' + choices.Skill
  }
  if (target?.startsWith('Skill: ')) {
    const key = target.slice(7).toLowerCase()
    const row = a.skills.find((s) => s.name.toLowerCase() === key)
    if (row) target = 'Skill: ' + row.name
  }
  return { classes: b.classes ?? [], target, value: b.value }
}

type Feat = { name: string; page: number; requires: string; effect: string }
const feats: Feat[] = [
  {
    name: 'Acadamae Graduate',
    page: 11,
    requires: 'Specialist wizard 1+, conjuration not forbidden.',
    effect:
      'For a prepared arcane conjuration (summoning) spell taking longer than a standard action, shorten casting by one round (minimum one standard action). Make a Fortitude save against DC 15 + spell level or become fatigued.',
  },
  {
    name: 'Crossbow Mastery',
    page: 10,
    requires: 'DEX 15, Point Blank Shot, Rapid Reload, Rapid Shot.',
    effect:
      'Reload any crossbow as a free action and use your full attack rate. Reloading your Rapid Reload type no longer provokes. Eligible as a fighter bonus feat or in place of Manyshot for ranger improved combat style at level 6.',
  },
  {
    name: 'Harrowed',
    page: 14,
    requires: 'CHA 13, taken at level 1.',
    effect:
      '+2 Will against charm and compulsion. Once per day draw from your own Harrow deck. Add +2 to one d20 roll modified by that suit before the day ends, after rolling but before the result. Without cards roll 1d6 in order STR, CON, DEX, INT, WIS, CHA.',
  },
  {
    name: 'Sable Company Marine',
    page: 6,
    requires: 'Ranger 4+.',
    effect:
      'Gain a hippogriff as your animal companion. You gain +2 Ride while riding it. Within 20 ft. of you it gains +2 on saves against fear.',
  },
  {
    name: 'Shingle Runner',
    page: 6,
    requires: 'DEX 13, Acrobatic.',
    effect:
      '+2 Climb and Jump. Take 10 on Climb even when distracted. Reduce falling damage by one die, stacking with Jump and Tumble reductions.',
  },
]
function item(
  name: string,
  category: string,
  value: number,
  weight: number,
  note: string,
  stats?: Record<string, string>,
): Gear {
  return {
    name,
    category,
    value,
    weight,
    notes: note,
    stats: { ...stats, Source: guide + ' pp. 12–13' },
  }
}
function weapon(
  type: string,
  small: string,
  damage: string,
  critical: string,
  kind: string,
  range = '',
) {
  return {
    Type: type,
    'Small damage': small,
    Damage: damage,
    Critical: critical,
    'Damage type': kind,
    Range: range,
  }
}
const equipment: Gear[] = [
  item('Barbarian chew', 'Consumable', 15, 1, 'For one hour, barbarian rage lasts one extra round.'),
  item(
    'Doctor’s mask',
    'Worn item',
    50,
    2,
    'While worn, +1 circumstance on Fortitude saves against airborne toxins and scent effects. Public wear in Korvosa is restricted to healers and physicians.',
  ),
  item('Harrow deck', 'Gear', 100, 0, 'Varisian fortune-telling cards used with Harrowed.'),
  item('Perfume, common', 'Consumable', 1, 0, 'One dose of perfume or cologne.'),
  item(
    'Perfume, exotic',
    'Consumable',
    10,
    0,
    'One dose of perfume or cologne. +2 circumstance on Diplomacy checks for 24 hours. A typical vial holds 10 doses.',
  ),
  item('Scarf, pocketed', 'Worn item', 8, 0.5, '+4 Sleight of Hand to conceal objects on your body.'),
  item(
    'Scarf, reinforced',
    'Gear',
    10,
    1,
    '8 ft. of chain or manacles. Hardness 10, 4 HP, Strength DC 24 to burst.',
  ),
  item(
    'Varisian idol',
    'Consumable',
    50,
    0,
    'Extra material component for summon monster or summon nature’s ally. The summoned creature gains 2 HP per Hit Die.',
  ),
  item(
    'Starknife',
    'Weapon',
    24,
    3,
    'Stab or throw.',
    weapon('Martial light melee', '1d3', '1d4', '×3', 'P', '20 ft.'),
  ),
  item(
    'Klar',
    'Shield',
    12,
    6,
    'Off-hand martial blade, light for attack penalties. After attacking, suspend the shield bonus until your next action. Enhance blade and shield separately.',
    {
      ...weapon('Martial one-handed melee', '1d4', '1d6', '×2', 'S'),
      Blade: 'Klar',
      AC: '1',
      'Check penalty': '-1',
      'Spell failure': '5%',
    },
  ),
  item(
    'Earth breaker',
    'Weapon',
    40,
    14,
    'Shoanti hammer.',
    weapon('Martial two-handed melee', '1d10', '2d6', '×3', 'B'),
  ),
  item(
    'Sawtooth sabre',
    'Weapon',
    35,
    2,
    'Light with exotic proficiency. Otherwise wield as a longsword.',
    weapon('Exotic light melee', '1d6', '1d8', '19–20/×2', 'S'),
  ),
  item(
    'Scarf, bladed',
    'Weapon',
    12,
    2,
    'Reach 10 ft. or adjacent. Can trip. With proficiency, a successful grappler takes 1d4 slashing damage. Eligible for Weapon Finesse when sized for you.',
    {
      ...weapon('Exotic two-handed melee', '1d3', '1d6', '19–20/×2', 'S'),
      Finesse: 'Agile',
    },
  ),
  item(
    'Shoanti bola',
    'Weapon',
    15,
    2,
    'As bolas with lethal damage. Can serve as a bullroarer.',
    weapon('Exotic ranged', '1d3', '1d4', '×2', 'B and P', '10 ft.'),
  ),
  item('Hide shirt', 'Armor', 90, 25, 'Normal movement.', {
    Type: 'Light Armor',
    AC: '4',
    'Max DEX': '4',
    'Check penalty': '-3',
    'Spell failure': '20%',
  }),
]
const korvosa = { name: crimsonThrone, guide, backgrounds, feats, equipment }
export function adventurePath(a: Actor) {
  return a.optionalRules?.adventurePath === crimsonThrone ? korvosa : undefined
}
