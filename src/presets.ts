import type { Adjustment } from './effects.ts'
import { other, spheres } from './raceData.ts'
export const sizes = [
  'Fine',
  'Diminutive',
  'Tiny',
  'Small',
  'Medium',
  'Large',
  'Huge',
  'Gargantuan',
  'Colossal',
]
const core = ['Human', 'Elf', 'Dwarf', 'Gnome', 'Halfling', 'Half-Elf', 'Half-Orc'] as const
const extra = { ...other, ...spheres }
export const raceGroups = {
  'PF1e core': core,
  'PF1e other': Object.keys(other),
  Spheres: Object.keys(spheres),
}
export const races = [...core, ...(Object.keys(extra) as (keyof typeof extra)[])] as const
export type Race = (typeof races)[number]
export function racialChoices(name: string): readonly string[] {
  if (name === 'Primitive Human') return ['STR', 'DEX', 'CON']
  return ['Human', 'Half-Elf', 'Half-Orc', 'Created'].includes(name)
    ? ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA']
    : []
}
export const alignments = [
  'Lawful Good',
  'Neutral Good',
  'Chaotic Good',
  'Lawful Neutral',
  'Neutral',
  'Chaotic Neutral',
  'Lawful Evil',
  'Neutral Evil',
  'Chaotic Evil',
]
export const deities = [
  'None',
  'Abadar',
  'Asmodeus',
  'Calistria',
  'Cayden Cailean',
  'Desna',
  'Erastil',
  'Gorum',
  'Gozreh',
  'Iomedae',
  'Irori',
  'Lamashtu',
  'Nethys',
  'Norgorber',
  'Pharasma',
  'Rovagug',
  'Sarenrae',
  'Shelyn',
  'Torag',
  'Urgathoa',
  'Zon-Kuthon',
]
export const languages = [
  'Common',
  'Abyssal',
  'Aklo',
  'Aquan',
  'Auran',
  'Celestial',
  'Draconic',
  'Druidic',
  'Dwarven',
  'Elven',
  'Giant',
  'Gnome',
  'Goblin',
  'Gnoll',
  'Halfling',
  'Ignan',
  'Infernal',
  'Orc',
  'Sylvan',
  'Terran',
  'Undercommon',
]
export function preset(name: Race, choice: string) {
  const modifiers: Adjustment[] = []
  function grant(target: string, value = 2) {
    modifiers.push({ target, value, type: 'Racial' })
  }
  const choices = racialChoices(name)
  if (choices.length) {
    if (!choices.includes(choice)) throw new Error('Invalid racial ability choice')
    grant(choice)
  }
  if (Object.hasOwn(extra, name)) {
    const { scores, tongues, size, senses, speed } = extra[name as keyof typeof extra]
    for (const [target, value] of Object.entries(scores)) grant(target, value)
    if (name === 'Primitive Human')
      for (const skill of ['Climb', 'Survival', 'Swim']) grant('Skill: ' + skill)
    return { name, modifiers, tongues: [...tongues], size, senses, speed }
  }
  const small = name === 'Gnome' || name === 'Halfling'
  const tongues = ['Common']
  let senses = ''
  switch (name) {
    case 'Elf':
      grant('DEX')
      grant('INT')
      grant('CON', -2)
      break
    case 'Dwarf':
      grant('CON')
      grant('WIS')
      grant('CHA', -2)
      tongues.push('Dwarven')
      break
    case 'Gnome':
      grant('CON')
      grant('CHA')
      grant('STR', -2)
      tongues.push('Gnome', 'Sylvan')
      break
    case 'Halfling':
      grant('DEX')
      grant('CHA')
      grant('STR', -2)
      tongues.push('Halfling')
      grant('Skill: Acrobatics')
      grant('Skill: Climb')
      for (const save of ['Fortitude', 'Reflex', 'Will']) grant(save, 1)
      break
    case 'Half-Orc':
      tongues.push('Orc')
      grant('Skill: Intimidate')
  }
  if (['Elf', 'Half-Elf'].includes(name)) tongues.push('Elven')
  if (['Elf', 'Half-Elf', 'Gnome', 'Halfling'].includes(name)) grant('Skill: Perception')
  if (['Elf', 'Half-Elf', 'Gnome'].includes(name)) senses = 'Low-light vision'
  if (['Dwarf', 'Half-Orc'].includes(name)) senses = 'Darkvision 60 ft'
  return {
    name,
    modifiers,
    tongues,
    senses,
    size: small ? 'Small' : 'Medium',
    speed: small || name === 'Dwarf' ? 20 : 30,
  }
}
