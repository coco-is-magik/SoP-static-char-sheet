import type { Actor } from './model.ts'
import { eligibleTraps } from './kobold.ts'
import { koboldSpheres, koboldChoices, scaleEnergy, blasts } from './kobold.ts'
import { derived } from './derived.ts'
import base from './racialBase.json' with { type: 'json' }
import replacements from './alternates.json' with { type: 'json' }
import { dwarfOptions, duergarBase, duergarOptions } from './dwarven.ts'
import { ratHeritages, ratfolk, hasRecipes } from './ratfolk.ts'

// The ordered list on the character is the only saved source of replacements.
// Resolve it before computing bonuses or training to avoid circular dependencies.
const lists: Record<string, Record<string, string[]>> = {
  ...replacements,
  Kobold: { ...replacements.Kobold, ...koboldSpheres },
  Dwarf: dwarfOptions,
  Duergar: duergarOptions,
}
const basics: Record<string, string[]> = { ...base, Duergar: duergarBase }
for (const [name, rules] of Object.entries(ratHeritages)) {
  lists[name] = rules.options
  basics[name] = rules.abilities
}
export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
export function alternates(a: Actor) {
  const name = a.ancestry?.name ?? ''
  if (ratfolk(name) && ['Leadership', 'Cohort', 'Follower'].includes(a.details.Source)) {
    const options = { ...lists[name] }
    delete options['Familial Ties']
    return options
  }
  return Object.hasOwn(lists, name) ? lists[name] : {}
}
export const ancestryState = derived((a: Actor) => {
  const race = a.ancestry?.name ?? ''
  const index = alternates(a)
  const rows = Object.hasOwn(basics, race) ? [...basics[race]] : []
  const used = new Map<string, string>()
  const active: string[] = [],
    inactive: string[] = []
  for (const n of a.ancestry?.alternate ?? []) {
    const cost = Object.hasOwn(index, n) ? index[n] : []
    if (!cost.length || cost.some((k) => used.has(norm(k)))) {
      inactive.push(n)
      continue
    }
    active.push(n)
    for (const k of cost) {
      used.set(norm(k), n)
      if (!rows.some((r) => norm(r) === norm(k))) rows.push(k)
    }
  }
  return {
    race,
    active,
    inactive,
    used,
    rows: rows.map((name) => ({ name, replacedBy: used.get(norm(name)) })),
  }
})
export function activeAlternates(a: Actor) {
  return a.ancestry?.alternate?.length ? ancestryState(a).active : []
}
export function replaced(a: Actor, name: string) {
  return !!a.ancestry?.alternate?.length && ancestryState(a).used.has(norm(name))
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
const choices: Record<string, Record<string, string[]>> = {
  ...koboldChoices,
  Gourmand: {
    Entree: ['Fish', 'Fowl', 'Mycoprotein', 'Red Meat'],
    Flavor: ['Salty', 'Savory', 'Sour', 'Spicy', 'Sweet'],
  },
  Cruel: { Sphere: ['Bluster', 'Gladiator'] },
  Mindbender: { Sphere: ['Illusion', 'Mind'] },
  'Duergar Weapon Training': { Training: ['Deep Weapon Training', 'Dwarven Weapon Training'] },
  Geomystic: { 'Associated skill': ['Knowledge (nature)', 'Sacred Geometry · Knowledge (engineering)'] },
  'Habitual Maintenance': {
    Maintenance: ['Armor maintenance', 'Cobbling', 'Heavy-duty reinforcement', 'Pack straps'],
  },
  'Surface Survivalist': { Climate: ['Hot', 'Cold'] },
  'Breath Weapon': { Energy: ['Cold', 'Electricity', 'Fire'], Shape: ['15-ft. cone', '20-ft. line'] },
  'Fey Magic': {
    Terrain: [
      'Cold',
      'Desert',
      'Forest',
      'Jungle',
      'Mountain',
      'Plains',
      'Swamp',
      'Underground',
      'Urban',
      'Water',
      'Plane',
    ],
    'Orison 1': [],
    'Orison 2': [],
    'Orison 3': [],
    '1st-level spell': [],
  },
}
export const racialKey = (name: string, label: string) => 'Racial: ' + name + ' · ' + label
// Evaluate before the bonus talent contributes ranks or counts as owned.
const trapChoices = derived(eligibleTraps)
export function racialFields(a: Actor, name: string) {
  if (name === 'Instinctual Trapper') {
    const key = racialKey(name, 'Talent')
    const options = trapChoices(a)
    return [
      {
        key,
        label: 'Talent',
        options,
        selected: options.includes(a.details[key]) ? a.details[key] : '',
      },
    ]
  }
  if (name === 'Dragon’s Breath' && activeAlternates(a).includes('Dragon-Scaled')) return []
  if (name === 'Fey Thoughts')
    return [1, 2].map((i) => {
      const key = 'Fey skill ' + i
      const selected = a.details[key] ?? ''
      const other = a.details['Fey skill ' + (3 - i)]
      const options = feySkills.filter((s) => s !== other || (i === 1 && s === selected))
      return {
        key,
        label: 'Class skill ' + i,
        options,
        selected: options.includes(selected) ? selected : '',
      }
    })
  if (!Object.hasOwn(choices, name)) return []
  const fields = Object.entries(choices[name])
  if (name === 'Gourmand' && hasRecipes(a))
    fields.push([
      'Recipe insight',
      [
        'Aromatic Dishes',
        'Expanded Preparation',
        'Fruits',
        'Fruits, Expanded',
        'Herbs and Spices',
        'Starches',
        'Vegetables',
        'Vegetables, Expanded',
      ],
    ])
  if (name === 'Fey Magic' && a.details[racialKey(name, 'Terrain')] === 'Plane')
    fields.push(['Plane', []])
  return fields.map(([label, options]) => {
    const key = racialKey(name, label)
    const value = a.details[key] ?? ''
    return {
      key,
      label,
      options: [...options],
      selected: !options.length || options.includes(value) ? value : '',
    }
  })
}
type Gift = {
  extraTalent?: string
  extraDrawback?: string
  combatTraining?: boolean
  sphere: string
  talent?: string
  drawback?: string
  pack?: string
  skill?: string
  magicTraining?: boolean
  talentOnly?: boolean
}
const heritage = 'Dwarven Heritage (discipline)'
function gift(a: Actor, trait: string): Gift | undefined {
  const pick = () => racialFields(a, trait)[0].selected
  switch (trait) {
    case 'Avatar of the Dragon':
      if (pick() === 'Basic Magic Training')
        return {
          sphere: 'Alteration',
          magicTraining: true,
          drawback: 'Beast Soul',
          talent: 'Dragon Transformation (transformation)',
        }
      return
    case 'Draconic Debtor':
      return { sphere: 'Conjuration', magicTraining: true }
    case 'Dragon’s Breath': {
      const energy = activeAlternates(a).includes('Dragon-Scaled')
        ? scaleEnergy(racialFields(a, 'Dragon-Scaled')[0].selected)
        : pick()
      return {
        sphere: 'Destruction',
        magicTraining: true,
        drawback: 'Shape Focus',
        talent: 'Sculpt Blast (blast shape)',
        extraDrawback: 'Energy Focus',
        extraTalent: blasts[energy],
      }
    }
    case 'Instinctual Trapper':
      return {
        sphere: 'Trap',
        talent: a.details[racialKey(trait, 'Talent')] ? pick() || undefined : undefined,
      }
    case 'Alchemical Dabbler':
      return { sphere: 'Alchemy', combatTraining: true }
    case 'Familial Ties':
      return { sphere: 'Leadership', combatTraining: true }
    case 'Hop and Jump':
      return { sphere: 'Athletics', pack: 'Leap', combatTraining: true }
    case 'Riverside Innovation':
      return { sphere: 'Tinker' }
    case 'Anchoring Magic':
      return {
        sphere: 'Warp',
        magicTraining: true,
        drawback: 'Bender',
        talent: 'Plane Manipulator (space)',
      }
    case 'Mindbender':
      return { sphere: pick(), magicTraining: true }
    case 'Cruel':
      return { sphere: pick() }
    case 'Stone Soul':
      return { sphere: 'Body Control' }
    case 'Cavern Dweller':
      return { sphere: 'Vocation', talent: 'Adept Gatherer (specialty)', skill: 'Profession (miner)' }
    case 'Duergar Weapon Training':
      return {
        sphere: 'Equipment',
        // If Equipment is already on the sheet, grant only the discipline.
        // The racial page uses older names for these two catalog entries.
        talentOnly: a.spheres.some((s) => s.name === 'Equipment' && !s.grantSource),
        talent:
          pick() === 'Deep Weapon Training'
            ? 'Deep Fighter Training (discipline) [Alienist HB]'
            : pick()
              ? heritage
              : undefined,
      }
    case 'Dwarven Battle Training':
      return { sphere: 'Equipment', talent: heritage }
    case 'Geomystic':
      return {
        sphere: 'Occultism',
        skill: pick().startsWith('Sacred Geometry') ? 'Knowledge (engineering)' : pick(),
      }
    case 'Miner':
      return { sphere: 'Survivalism', pack: 'Dredge' }
    case 'Minion Builder':
      return {
        sphere: 'Leadership',
        pack: 'Cohort',
        talent: 'Constructor (cohort)',
        drawback: 'Construct Controller',
        skill: 'Knowledge (engineering)',
      }
    case 'Scrutinizing':
      return { sphere: 'Investigation' }
    case 'Superior Dwarven Make':
      return { sphere: 'Tinker' }
    case 'Tinkerer':
      return { sphere: 'Artifice' }
  }
}
export function dwarven(a: Actor) {
  return a.ancestry?.name === 'Dwarf' || a.ancestry?.name === 'Duergar'
}
export const detailedAncestry = (a: Actor) =>
  dwarven(a) || ratfolk(a.ancestry?.name) || a.ancestry?.name === 'Kobold'
export const racialGifts = derived((a: Actor) =>
  !detailedAncestry(a)
    ? []
    : activeAlternates(a).flatMap((trait) => {
        const benefit = gift(a, trait)
        return benefit ? [{ ...benefit, trait, source: a.ancestry!.name + ' · ' + trait }] : []
      }),
)
export const racialGift = (a: Actor, sphere: string) =>
  sphere ? racialGifts(a).find((g) => g.sphere === sphere) : undefined
export const leadershipSkill = (a: Actor) => racialGift(a, 'Leadership')?.skill ?? 'Diplomacy'
export const racialMagic = (a: Actor) => racialGifts(a).some((g) => g.magicTraining)

export function ancestrySkills(a: Actor, trait: string) {
  switch (trait) {
    case 'Crafty':
      return ['Craft (traps)', 'Perception', 'Profession (miner)']
    case 'Beast Bond':
      return ['Handle Animal', 'Ride']
    case 'Jester':
      return [
        'Diplomacy',
        'Perform',
        ...a.skills.filter((s) => /^perform\s*\(/i.test(s.name)).map((s) => s.name),
      ]
    case 'Prehensile Tail':
      return ['Acrobatics', 'Climb']
    case 'Spellcaster Sneak':
      return ['Stealth']
    case 'Wild Forest Kobold':
      return ['Perception', 'Survival']
    case 'Wyrmcrowned':
      return [racialFields(a, trait)[0].selected].filter(Boolean)
    case 'Tinker':
      return ['Craft (alchemy)', 'Perception', 'Use Magic Device']
    case 'Jolly Explorers':
      return ['Diplomacy', 'Sense Motive', 'Survival']
    case 'Market Dweller':
      return ['Bluff', 'Sense Motive', 'Sleight of Hand']
    case 'Skulk':
      return ['Stealth']
    case 'Iron Citizen':
      return ['Diplomacy', 'Sense Motive']
    case 'Stoic Negotiator':
      return ['Bluff', 'Diplomacy', 'Profession (merchant)']
    case 'Slag Child':
      return ['Stealth', 'Survival']
    case 'Cruel':
      return ['Intimidate']
    case 'Sense Aberration':
      return ['Knowledge (dungeoneering)']
    case 'Craftsman':
    case 'Tinkerer':
      return a.skills
        .filter((s) => materialSkill(s.name) && a.details[racialKey(trait, s.id)] === 'yes')
        .map((s) => s.name)
    default:
      return []
  }
}
export const materialSkill = (name: string) => /^(craft|profession)\b/i.test(name)
