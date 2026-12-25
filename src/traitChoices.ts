import type { Actor } from './model.ts'
import catalog from './traitCatalog.json' with { type: 'json' }
import spheres from './spheresData.json' with { type: 'json' }
import { definition } from './packages.ts'
import { classes } from './classes.ts'

// Choice facts use the source links in traitCatalog. A class skill choice and
// the set of skills receiving a numeric bonus are often different.
type Choice = {
  key: string
  label: string
  options: string[]
  hint?: string
  optional?: boolean
  free?: boolean
}
type Choices = Record<string, string>
const list = (s: string) => s.split(', ')
const magic = Object.entries(spheres)
  .filter(([, s]) => s.kind === 'Magic')
  .map(([name]) => name)
const knowledge = list(
  'arcana, dungeoneering, engineering, geography, history, local, nature, nobility, planes, religion',
).map((k) => 'Knowledge (' + k + ')')
const mental = ['INT', 'WIS', 'CHA']
const herbs = list('Bitter, Bland, Cool, Dry, Intense, Savory, Sour, Spicy, Sweet, Tainted')
const schools = list(
  'Abjuration, Conjuration, Divination, Enchantment, Evocation, Illusion, Necromancy, Transmutation',
)
const terrain = list(
  'Cold, Desert, Forest, Jungle, Mountain, Plains, Swamp, Underground, Urban, Water, Plane',
)
const transformations = Object.keys(spheres.Alteration.talents).filter((t) =>
  t.includes('(transformation)'),
)
const harvest = Object.keys(spheres.Survivalism.talents).filter((t) => t.includes('(harvest)'))
// The source spheres often grant multiple distinct options per talent.
const dredge = list(
  'Difficult Terrain, Cleared Terrain, Clangorous Terrain, Softened Terrain, Destabilizing Terrain, Stabilizing Terrain, Ensnaring Terrain, Extricating Terrain, Elevated Terrain, Unpredictable Terrain, Hazardous Terrain, Entrenched Terrain, Flatten Terrain, Misleading Terrain, Revealing Terrain, Pit, Relaxing Atmosphere, Tense Atmosphere, Rigid Terrain, Yielding Terrain, Gyroscopic Terrain, Turbulent Terrain, Shaded Terrain, Radiant Terrain, Warded Terrain',
)
const acclimation = list(
  'Weatherproofing, Aquatic Adaptation, Crowd Maneuvers, Conditioning, Cyclone-Sturdy, Tempest-tost, Pocket Sense, Idiosyncratic Adaptation, Cover Tracks, Swift Step, Environmental Protection, Immunization, Depth Stalker, Tide Strider, Mental Preparations, Tomb Raider, Emergency Backup, Secure Provisions, Heavy Load, Tireless Strider, Braced Footing, Rope Swinger, Natural Shroud, Terrain Sense, Gravity Acclimation, Planar Acclimation, Divination Warding, Environment Shielding, Full Immunization, Darkness Preparation, Light Rest, Indefatigable, Unstoppable Trekker',
)
const flourishes = list(
  'Glimmering, Sonorous, Alloyed Plating, Armament Modder, Compound Creation, Applicator, Compactible, Launcher, Durable, Sturdy (construct), Padded, Secure, Sturdy (feet), Capacious, Cruel, Propulsive, Sharpened, Vitalward, Precious Material Refinement, Refined, Reinforced, Insulated, Mirrored, Muffled, Grippy Palms, Heavy Soles, Webbed Netting, Commodious, Compartment, Resistant, Refined Propulsion, Reinforced Chassis, Side Plating, Exquisite Equipment, Adamant Weave, Hardened, Lancinating',
)
const specialties = [
  ...list('act, comedy, dance, keyboard, oratory, percussion, sing, string, wind').map(
    (n) => 'Perform (' + n + ')',
  ),
  ...Object.values(definition('Artifice')!.packages).flat(),
  ...Object.values(spheres.Vocation.specialties)
    .flat()
    .filter((n) => n !== 'any')
    .map((n) => 'Profession (' + n + ')'),
]
function specialtyOptions(a: Actor, groups: string[]) {
  const result = new Map<string, string>()
  for (const n of [...specialties, ...a.skills.map((s) => s.name)])
    if (groups.some((g) => n.toLowerCase().startsWith(g.toLowerCase() + ' (')))
      result.set(n.toLowerCase(), n)
  return [...result.values()].sort()
}
const skillRules: Record<
  string,
  {
    options: string[]
    bonus?: number
    both?: boolean
    classSkill?: boolean
    hint?: string
    fixed?: string[]
    alternative?: string[]
  }
> = {}
function selected(name: string, skills: string) {
  skillRules[name] = { options: list(skills), bonus: 1, classSkill: true }
}
function pair(name: string, skills: string, hint?: string, fixed?: string[]) {
  // Unless a subset is specified, both skills get +1 and one becomes a class skill.
  skillRules[name] = {
    options: list(skills),
    classSkill: true,
    both: !fixed,
    bonus: fixed ? 0 : 1,
    hint,
    fixed,
  }
}
pair('Daysense', 'Knowledge (geography), Survival')
pair('Beast Bond', 'Handle Animal, Ride')
pair('Friend in Every Town', 'Knowledge (local), Diplomacy')
pair('Child of the Temple', 'Knowledge (nobility), Knowledge (religion)')
pair('Devotee of the Green', 'Knowledge (geography), Knowledge (nature)')
pair('Scholar of the Great Beyond', 'Knowledge (history), Knowledge (planes)')
pair('Scholar of Ruins', 'Knowledge (geography), Knowledge (dungeoneering)')
pair('Mathematical Prodigy', 'Knowledge (arcana), Knowledge (engineering)')
pair('Guardian of the Forge (Torag)', 'Knowledge (engineering), Knowledge (history)')
pair(
  'Military Historian',
  'Knowledge (history), Knowledge (local)',
  '+4 to both checks for military history.',
  [],
)
pair(
  'Well-Informed',
  'Diplomacy, Knowledge (local)',
  '+1 Knowledge (local) and +1 Diplomacy to gather information.',
  ['Knowledge (local)'],
)
pair(
  'Child of Nature (Gozreh)',
  'Survival, Knowledge (nature)',
  '+1 Knowledge (nature) and +2 Survival to find food and water.',
  ['Knowledge (nature)'],
)
pair(
  'Calistrian Courtesan (Calistria)',
  'Sense Motive, Diplomacy',
  '+1 Sense Motive and +1 Diplomacy to gather information.',
  ['Sense Motive'],
)
selected('Bitter Nobleman', 'Bluff, Sleight of Hand, Stealth')
selected('Criminal', 'Disable Device, Intimidate, Sleight of Hand')
selected('Fiend Blood', 'Bluff, Intimidate, Knowledge (planes)')
selected('Influence', 'Diplomacy, Intimidate, Sense Motive')
selected('Style Sage', 'Knowledge (local), Knowledge (history)')
selected('World Traveler', 'Diplomacy, Knowledge (local), Sense Motive')
selected('Militia Veteran', 'Profession (soldier), Ride, Survival')
selected('Savanna Child', 'Handle Animal, Knowledge (nature), Ride')
selected('Vagabond Child', 'Disable Device, Escape Artist, Sleight of Hand')
skillRules['Transcendent Intuition'] = { options: knowledge, alternative: ['WIS', 'CHA'] }
skillRules['Knowing the Enemy'] = {
  options: knowledge,
  bonus: 1,
  classSkill: true,
  hint: 'Choose the Knowledge skill for your first favored enemy.',
}
export function skillRule(a: Actor, name: string) {
  const key = name.replace(/^(Militia Veteran|Savanna Child|Vagabond Child) \(.+\)$/, '$1')
  if (Object.hasOwn(skillRules, key)) return skillRules[key]
  switch (name) {
    case 'Wisdom in the Flesh (Irori)':
      return {
        options: a.skills.filter((s) => ['STR', 'DEX', 'CON'].includes(s.ability)).map((s) => s.name),
        classSkill: true,
        alternative: ['WIS'],
      }
    case 'Tough Work [SoG]':
      return {
        options: a.skills.map((s) => s.name).filter((n) => /^Profession \(/i.test(n)),
        alternative: ['STR'],
        hint: 'Add your Profession specialty on Skills.',
      }
    case 'Talented':
      return {
        options: specialtyOptions(a, ['Perform']),
        bonus: 1,
        hint: '+1 on the selected skill. All Perform skills are class skills.',
      }
    case 'Ear for Music (Shelyn)':
      return {
        options: specialtyOptions(a, ['Perform']),
        bonus: 1,
        hint: '+1 on this Perform specialty. +2 Knowledge (local) about local music or art.',
      }
    case 'Dramatic Teleportation':
      return {
        options: specialtyOptions(a, ['Perform']),
        hint: 'Perform is a class skill. Select the +1 bonus only if another source also makes it a class skill.',
        bonus: 1,
      }
    case 'Artisan':
      return { options: specialtyOptions(a, ['Craft']), bonus: 2 }
    case 'Simple Disciple':
      return { options: specialtyOptions(a, ['Craft', 'Profession']), bonus: 1 }
    case 'Mentored':
      return {
        options: specialtyOptions(a, ['Craft', 'Profession', 'Perform']),
        bonus: 1,
        hint: '+1 to the selected skill and +1 when aiding another on skill checks.',
      }
    case 'Author [SoG]':
      return {
        options: specialtyOptions(a, ['Artistry']),
        hint: 'Treat taking 10 on this Artistry skill as a 12.',
      }
  }
}
function field(key: string, options: string[], hint?: string): Choice {
  return { key, label: key, options, hint }
}
function open(key: string, hint?: string): Choice {
  return { ...field(key, [], hint), free: true }
}
const races = Object.entries(catalog).filter(
  ([, t]) => t.list === 'Race' && t.race && t.race !== 'Bloodline',
)
export function adoptedTrait(a: Actor, c: Choices) {
  if (!c.Race || c.Race === (a.ancestry?.name || a.details.Race)) return
  return races.find(([n, t]) => t.race === c.Race && n === c['Race trait'])?.[0]
}
export function traitFields(a: Actor, name: string, c: Choices = {}): Choice[] {
  const rule = skillRule(a, name)
  if (rule) {
    const label = rule.both || rule.fixed ? 'Class skill' : 'Skill'
    const hint =
      rule.hint ??
      (rule.both
        ? '+1 on both checks. Choose one class skill.'
        : rule.alternative
          ? 'Use ' + rule.alternative.join(' or ') + ' if better.'
          : '+' +
            rule.bonus +
            ' on this skill.' +
            (rule.classSkill ? ' It is always a class skill.' : ''))
    return [
      { key: 'Skill', label, options: rule.options, hint, optional: name === 'Dramatic Teleportation' },
    ]
  }
  switch (name) {
    case 'Adopted': {
      const result = [
        field(
          'Race',
          [...new Set(races.map(([, t]) => t.race))].filter(
            (n) => n !== (a.ancestry?.name || a.details.Race),
          ),
        ),
      ]
      if (c.Race)
        result.push(
          field(
            'Race trait',
            races.filter(([, t]) => c.Race === t.race).map(([n]) => n),
          ),
        )
      const child = adoptedTrait(a, c)
      if (child) result.push(...traitFields(a, child, c))
      return result
    }
    case 'Gift for Magic':
      return [field('Sphere', magic, '+2 caster level, up to your Hit Dice.')]
    case 'Iron-Plated Mind':
      return [field('Sphere', magic, '+4 on magic skill checks to cast defensively with this sphere.')]
    case 'Strangely Resistant':
      return [field('Sphere', magic, '+2 on saves against this sphere.')]
    case 'Magical Knack':
      return [
        field(
          'Class',
          [...new Set([...a.classes.map((c) => c.name).filter(Boolean), ...classes])],
          '+2 caster level in the chosen class, up to your Hit Dice.',
        ),
      ]
    case 'Shrouded Casting':
      return [field('School', schools)]
    case 'Blood of Dragons':
      return [
        field('Benefit', ['+1 Perception', 'Low-light vision', '+2 saves against sleep or paralysis']),
      ]
    case 'Deathtouched':
      return [field('Benefit', ['+1 Fortitude', '+2 saves against mind-affecting effects'])]
    case 'Unintentional Linguist':
      return [
        field(
          'Language',
          list('Abyssal, Aquan, Celestial, Ignan, Infernal, Protean, Terran'),
          '+1 Linguistics and one language.',
        ),
      ]
    case 'Unorthodox Casting':
      return [field('Casting ability', mental)]
    case 'Unrealized Telekinetic':
      return a.details['Casting tradition']
        ? []
        : [{ ...field('Casting ability', mental, 'For Protokinesis feats.'), optional: true }]
    case 'Herbal Knowledge (Region) [DRS]':
      return [
        field('Herb 1', herbs),
        field(
          'Herb 2',
          herbs.filter((n) => n !== c['Herb 1']),
        ),
      ]
    case 'Specific Upgrades (Equipment) [DRS]':
      return [field('Flourish', flourishes)]
    case 'Groundbreaker (Combat) [DRS]':
      return [field('Dredge option', dredge)]
    case 'Guide (Region) [DRS]':
      return [field('Acclimation', acclimation)]
    case 'Sacred Preparation (Faith) [DRS]':
      return [field('Harvest talent', harvest)]
    case 'Favored Curse':
    case 'Favorite Shape':
      return [field('Transformation', transformations)]
    case 'Cryptwood Survivor':
      return [
        field(
          'Terrain',
          terrain,
          '+1 initiative and +2 on saves against environmental hazards in this terrain.',
        ),
        ...(c.Terrain === 'Plane' ? [open('Plane')] : []),
      ]
    case 'Differing Worldview':
      return [
        field(
          'Creature type',
          list('Aberration, Animal, Dragon, Fey, Humanoid, Magical beast, Monstrous humanoid, Outsider'),
          'Select a type other than your own that is normally subject to mind-affecting effects.',
        ),
      ]
    case 'Desperate Speed':
      return [
        field(
          'Movement',
          list('Land, Burrow, Climb, Fly, Swim'),
          'Choose a movement type your eidolon has and you lack.',
        ),
      ]
    case 'Additional Medium':
      return [open('Second condition')]
    case 'Dual Creation':
    case 'Dual Limit':
      return [open('Additional material')]
    case 'Kin Bond':
      return [open('Sibling')]
    case 'Gifted Adept':
    case 'Magical Lineage':
      return [open('Spell')]
    case 'Magical Talent':
      return [open('Cantrip')]
    case 'Lore Seeker':
    case 'Missionary':
      return [1, 2, 3].map((n) => ({
        ...open(
          'Spell ' + n,
          'If you cast ' + (name === 'Missionary' ? 'divine' : 'arcane') + ' spells.',
        ),
        optional: true,
      }))
    default:
      return []
  }
}
