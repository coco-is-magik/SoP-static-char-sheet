import type { Actor } from './model.ts'
import spheres from './spheresData.json' with { type: 'json' }
import facts from './talentIndex.json' with { type: 'json' }

// Ancestry feeds sphere training. Check the Trap catalog against ranks before
// the racial talent, without calling the full talent search recursively.
export function eligibleTraps(a: Actor): string[] {
  const ids = new Set(a.spheres.filter((s) => s.name === 'Trap').map((s) => s.id))
  const known = a.features.filter(
    (f) => !f.archived && f.category === 'Combat talent' && ids.has(f.sphere),
  )
  const hd = a.cardTraining?.hd ?? a.classes.reduce((sum, c) => sum + c.level, 0)
  const trained = known.filter((f) => f.source !== 'Sphere drawback' && !f.drawbackId).length
  const ranks = Math.min(
    hd,
    Math.max(
      5 * (1 + trained),
      a.skills.find((s) => s.name.toLowerCase() === 'craft (traps)')?.ranks ?? 0,
    ),
  )
  const index: Record<string, (string | boolean)[]> = facts.Trap
  return Object.entries(spheres.Trap.talents)
    .filter(([name, id]) => {
      const [raw, repeat] = index[id] ?? ['', false]
      if (!repeat && known.some((f) => f.name === name)) return false
      return String(raw)
        .split(', ')
        .every((term) => {
          if (!term || term === 'Trap sphere') return true
          const rank = term.match(/^Craft \(traps\) (\d+) ranks$/)
          if (rank) return ranks >= Number(rank[1])
          return known.some((f) => term === `Trap sphere (${f.name})`)
        })
    })
    .map(([name]) => name)
}

export const koboldSpheres = {
  'Avatar of the Dragon': ['Crafty'],
  'Draconic Debtor': ['Crafty'],
  'Dragon’s Breath': ['Crafty'],
  'Instinctual Trapper': ['Armor'],
}
const colors = ['Black', 'Blue', 'Green', 'Red', 'White']
export const scaleEnergy = (color: string) =>
  ['Acid', 'Electricity', 'Acid', 'Fire', 'Cold'][colors.indexOf(color)] ?? ''
export const blasts: Record<string, string> = {
  Acid: 'Acid Blast (blast type, acid)',
  Cold: 'Frost Blast (blast type, cold)',
  Electricity: 'Electric Blast (blast type, electricity)',
  Fire: 'Fire Blast (blast type, fire)',
}
export const koboldChoices = {
  'Dragon-Scaled': { 'Scale color': colors },
  Dragonmaw: { 'Scale color': [...colors, 'Other'] },
  Wyrmcrowned: { Skill: ['Diplomacy', 'Intimidate'] },
  'Avatar of the Dragon': { Feat: ['Transformation', 'Basic Magic Training'] },
  'Dragon’s Breath': { Energy: Object.keys(blasts) },
}
const descriptions: Record<string, string> = {
  '+2 Dexterity, -4 Strength, -2 Constitution': 'DEX +2, STR −4, CON −2.',
  Reptilian: 'Humanoid (reptilian).',
  Small: '+1 attack and AC, −1 CMB and CMD, +4 Stealth, +2 Fly.',
  'Normal Speed': 'Land speed 30 ft.',
  Darkvision: 'See in darkness to 60 ft.',
  Armor: '+1 natural armor to AC, including flat-footed AC.',
  Crafty:
    '+2 Craft (traps), Perception and Profession (miner). Class skills: Craft (traps) and Stealth.',
  'Light Sensitivity': 'Bright light causes dazzled while exposed.',
  Languages: 'Draconic. INT options: Common, Dwarven, Gnome, Undercommon.',
  'Beast Bond': 'Handle Animal and Ride become class skills and gain +2.',
  'Day Raider': 'Low-light vision replaces darkvision. Bright light no longer dazzles you.',
  'Dragon Affinity':
    'For sorcerer spells and class powers only, count CHA as 2 higher with the kobold or draconic bloodline.',
  'Dragon-Scaled': 'Scale color determines energy resistance 5.',
  Dragonmaw: 'Bite for 1d4. Chromatic scales add an optional 1d6 energy once per day.',
  'Echo Whistler':
    'Mimic a sound or voice 3/day. Bluff vs Sense Motive; +2 circumstance in echoing spaces.',
  Frightener: '+1 save DC for fear spells only.',
  'Gliding Wings': 'Fly DC 15 to land safely. Repeat to glide 5 ft per 20 ft descended. No fly speed.',
  Jester: '+2 and class skill status for Diplomacy and all Perform skills.',
  'Prehensile Tail': '+2 Acrobatics and Climb. Draw a concealed weapon as a move action.',
  'Secret Strider': 'Twice daily, leave no trail in nature for 1 minute (+10 tracking DC).',
  'Shoulder to Shoulder':
    'Share a square with one Small ally. +1 circumstance AC if both kobolds have this trait. +1 racial on aid another rolls.',
  'Spellcaster Sneak': '+2 Stealth. Apply Silent Spell to one spell per day.',
  'Wild Forest Kobold': '+2 Perception and Survival. Class skills: Stealth and Survival.',
  Wyrmcrowned: 'Choose Diplomacy or Intimidate as a class skill with +2.',
  'Avatar of the Dragon':
    'Choose Transformation (dragon) or Alteration training with Beast Soul and Dragon Transformation.',
  'Draconic Debtor':
    'Conjuration training. Reserve the first companion’s free talent for Draconic Creature.',
  'Dragon’s Breath':
    'Destruction training with Energy Focus and Shape Focus (Sculpt Blast). Dragon-Scaled determines energy when present.',
  'Instinctual Trapper': 'Gain Trap and one bonus Trap talent.',
}
export function koboldRule(name: string) {
  const sphere = Object.hasOwn(koboldSpheres, name)
  return {
    source: sphere ? 'Spheres' : 'Pathfinder',
    url: sphere
      ? 'https://spheresofpower.wikidot.com/alternate-racial-traits'
      : 'https://www.aonprd.com/RacesDisplay.aspx?ItemName=Kobold',
    description: descriptions[name] ?? '',
  }
}
