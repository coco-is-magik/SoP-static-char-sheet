// https://www.aonprd.com/OracleCurses.aspx
// Short play reminders. Spell milestones are shared with Black Magic, and
// grant one point per level, even if that level normally adds several spells.
import data from './hedgeCatalog.json' with { type: 'json' }
const index = data.tables['Oracle Curse']
export type Curse = keyof typeof index
export const curseNames = Object.keys(index) as Curse[]
export const curseLink = (name: Curse) => 'https://www.aonprd.com/' + index[name][0]
export function curseName(value: string) {
  const key = value
    .trim()
    .toLowerCase()
    .replace(/^accursed$/, 'acursed')
    .replace('wolf-scarred', 'wolfscarred')
  return curseNames.find((n) => n.toLowerCase() === key)
}
const cursePoints: Record<string, number[]> = {
  Aboleth: [1, 5, 10, 15],
  Acursed: [5, 10],
  Blackened: [1, 5, 10, 15],
  Covetous: [10],
  'Elemental Imbalance': [1, 5, 10, 15],
  Ghoul: [5],
  Haunted: [1, 5, 10, 15],
  Infested: [5, 13],
  Lich: [5, 10],
  Lycanthropy: [5, 10],
  Plagued: [5],
  Possessed: [10, 15],
  Pranked: [1, 5, 10, 15],
  Scourge: [5, 10, 15],
  Shadowbound: [10, 15],
  'Song-Bound': [5, 15],
  Vampirism: [10],
  'Wolfscarred Face': [5, 15],
  'Wrecking Mysticism': [5, 10, 15],
}
export const spellMilestones = (curse: string) =>
  Object.hasOwn(cursePoints, curse) ? cursePoints[curse] : []
export const elements = {
  Air: ['acid', 'acid or earth'],
  Earth: ['electricity', 'air or electricity'],
  Fire: ['cold', 'cold or water'],
  Water: ['fire', 'fire'],
}
export const tongues = ['Abyssal', 'Aklo', 'Aquan', 'Auran', 'Celestial', 'Ignan', 'Infernal', 'Terran']

// The first entry always applies. Only Curse Mastery unlocks the remaining
// entries, keyed by effective oracle level. Variable amounts are filled in
// when reading the sheet.
type Rule = [hindrance: string, benefits?: Record<number, string>]
export const rules: Record<Curse, Rule> = {
  Aboleth: ['−2 on saves against mind-affecting effects.'],
  Acursed: [
    'You cannot benefit from morale bonuses.',
    { 1: '+4 on saves against curses.', 15: 'Immune to curses other than your own oracle curse.' },
  ],
  Blackened: ['{weapon} on weapon attack rolls.'],
  'Clouded Vision': [
    'You cannot see beyond {vision} ft.',
    {
      1: 'Darkvision within your sight limit.',
      5: 'Sight limit increases to 60 ft.',
      10: 'Blindsense 30 ft.',
      15: 'Blindsight 15 ft.',
    },
  ],
  'Cold-Blooded': [
    '−4 on saves against cold. On failure, staggered for 1 round.',
    {
      1: 'Go four times as long without food.',
      5: 'Double poison onset (minimum 1 round) and halve fixed durations.',
      10: 'When a readied action triggers, also move at half speed.',
      15: 'CHA modifier extra move actions per day, at most one on each of your turns.',
    },
  ],
  Consumed: [
    'Also take nonlethal damage equal to half the lethal HP damage you take.',
    {
      1: 'Automatically stabilize below 0 HP.',
      5: 'Roll twice against disease or poison and keep the better save.',
      10: 'Go {msb} days without food or water.',
      15: 'When a creature within 30 ft takes combat damage, gain 1 temporary HP for 1 hour. Limit CHA modifier per round and {msb} total.',
    },
  ],
  Covetous: [
    'Wear nonmagical fine clothes and jewelry worth at least {wealth} gp or be sickened. Losing an item worth at least {loss} gp against your will sickens you for 24 hours.',
    {
      1: 'Use Magic Device is a class skill.',
      5: '+4 insight on Appraise, Use Magic Device and Spellcraft to identify magic items.',
      15: '+{half} to CMD against steal and the DC to take items with Sleight of Hand.',
    },
  ],
  Deaf: [
    'Deafened. {initiative} initiative, −4 on opposed Perception, automatic failure on hearing checks and 20% failure for spells with verbal components.',
    {
      1: 'Silent Spell without a level or casting time increase.',
      5: '+3 competence on non-hearing Perception checks.',
      10: 'Scent.',
      15: 'Tremorsense 30 ft.',
    },
  ],
  'Deep One': [
    'Base land speed decreases by 5 ft.',
    {
      1: 'Swim at land speed or gain +10 ft to an existing swim speed.',
      5: '+1 natural armor.',
      10: '+1 CL underwater or for spells with the water descriptor.',
      15: 'Freedom of movement underwater.',
    },
  ],
  Demonic: [
    'No good or lawful spells or summons. −4 Diplomacy with good and lawful creatures. Diplomacy ceases to be a class skill.',
    {
      1: '+2 Bluff and Intimidate. Choose one as a class skill.',
      5: '+4 on saves against fear.',
      10: 'Immune to poison.',
      15: 'Weapons count as chaotic and evil against DR.',
    },
  ],
  'Elemental Imbalance': ['{element}'],
  Ghoul: [
    'Starvation begins after 12 hours. Increase the Constitution check DC by 5.',
    {
      1: 'Eating fresh raw flesh of your race grants +1 morale on all saves for 24 hours.',
      10: 'Immune to paralysis and disease.',
      15: 'Once per day, eating raw sentient flesh grants heroes’ feast, doubled for your own race.',
    },
  ],
  'God-Meddled': [
    'Once per round when targeted by a divine spell, roll 1d20 on the linked God-Meddled table at the end of the caster’s turn.',
    {
      5: '+2 competence on saves against divine spells.',
      10: 'Immune to confusion.',
      15: '+4 competence on saves against mind-affecting effects.',
    },
  ],
  Haunted: [
    'Retrieving stored gear takes at least a standard action. Dropped items land 10 ft away in a random direction.',
  ],
  Hellbound: [
    'No good or chaotic spells or summons. −4 Diplomacy with good and chaotic creatures.',
    {
      1: '+2 Bluff and Intimidate.',
      5: '+4 on saves against charm.',
      10: 'Immune to fire.',
      15: 'Weapons count as lawful and evil against DR.',
    },
  ],
  Hive: [
    '−4 Bluff, Diplomacy, Handle Animal and Ride.',
    {
      1: 'Once per day, create an acid flask as a standard action. It lasts 24 hours.',
      5: 'Endure heat and ignore non-hive infestations.',
      10: '+1 natural armor.',
      15: 'Acid resistance 20.',
    },
  ],
  Hunger: [
    'Magical nourishment fails. Start each combat sickened until you deal bite damage.',
    {
      1: 'Secondary piercing bite.',
      5: 'Grab smaller targets with your bite.',
      10: 'Bite damage increases one size category.',
      15: 'Bite grapple drains 1d2 CON at the end of your turn.',
    },
  ],
  Infested: [
    '−4 Diplomacy and Handle Animal. New acquaintances start one attitude step worse.',
    {
      1: '+2 Fortitude against insect, scorpion and spider poison and swarm distraction.',
      7: 'Increase that bonus to +4. DR 10/— against swarm damage.',
      17: 'Immune to insect, scorpion and spider swarm damage and distraction.',
    },
  ],
  Lame: [
    'Reduce base land speed by 10 ft if at least 30 ft, otherwise by 5 ft.',
    {
      1: 'Encumbrance does not reduce speed.',
      5: 'Immune to fatigue.',
      10: 'Armor does not reduce speed.',
      15: 'Immune to exhaustion.',
    },
  ],
  Legalistic: [
    'Breaking a promise sickens you until you fulfill it or 24 hours pass.',
    {
      1: 'Once per day, vow to gain +4 morale on one roll toward fulfilling a promise.',
      5: '+3 competence on one-on-one Diplomacy, Intimidate and Sense Motive.',
      10: 'Retry saves against mind-affecting effects each minute.',
      15: 'For 24 hours a creature breaking a promise to you loses your CHA modifier (minimum 1) from AC, SR and saves against you.',
    },
  ],
  Lich: [
    'Positive energy harms you and negative energy heals you as if undead.',
    { 15: 'Immune to death effects.' },
  ],
  Lycanthropy: [
    'In combat or under stress you growl instead of speaking. Language-dependent spells are affected. Speak with animals allows communication.',
    {
      1: 'Speak with animals while affected. +4 Handle Animal with your chosen animal.',
      15: 'DR 5/silver or increase existing DR/silver by 5, up to 15.',
    },
  ],
  Plagued: [
    '−1 on saves against disease and infestation.',
    {
      1: 'Immune to the sickened condition.',
      10: '+2 to your disease DCs and one additional save needed for natural recovery.',
      15: 'Immune to disease and infestation but can still be a carrier.',
    },
  ],
  Possessed: [
    '−2 on concentration checks. Maintaining a spell by concentrating provokes attacks of opportunity.',
    {
      1: 'Roll twice to resist possession or domination and keep the better save.',
      5: 'You may replace dazed or stunned with confusion for twice the duration.',
    },
  ],
  'Powerless Prophecy': [
    'No surprise-round actions except flash of insight. Without a surprise round, you are staggered for the first round.',
    {
      1: 'Uncanny dodge.',
      5: '+4 insight on initiative.',
      10: 'Improved uncanny dodge as a level {msb} rogue.',
      15: '+4 insight to AC and saves when surprised or unaware of an attack.',
    },
  ],
  Pranked: ['−4 initiative. Retrieving a stored item has a 25% chance of failing.'],
  Promethean: [
    'Take 1 CON damage each day.',
    {
      1: 'Ignore the first subsequent point of STR, DEX or CON damage that day.',
      5: '+2 on saves against ability damage, drain or penalties.',
      10: 'That save bonus increases to +6.',
      15: 'On a successful save, ability drain becomes ability damage.',
    },
  ],
  Putrid: [
    'Befoul carried liquids and still water within 10 ft for 1 hour after separation. Drinkers are nauseated for 1 round. Purification requires a CL check against 15 + twice potion CL.',
    {
      5: 'Immune to nausea from your own liquids.',
      10: 'Adjacent creatures at turn start must save against your slime or be sickened for 1 round (Fortitude DC {dc}).',
      15: 'DR 10/—.',
    },
  ],
  Reclusive: [
    'In combat allies must hit your touch AC for touch spells. Attempt saves against spells cast by others, including allies.',
    {
      1: '+1 CL on instantaneous self-only spells.',
      5: 'Self-only spells gain Extend Spell without a level or casting time increase.',
      10: 'Immune to charm spells and spell-like abilities.',
      15: 'Spell resistance {sr}.',
    },
  ],
  Scourge: [
    'Staying over 10 minutes in a natural area creates uncontrolled lesser curse terrain hazards within 300 ft.',
    { 1: 'Woodland stride through undergrowth.' },
  ],
  Shadowbound: [
    'Normal or bright light blinds you for 1 round on exposure and dazzles you while it lasts.',
    { 1: 'Darkvision 30 ft.', 5: 'Darkvision increases to 60 ft.' },
  ],
  'Shattered Psyche': [
    '−2 on INT- and WIS-based skills and concentration checks.',
    {
      1: '+4 competence on saves against mind-affecting effects.',
      5: 'Immune to charm.',
      10: 'Immune to compulsion.',
      15: 'Immune to mind-affecting effects.',
    },
  ],
  'Site-Bound': [
    'Stay within {radius} of a chosen 10-ft square. Outside it you are sickened, risk nausea each minute (Fortitude DC 15) and take 1d4 CON damage each hour.',
    {
      1: '+1 CL on oracle spells within range.',
      5: 'Radius increases to 2,250 ft.',
      10: 'Radius increases to 3,000 ft and CL bonus increases to +2.',
      15: 'Radius increases to 1 mile.',
    },
  ],
  'Song-Bound': [
    'Merfolk only. You must sing loudly whenever you speak.',
    {
      1: 'Countersong with Perform (sing) for {msb} rounds per day.',
      10: '+1 DC on language-dependent spells.',
    },
  ],
  Tongues: [
    'In combat you can only speak and understand {languages}. Language-dependent spells are affected.',
    {
      1: 'Learn the chosen language.',
      5: 'Learn another language for use in combat.',
      10: 'Understand any spoken language, even in combat.',
      15: 'Speak any language outside combat.',
    },
  ],
  'Toxic Blood': [
    'Roll twice against poison and take the worse Fortitude save. Recovery needs one extra consecutive success. Lose existing poison immunity. Your poison cannot be suppressed or removed.',
    {
      1: 'Poison use.',
      5: 'Contact poison {uses}/day via touch, unarmed strike or natural weapon. 1d2 DEX each round for 5 rounds, Fortitude DC {dc} ends it.',
      10: 'Poison increases to 1d3 DEX per round for 7 rounds.',
      15: 'Spend a touch use to transfer a current poison on a failed save.',
    },
  ],
  Vampirism: [
    'Positive energy harms you and negative energy heals you as if undead.',
    { 5: 'Channel resistance +4.', 15: 'DR 5/magic.' },
  ],
  Wasting: [
    '−4 on CHA-based skills except Intimidate.',
    {
      1: '+4 competence on saves against disease.',
      5: 'Immune to the sickened condition.',
      10: 'Immune to disease.',
      15: 'Immune to nausea.',
    },
  ],
  'Wolfscarred Face': [
    'Severe speech impediment. Verbal spells have a 20% failure chance, losing the action but retaining the spell.',
    {
      1: 'Natural bite (1d4 Medium, 1d3 Small).',
      5: 'Bite increases to 1d6 Medium or 1d4 Small.',
      10: 'Bite increases to 1d8 Medium or 1d6 Small.',
      15: 'Bite increases to 2d6 Medium or 1d8 Small.',
    },
  ],
  Wrecker: [
    'Held items become broken during your use. Weapons take −2 attack and damage and crit only on a natural 20 for ×2. Halve held shield AC. Tools give −2 on related checks. Wands and staves cost double charges. Repairs last until the next round.',
    {
      1: 'Disable Device is a class skill. Destroy nonmagical traps by touch as a move action without tools.',
      5: 'Ignore {msb} hardness when damaging objects in melee.',
      10: 'Bypass DR except epic against constructs and objects.',
      15: 'When a manufactured weapon damages you, its wielder must save or it disintegrates (Reflex DC {dc}). Magic weapons get another save.',
    },
  ],
  'Wrecking Mysticism': [
    'Kitsune only. Poison, sickened and nauseated durations increase by 50%.',
    { 1: 'May permanently trade a mystery spell for Magical Tail, excluding archetype bonus spells.' },
  ],
}
