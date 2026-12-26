// PF1 race entries and Spheres alternate racial traits. Keep conditional
// effects explicit: most never apply to an entire save or skill column.
import pf from './alternates.json' with { type: 'json' }

export const duergarBase = [
  '+2 Constitution, +2 Wisdom, -4 Charisma',
  'Medium',
  'Dwarf',
  'Slow and Steady',
  'Superior Darkvision',
  'Duergar Immunities',
  'Stability',
  'Enlarge Person',
  'Invisibility',
  'Light Sensitivity',
  'Languages',
]

const dwarfSpheres = {
  'Anchoring Magic': ['Hardy'],
  'Dwarven Battle Training': ['Defensive Training', 'Hatred', 'Weapon Familiarity'],
  Gearcunning: ['Stonecunning'],
  Geomystic: ['Defensive Training', 'Greed', 'Stonecunning'],
  'Habitual Maintenance': ['Greed', 'Stonecunning', 'Weapon Familiarity'],
  Miner: ['Defensive Training', 'Greed', 'Stonecunning'],
  'Minion Builder': ['Defensive Training', 'Greed', 'Hatred'],
  Scrutinizing: ['Defensive Training', 'Greed', 'Stonecunning'],
  'Superior Dwarven Make': ['Weapon Familiarity'],
  Tinkerer: ['Defensive Training', 'Greed', 'Hatred'],
}
const duergarSpheres = {
  'Assumed Aberration': ['Duergar Immunities'],
  'Cavern Dweller': ['Enlarge Person', 'Invisibility'],
  Cruel: ['Enlarge Person', 'Invisibility'],
  'Duergar Weapon Training': ['Enlarge Person'],
  Mindbender: ['Invisibility'],
  'Stone Soul': ['Invisibility'],
}
export const dwarfOptions = { ...pf.Dwarf, ...dwarfSpheres }
// “Dwarf Traits” is permission to make individual exchanges, not a
// replacement of both defenses. Multi-part trades still need every part.
export const inherited = Object.fromEntries(
  Object.entries(dwarfOptions)
    .filter(([, cost]) => cost.every((n) => n === 'Stability' || n === 'Hardy'))
    .map(([name, cost]) => [name, cost.map((n) => (n === 'Hardy' ? 'Duergar Immunities' : n))]),
)
export const duergarOptions = {
  'Blood Enmity': ['Invisibility'],
  Daysighted: ['Superior Darkvision', 'Light Sensitivity'],
  'Deep Magic': ['Enlarge Person', 'Invisibility'],
  Ironskinned: ['Enlarge Person'],
  'Magical Taskmaster': ['Invisibility'],
  'Twilight-Touched': ['Invisibility'],
  ...inherited,
  ...duergarSpheres,
}
export function racialRule(race: string, name: string) {
  const origin = race === 'Duergar' && Object.hasOwn(inherited, name) ? 'Dwarf' : race
  const anchor =
    origin === 'Dwarf' && Object.hasOwn(dwarfSpheres, name)
      ? 'toc16'
      : origin === 'Duergar' && Object.hasOwn(duergarSpheres, name)
        ? 'toc15'
        : ''
  return {
    source: anchor ? 'Spheres' : 'Pathfinder',
    url: anchor
      ? 'https://spheresofpower.wikidot.com/alternate-racial-traits#' + anchor
      : 'https://www.aonprd.com/RacesDisplay.aspx?ItemName=' + encodeURIComponent(origin),
  }
}

const giantHunter = '+1 attacks against giant humanoids and +2 Survival to track them.'
const rockStepper =
  'Ignore difficult terrain from rubble, broken ground or steep stairs on a 5-foot step.'
const metal = '+2 to Craft and Profession checks involving metal or stone.'
const descriptions: Record<string, string> = {
  Medium: 'Humanoid (dwarf). No size adjustment.',
  Dwarf: 'Humanoid with the dwarf subtype.',
  'Slow and Steady': '20 ft. Armor and encumbrance do not slow you.',
  Darkvision: 'See in darkness to 60 ft.',
  'Defensive Training': '+4 dodge AC against giants.',
  Greed: '+2 Appraise to price nonmagical goods containing precious metals or gems.',
  Hatred: '+1 attacks against orc and goblinoid humanoids.',
  Hardy: '+2 saves against poison, spells and spell-like abilities.',
  Stability: '+4 CMD against bull rush and trip while grounded.',
  Stonecunning: '+2 Perception to spot unusual stonework. Check automatically within 10 ft.',
  'Weapon Familiarity':
    'Proficient with battleaxes, heavy picks and warhammers. Dwarven weapons count as martial.',
  'Superior Darkvision': 'See in darkness to 120 ft.',
  'Duergar Immunities':
    'Immune to paralysis, phantasms and poison. +2 saves against spells and spell-like abilities.',
  'Enlarge Person': 'Spell-like ability · self only, once per day.',
  Invisibility: 'Spell-like ability · self only, once per day.',
  'Light Sensitivity': 'Dazzled in bright light.',
  'Blood Enmity': '+1 attacks against dwarf and elf humanoids.',
  Daysighted: 'Darkvision 60 ft. No light sensitivity.',
  'Deep Magic': '+2 caster level checks to overcome spell resistance and +2 dispel checks.',
  Ironskinned: 'Ironskin as a spell-like ability once per day.',
  'Magical Taskmaster': 'Charm person as a spell-like ability once per day.',
  'Twilight-Touched': 'Dust of twilight as a spell-like ability once per day.',
  'Assumed Aberration': 'Count as an aberration instead of humanoid when beneficial. Gain Iron Will.',
  'Cavern Dweller':
    'Adept Gatherer (Vocation) with Profession (miner). Treat its ranks as 2 higher underground.',
  Cruel: '+2 Intimidate and a bonus sphere of your choice.',
  'Duergar Weapon Training':
    'Gain Equipment with the selected training. If you already have Equipment, gain the training talent.',
  Mindbender: 'Gain Basic Magic Training in Illusion or Mind.',
  'Stone Soul': 'Gain the Body Control sphere.',
  'Anchoring Magic':
    'Basic Magic Training in Warp with Bender. Bend space only, no teleportation. Gain Plane Manipulator.',
  'Dwarven Battle Training': 'Gain the Dwarven Heritage discipline from Equipment.',
  Gearcunning:
    '+2 Perception for unusual mechanisms. Check automatically within 10 ft. Counts as stonecunning.',
  Geomystic: 'Gain Occultism with Knowledge (nature) or the Sacred Geometry alternate start.',
  'Habitual Maintenance':
    'Apply one additional blacksmith maintenance to yourself at effective level 1.',
  Miner: 'Gain Survivalism (Dredge). Place an extra square when dredging entirely on stone or metal.',
  'Minion Builder':
    'Gain Leadership (Cohort), Construct Controller and Constructor. Construct cohorts only. Use Knowledge (engineering) in place of Diplomacy for Leadership.',
  Scrutinizing: 'Gain the Investigation sphere.',
  'Superior Dwarven Make': 'Gain the Tinker sphere.',
  Tinkerer: 'Gain the Artifice sphere. ' + metal,
  'Ancient Enmity': '+1 attacks against elf humanoids.',
  'Barrow Scholar': '+2 Knowledge (religion) to identify undead, usable untrained.',
  'Barrow Warden': '+1 attacks and +1 dodge AC against undead.',
  'Behind the Veil': '+2 Bluff and Sleight of Hand with concealment or cover.',
  'Breath Weapon': 'Once per day. Choose permanent energy and shape. Reflex halves damage.',
  'Conservative Diplomacy': 'Before a Diplomacy check, you may limit your die result to the range 5–15.',
  Craftsman: metal,
  "Death's End": '+2 AC against undead and +2 saves against their spells and spell-like abilities.',
  'Deep Tradition':
    '+1 melee attacks and +1 AC against attacks of opportunity from drow, duergar, aberrations, giants or orcs.',
  'Deep Warrior': '+2 dodge AC and +2 to start or maintain grapples against aberrations.',
  'Desert Delver': 'Cold and fire resistance 1. Treat extreme temperatures as 20 degrees milder.',
  Dimdweller: '+2 Intimidate, Perception and Stealth while concealed by darkness or dim light.',
  Dusksight:
    'Low-light vision. Reroll ranged miss chance from cover in dim light and take the better result. Excludes total concealment.',
  'Fey Magic':
    'In your chosen terrain with CHA 11+, cast three druid orisons and one 1st-level druid spell as spell-like abilities, each once per day.',
  'Fey Thoughts': 'Choose two permanent class skills.',
  'Giant Hunter': giantHunter,
  'Giant Hunter (Kneecapper Training)': giantHunter,
  Healthy: '+2 saves vs. disease and poison. Cure with one fewer consecutive save (minimum one).',
  'Industrious Urbanite': 'Double progress crafting nonmagical items. +4 Profession to earn money.',
  'Iron Citizen': '+2 Diplomacy and Sense Motive. Diplomacy is a class skill.',
  'Iron Within':
    '+1 ki. Spend 1 ki as a swift action for +2 dodge AC or +20 ft. base speed for one round.',
  'Lasting Grudge': '+1 attacks against individuals who attacked you at least one day ago.',
  Lorekeeper: '+2 Knowledge (history) concerning dwarves or their enemies, usable untrained.',
  'Low-Light Vision': 'Gain low-light vision.',
  'Magic Resistant':
    'Spell resistance 5 + character level, suppressible for one round as a standard action. −2 concentration for arcane spells.',
  Minesight: 'Darkvision 90 ft. Dazzled in bright light and −2 saves against light effects.',
  Mountaineer:
    'Immune to altitude sickness. Keep DEX to AC while climbing or balancing across narrow or slippery surfaces.',
  'Poison Minion':
    'Biting you exposes the attacker to mawbane poison. Fortitude each round for 4 rounds, 1d2 CON damage, one save cures.',
  Relentless: '+2 CMB to bull rush or overrun when both parties are grounded.',
  'Rock Stepper': rockStepper,
  'Rock Stepper (Kneecapper Training)': rockStepper,
  Saltbeard:
    '+2 Profession (sailor) and Survival at sea. Against aquatic or water creatures, +1 attacks and +2 dodge AC. Greed applies only to treasure found in or under water, regardless of material.',
  'Sense Aberration':
    '+2 Knowledge (dungeoneering) and +2 Perception to spot hidden or disguised aberrations.',
  Shadowhunter:
    'Nonmagical weapons deal half damage to incorporeal foes. +2 saves to remove negative levels. Recover 2 physical ability damage per ability per day from undead attacks.',
  Shadowplay: '+1 caster level for darkness, light and shadow spells.',
  'Siege Survivor':
    'Gain Endurance and +1 attacks when you stayed still this round and your foe has not moved since its last turn.',
  'Sky Sentinel':
    'Negate higher ground attack bonuses. +1 attacks, +2 dodge AC and +2 Perception against flying creatures.',
  'Slag Child': '+2 Stealth and Survival.',
  'Spell Smasher': '+1 attacks against creatures casting spells or spell-like abilities.',
  'Spiritual Support': '+1 caster level for conjuration (healing) spells cast on allies.',
  'Stoic Negotiator': '+2 Bluff, Diplomacy and Profession (merchant).',
  Stonesinger:
    '+1 effective level for earth spells and applicable Earth domain, bloodline and stone mystery abilities. No early access.',
  Stubborn:
    '+2 Will vs. charm or compulsion spells and spell-like abilities. On failure, retry one round later to end an ongoing effect.',
  'Surface Survivalist':
    'Treat wind for checking or blowing away and one chosen climate as one step milder.',
  Tightfisted:
    '+4 CMD against disarm and steal. +2 Perception to notice theft by Sleight of Hand. A noticed attempt provokes if you are not flat-footed or have Combat Reflexes.',
  'Treasure Sense': 'Scent for copper, silver, gold and creatures made primarily of these metals.',
  Unstoppable: 'Gain Toughness and +1 Fortitude.',
  'Viscous Blood':
    'Reduce bleed and blood drain damage or drain by 1 (minimum 1). Swift action to attempt Heal on your bleeding each round.',
  'Voice in the Darkness': 'Requires CHA 13. +2 Intimidate and Stealth in dim light or darkness.',
  Wanderer: 'Gain Endurance. Climb and Swim are class skills.',
  Wyrmscourged:
    '+1 attacks and +2 dodge AC against dragons, +2 saves against their special abilities. +2 Knowledge (arcana) to identify dragons, usable untrained.',
  Xenophobic:
    'Start with Dwarven only. No INT bonus languages. Learn one language per two Linguistics ranks. +1 against non-fear mind-affecting effects.',
}
export function description(race: string, name: string) {
  if (race !== 'Dwarf' && race !== 'Duergar') return ''
  if (name === 'Languages')
    return race === 'Dwarf' ? 'Common and Dwarven.' : 'Common, Dwarven and Undercommon.'
  if (name === 'Medium' && race === 'Duergar') return 'No size adjustment.'
  return Object.hasOwn(descriptions, name) ? descriptions[name] : ''
}
