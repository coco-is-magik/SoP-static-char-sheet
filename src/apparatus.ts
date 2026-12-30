// Talent-based item creation, Item Base Powers and Craft Apparatus.
// The item tables set the starting duration, even when the sphere's ordinary
// casting duration is different. Imbued Spell waives the minimum CL.
import { z } from 'zod'
import type { Adjustment } from './effects.ts'
import spheres from './spheresData.json' with { type: 'json' }
import examples from './apparatusExamples.json' with { type: 'json' }

const wiki = 'https://spheresofpower.wikidot.com/'
const items = wiki + 'magical-items#toc'
export const apparatusLinks = {
  craft: items + 115,
  complexity: items + 15,
  powers: items + 17,
  examples: wiki + 'apparatuses',
}
export const apparatusExamples = Object.keys(examples)
export function exampleUrl(name: string) {
  return Object.hasOwn(examples, name)
    ? apparatusLinks.examples + '#toc' + examples[name as keyof typeof examples]
    : undefined
}

export const apparatusSchema = z.strictObject({
  power: z.string().min(1),
  choices: z.array(z.string()).default([]),
  increase: z.int().nonnegative().max(30).default(0),
  personal: z.boolean().default(false),
  talents: z
    .array(
      z.strictObject({
        name: z.string().min(1),
        advanced: z.boolean().default(false),
        spellPoints: z.int().nonnegative().default(0),
      }),
    )
    .default([]),
  adjustment: z.int().default(0),
  reason: z.string().default(''),
})
export type Apparatus = z.infer<typeof apparatusSchema>
type Sphere = keyof typeof spheres
type Power = {
  sphere: Sphere
  name: string
  // Initial duration in the item power table. Continual uses the Life exception.
  duration: 'rounds' | 'minutes' | 'continual'
  range: 'personal' | 'touch' | 'close'
  extra?: number
  effectToc?: number
  field?: string
  options?: string[]
  increase?: string
  binaryIncrease?: boolean
  includedTalent?: string
  help: string
}
const anchors: Partial<Record<Sphere, number>> = {
  Alteration: 18,
  Bear: 19,
  Blood: 20,
  Conjuration: 21,
  Creation: 22,
  Dark: 23,
  Death: 24,
  Destruction: 25,
  Divination: 26,
  Enhancement: 27,
  'Fallen Fey': 28,
  Fate: 29,
  Illusion: 30,
  Life: 31,
  Light: 32,
  Mana: 33,
  Mind: 34,
  Nature: 35,
  Protection: 36,
  Technomancy: 37,
  Telekinesis: 38,
  Time: 39,
  War: 40,
  Warp: 41,
  Weather: 42,
}
const energies = ['Acid', 'Cold', 'Electricity', 'Fire', 'Sonic']
const saves = ['Fortitude', 'Reflex', 'Will']
const terrains = [
  'Cold',
  'Desert',
  'Forest',
  'Jungle',
  'Mountain',
  'Plains',
  'Planes',
  'Swamp',
  'Underground',
  'Urban',
  'Water',
]
const traits = [
  'Darkvision 60 ft',
  'Low-light vision',
  'Two claws',
  'Bite',
  'Gore',
  'Two slams',
  'Two pincers',
  'Cosmetic change',
]
const conditions = [
  'Battered',
  'Dazzled',
  'Fatigued',
  'Shaken',
  'Sickened',
  'Staggered',
  'Other eligible effect',
]
const powers: Power[] = []
function base(
  sphere: Sphere,
  duration: Power['duration'] = 'rounds',
  range: Power['range'] = 'personal',
) {
  return (name: string, help: string, more: Partial<Power> = {}) =>
    powers.push({ name, sphere, duration, range, help, ...more })
}
const protect = base('Protection', 'minutes')
protect('Deflection', 'The basic aegis gives a deflection bonus to AC, including touch AC.', {
  effectToc: 1,
})
protect('Armored Magic', 'Choose one barrier. It also protects against incorporeal attacks.', {
  extra: 1,
  effectToc: 31,
  field: 'Barrier',
  options: ['Armor', 'Shield'],
})
protect('Resistance', 'Gain a resistance bonus on all three saving throws.', { extra: 1, effectToc: 60 })
protect('Energy Resistance', 'Choose one energy type for the aegis.', {
  extra: 1,
  effectToc: 36,
  field: 'Energy type',
  options: energies,
})
base('Protection')(
  'Barrier ward',
  'A stationary barrier centered on you when created. Check movement with your GM.',
  { effectToc: 3 },
)
const sense = base('Divination', 'minutes')
sense('Read Magic', 'Decipher magical writing. Reading does not normally activate it.', {
  effectToc: 26,
})
sense(
  'Battlefield Sense',
  'Prevent flanking except by creatures with at least four more rogue levels than your CL.',
  { effectToc: 55, extra: 1 },
)
sense('Foreshadow', 'Avoid being flat-footed in the surprise round or before your first turn.', {
  effectToc: 59,
  extra: 1,
})
sense('Prescience', 'Gain insight on attacks. See the sense rules for the optional discharge.', {
  effectToc: 63,
  extra: 1,
})
sense('Sense Magic', 'Sense magic auras within close range.', { effectToc: 67, extra: 2 })
const enhance = base('Enhancement', 'rounds', 'touch')
enhance(
  'Energize Body',
  'Carrying capacity doubles and the multiplier increases by 1 every 5 caster levels.',
  {
    extra: 1,
    effectToc: 21,
    includedTalent: 'Energize Body (enhance)',
    increase: 'Fully suppress exhaustion',
    binaryIncrease: true,
  },
)
enhance('Physical Enhancement', 'Enhance one physical ability.', {
  extra: 1,
  effectToc: 30,
  field: 'Ability',
  options: ['STR', 'DEX', 'CON'],
})
enhance('Mental Enhancement', 'Enhance one mental ability.', {
  extra: 1,
  effectToc: 29,
  field: 'Ability',
  options: ['INT', 'WIS', 'CHA'],
})
enhance('Staunch Resistance', 'Improve one saving throw.', {
  extra: 1,
  effectToc: 34,
  field: 'Saving throw',
  options: saves,
})
enhance(
  'Alter Movement · land speed',
  'Increase land speed. Apply the conditional skill bonus only when using that movement.',
  { extra: 1, effectToc: 15 },
)
const life = base('Life', 'continual', 'touch')
life(
  'Continual cure',
  'Fast healing replaces the instantaneous cure. Each additional point adds 1 fast healing.',
  { effectToc: 0, increase: 'Extra fast healing' },
)
life(
  'Continual restore',
  'One immunity per point above the base, plus the first immunity. Exclude effects requiring a magic skill check or unaffected by Life. Record other eligible effects in Boon notes.',
  { effectToc: 2, field: 'Immunity', options: conditions, increase: 'Extra immunities' },
)
base('Time')(
  'Haste',
  'Increase attack, dodge AC, Reflex and land speed. Apply the same enhancement to other existing movement modes.',
  { effectToc: 1 },
)
base('Time')('Slow', 'Halve movement speeds (minimum 5 ft). Check overlapping Haste effects.', {
  effectToc: 2,
})
base('Alteration')(
  'Blank Transformation',
  'Choose fixed basic traits. Check limb requirements and record natural attacks separately.',
  { effectToc: 1, field: 'Trait', options: traits, increase: 'Extra traits' },
)
base('Bear', 'minutes')('Bear spirit', 'Apply the base Bear spirit to yourself.')
base('Blood', 'rounds', 'touch')('Blood control', 'Use one base blood control effect.', {
  field: 'Blood control',
  options: ['Bleed', 'Coagulate'],
})
base('Conjuration')(
  'Summon companion',
  'Summon into an adjacent space without a free form talent. Check with the GM how to apply this to your body. Use the Conjuration item rules for duration discounts.',
)
base('Creation')(
  'Create object',
  'Create an object in an adjacent space. Confirm the object and its connection to your body with the GM.',
)
base('Dark')('Darkness', 'Create darkness centered on you.')
base('Dark')('Darkvision', 'The meld grants darkvision 60 ft or extends existing darkvision by 30 ft.', {
  effectToc: 3,
})
base(
  'Death',
  'rounds',
  'touch',
)(
  'Reanimate',
  'Reanimate a corpse of up to one HD per CL. Requires a suitable target and GM review for Imbued Spell.',
)
base('Fallen Fey', 'minutes')(
  'Nature-Connection',
  'Fey-link with one terrain. For Planes, specify the plane in Boon notes.',
  { effectToc: 2, field: 'Terrain', options: terrains },
)
base('Fate')(
  'Serendipity',
  'Allies in a 20 ft burst gain +1 luck on attacks, skill checks, ability checks and saves. Apply to affected allies as appropriate.',
  { effectToc: 1 },
)
base(
  'Illusion',
  'rounds',
  'touch',
)(
  'Silent figment',
  'Create a silent visual illusion in an adjacent space. Confirm how it attaches to your body.',
)
base('Light', 'minutes')('Bright glow', 'Produce bright light as the Light sphere.', { effectToc: 0 })
base('Light', 'minutes')('Lesser Light', 'Glow with normal light only.', { effectToc: 0, extra: -1 })
base('Light', 'minutes')(
  'Telescope',
  'A lens improves sight-based Perception and reduces distance penalties.',
  { extra: 1, effectToc: 3 },
)
base('Nature')(
  'Geomancing',
  'Choose a basic geomancing effect centered on you. You are subject to it too.',
  { field: 'Package', options: ['Air', 'Earth', 'Fire', 'Metal', 'Plant', 'Water'] },
)
base(
  'Technomancy',
  'rounds',
  'close',
)(
  'Sprite',
  'Place a sprite in the target with Boost, Drain, Interfere and Transfer. Check the technology requirements.',
)
base('Telekinesis')(
  'Sustained force',
  'Move the target as Sustained Force allows. Check size and movement limits.',
)
base('War')('Totem', 'The base totem covers a stationary 50 ft area centered on you when created.')
base('Weather')(
  'Weather severity',
  'Change one weather category in a close-range burst. Record the category in Boon notes.',
)
export const apparatusPowers = powers.map((p) => ({
  ...p,
  powerUrl: items + anchors[p.sphere],
  effectUrl: spheres[p.sphere].url + (p.effectToc === undefined ? '' : '#toc' + p.effectToc),
  initial: (p.duration === 'continual' ? 6 : p.duration === 'minutes' ? 5 : 7) + (p.extra ?? 0),
}))
export const apparatusPower = (name: string) => apparatusPowers.find((p) => p.name === name)
export function sphereTalents(sphere: Sphere) {
  return spheres[sphere].talents as Record<string, string>
}
export function choiceCount(p: Power, cl: number, increase: number) {
  return !p.field
    ? 0
    : p.name === 'Blank Transformation'
      ? 1 + Math.floor(cl / 5) + increase
      : p.name === 'Continual restore'
        ? 1 + increase
        : 1
}

// Use the same typed multiplier for a timed casting and the constant boon.
export function energizeBodyCapacity(cl: number): Adjustment {
  return { target: 'Capacity', value: 2 + Math.floor(cl / 5), type: 'Enhancement' }
}

// Derive the label, complexity and typed changes together. Nothing is written
// into the user's manual modifiers, even on a level change or a reload.
export function calculateApparatus(input: Apparatus, cl: number) {
  const p = apparatusPower(input.power)
  if (!p) return
  const modifiers: Adjustment[] = []
  const add = (target: string, value: number, type: Adjustment['type'] = 'Untyped') =>
    modifiers.push({ target, value, type })
  const extra = p.increase ? input.increase : 0
  const count = choiceCount(p, cl, extra)
  const choices = Array.from({ length: count }, (_, i) => input.choices[i] || '')
  const [pick] = choices
  let issue = ''
  if (p.binaryIncrease && extra > 1) issue = p.increase + ' can only be selected once'
  if (choices.some((n) => !p.options?.includes(n)))
    issue = 'Choose ' + (p.field ?? 'an option') + ' for ' + p.name
  if (
    p.name === 'Continual restore' &&
    choices.some((n, i) => n && n !== 'Other eligible effect' && choices.indexOf(n) !== i)
  )
    issue = 'Choose different immunities'
  const parts = [{ label: 'Base', value: p.duration === 'continual' ? 6 : 1 }]
  if (p.duration !== 'continual')
    parts.push({ label: p.duration + ' → hours', value: p.duration === 'minutes' ? 4 : 6 })
  if (p.extra)
    parts.push({ label: p.sphere === 'Divination' ? 'Sense cost' : 'Power change', value: p.extra })
  if (extra) parts.push({ label: p.increase!, value: extra })
  if (input.personal && p.range !== 'personal')
    parts.push({ label: p.range + ' → personal', value: p.range === 'close' ? -2 : -1 })
  const catalog = sphereTalents(p.sphere)
  const talents = input.talents.map((t) => {
    const url = Object.hasOwn(catalog, t.name) ? spheres[p.sphere].url + '#' + catalog[t.name] : ''
    if (t.name === p.includedTalent) issue = t.name + ' is already included in the power'
    if (!url) issue = 'Choose a talent from ' + p.sphere
    const cost = (t.advanced ? 2 : 1) + t.spellPoints
    parts.push({ label: t.name, value: cost })
    return { name: t.name, url, cost }
  })
  if (input.adjustment) {
    parts.push({ label: 'GM adjustment', value: input.adjustment })
    if (!input.reason.trim()) issue = 'Describe the complexity adjustment'
  }
  const complexity = Math.max(
    1,
    parts.reduce((n, part) => n + part.value, 0),
  )
  const fifth = Math.floor(cl / 5),
    tenth = Math.floor(cl / 10)
  let detail = p.help
  if (!issue)
    switch (p.name) {
      case 'Deflection':
        add('Armor class', 1 + fifth, 'Deflection')
        break
      case 'Armored Magic':
        add('Armor class', (pick === 'Armor' ? 3 : 1) + fifth, pick === 'Armor' ? 'Armor' : 'Shield')
        break
      case 'Resistance':
        for (const s of saves) add(s, 1 + Math.floor(cl / 4), 'Resistance')
        break
      case 'Energy Resistance':
        detail = pick + ' resistance ' + (10 + cl) + '.'
        break
      case 'Energize Body': {
        const capacity = energizeBodyCapacity(cl)
        modifiers.push(capacity)
        detail =
          'Carrying capacity ×' +
          capacity.value +
          '. Add ' +
          cl +
          ' to CON only for time spent running or holding your breath before checks. ' +
          (extra
            ? 'Suppress fatigue and exhaustion.'
            : 'Suppress fatigue and reduce exhaustion to fatigue.') +
          ' Both conditions still count for further fatigue or exhaustion. A sleeping target wakes immediately.'
        break
      }
      case 'Physical Enhancement':
      case 'Mental Enhancement':
        add(pick, 2 + 2 * Math.floor(cl / 7), 'Enhancement')
        break
      case 'Staunch Resistance':
        add(pick, 2 + fifth)
        break
      case 'Alter Movement · land speed':
        add('Speed', 10 * (1 + fifth), 'Enhancement')
        detail =
          '+' +
          (2 + 2 * fifth) +
          ' enhancement on Acrobatics, Climb, Fly or Swim checks when using that speed.'
        break
      case 'Haste':
        add('Speed', 10 * (1 + fifth), 'Enhancement')
        add('Attack', 1 + tenth)
        add('Armor class', 1 + tenth, 'Dodge')
        add('Reflex', 1 + tenth, 'Dodge')
        break
      case 'Slow':
        for (const target of ['Attack', 'Armor class', 'Touch', 'Flat-footed', 'Reflex'])
          add(target, -1 - tenth)
        break
      case 'Foreshadow':
        add('Armor class', 1 + tenth, 'Dodge')
        add('Reflex', 2 + tenth)
        add('Initiative', 2 + tenth)
        break
      case 'Prescience':
        add('Attack', 1 + tenth, 'Insight')
        break
      case 'Nature-Connection':
        detail =
          'In this terrain, +' +
          (1 + fifth) +
          ' to initiative, Knowledge (geography), Survival, Stealth and Perception.'
        break
      case 'Telescope':
        detail =
          '+' +
          (2 + fifth) +
          ' circumstance to sight-based Perception. Increase distance increments by ' +
          cl * 10 +
          ' ft.'
        break
      case 'Darkness':
        detail = 'Darkness in a ' + (10 + 5 * Math.floor(cl / 2)) + ' ft radius centered on you.'
        break
      case 'Continual cure':
        detail = 'Fast healing ' + (1 + extra) + '.'
        break
      case 'Continual restore':
        detail = 'Immune to ' + choices.join(', ') + '.'
        break
    }
  const label = [p.name, ...choices.filter(Boolean), ...talents.map((t) => t.name)].join(' · ')
  return {
    power: p.name,
    label,
    complexity,
    parts,
    modifiers,
    issue,
    detail,
    talents,
    sphere: p.sphere,
    powerUrl: p.powerUrl,
    effectUrl: p.effectUrl,
  }
}
