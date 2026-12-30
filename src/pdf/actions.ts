import { clean, wiki } from '../actionRules.ts'
import type { CombatAction } from '../combatActions.ts'
import raw from './actionReference.json' with { type: 'json' }

const references: Record<string, Record<string, string>> = raw

// Base powers share anchors across variants, so key by the actual action.
// Retain the sheet's calculated rolls, durations and character-specific restrictions.
const base: Record<string, string> = {
  'Alteration|Shapeshift':
    'Change form while concentrating or spend 1 SP for 1 min/CL. Unwilling target costs 1 SP and gets Fort to negate.',
  'Bear|Bear Spirit':
    'For 1 min/CL gain the animal type in addition to your own and the benefits of Endurance.',
  'Bear|Bear Strength': 'Add half CL (min 1) to attack and damage. Unarmed strike does not provoke.',
  'Blood|Blood Control':
    'Link at close range. Unwilling targets get Fort (−4 below half HP). Concentrate or spend 1 SP for 1 round/CL.',
  'Conjuration|Summon companion': 'Appears adjacent and acts on your following turn.',
  'Conjuration|Dismiss companion': 'End the summon and send the companion home.',
  'Creation|Alter · destroy or repair':
    'Touch a nonmagical, unattended object. Repair or deal 1d4 + half CL damage, bypassing hardness.',
  'Creation|Create':
    '1 SP · Form a nonmagical plant-material object in hand or adjacent, up to one Small object/CL. Concentrate up to 1 min/CL.',
  'Dark|Darkness':
    'Medium range · darkness in up to a 10 ft + 5 ft/2 CL radius. Concentrate or spend 1 SP for 1 min/CL.',
  'Dark|Meld': 'Touch · Will negates for unwilling targets.',
  'Death|Reanimate':
    'Raise an intact corpse as a zombie or skeleton for 1 min/CL. Obeys basic commands. Total active HD up to twice CL. Destroyed at 0 HP.',
  'Divination|Divine': 'Concentrate to reveal information each round in a medium-range emanation.',
  'Divination|Sense': 'Self · 1 hour/CL.',
  'Fate|Consecration': 'Moving aura centered on you, 20 ft + 5 ft/5 CL radius. SR applies.',
  'Fate|Word': 'One creature or object in close range. SR applies.',
  'Illusion|Illusion':
    'Create a visual illusion in close range. Concentrate within range, up to 1 min/CL.',
  'Illusion|Trick': 'Small, simple illusion. Lasts 1 minute/level or until dismissed unless specified.',
  'Destruction|Destructive Blast':
    'Basic blast deals bludgeoning damage. Spend 1 SP to raise damage to 1 die/CL (min 2 dice). SR applies.',
  'Enhancement|Enhance':
    'Close range · concentrate or spend 1 SP for 1 min/CL. Unwilling targets get Will to negate.',
  'Life|Invigorate': 'Touch · 1 hour. Current HP plus temporary HP cannot exceed maximum HP.',
  'Life|Restore':
    'Choose mind (dazzle, fear, stagger), body (battered, fatigue, sickness) or soul (heal 1d4 damage to one ability). Severe conditions step down.',
  'Light|Glow':
    'Touch or ranged touch within medium range · outline target for 1 min/CL, −20 Stealth. SR applies.',
  'Light|Bright Light': 'A glow within medium range sheds bright light for 30 ft + 5 ft/2 CL.',
  'Light|Lens':
    'Glow range · touch attack if unwilling. SR applies. Concentrate or spend 1 SP for 1 hour/CL.',
  'Mana|Expunge':
    'Close range · target with at least 1 SP loses 1 SP + 1/10 CL (Will negates). Spend 1 SP to also inflict spellburn for casting modifier rounds. Will each turn ends it or take additional SP damage.',
  'Mana|Manipulation':
    'Alter magic in a 10 ft + 5 ft/10 CL radius within close range. Affected caster gets Will per effect. Concentrate up to 1 round/CL or spend 1 SP for full duration.',
  'Mana|Manabond': 'Link another creature. Add one manabond talent. Concentrate up to 1 min/CL.',
  'Mana|Concentrate on a manabond': 'Sustain the link for up to 1 min/CL total.',
  'Polished Dark|Cloak':
    'Touch or close range · cloak one creature with a meld or shadow. Concentrate or +1 SP for 1 hour/CL (meld) or 1 min/CL (shadow).',
  'Polished Dark|Gloom':
    'Medium range · emanation up to 10 ft + 5 ft/2 CL radius. Concentrate or +1 SP for 1 min/CL.',
  'Protection|Ward':
    'Stationary radius up to 10 ft + 5 ft/CL around you. Concentrate or spend 1 SP for 1 round/CL.',
  'Telekinesis|Lift':
    'Close range · willing creature or unattended object. Move 20 ft + 5 ft/5 CL. Maintain concentration, range and line of effect.',
  'Telekinesis|Sustained Force': 'Lift without concentrating for up to 1 min/CL. Give simple orders.',
  'Telekinesis|Change Sustained Force orders': 'Redirect an object already under sustained force.',
  'Time|Alter Time':
    'Touch · concentrate within close range or 1 SP for 1 round/CL. Haste adds 10 ft speed (+10/5 CL) and +1 attack, AC and Reflex (+1/10 CL). Slow halves speed (min 5 ft) and penalizes those rolls by the same amount. Will negates Slow.',
  'War|Totem':
    'Fixed area centered on you, 50 ft + 5 ft/2 CL radius. Concentrate within long range or spend 1 SP for 1 min/CL.',
  'War|Rally':
    'Target within long range in your totem or sharing a mandate. Resolve before the triggering event ends.',
  'Warp|Teleport': 'Destination in sight within close range. Spend 1 SP for medium range.',
  'Weather|Control Weather':
    'Change one category within medium range, limited by enclosing walls. Concentrate or spend 1 SP for 1 min/CL.',
  'Body Control|Meditate':
    'Choose one control talent. On a covered failed check or save, use a swift or immediate action to attempt the associated skill check to endure it.',
  'Boxing|Counter Punch':
    'Strike before the next enemy rolls a non-maneuver melee attack against you before your next turn.',
  'Brute|Shove':
    'On hit, deal bludgeoning damage equal to the attack ability modifier and batter until the end of your next turn.',
  'Dual Wielding|Dual Attack':
    'Two light or one-handed weapons. Both attacks at −2 (−4 if off-hand is not light). Half STR to off-hand damage.',
  'Duelist|Blooded Strike':
    'Successful attack or disarm adds 1 bleed + 1 per 3 BAB. Stacks with other bleed.',
  'Fencing|Fatal Thrust': 'Target must be flanked by you, flat-footed or denied DEX to AC.',
  'Gladiator|Boast · Prowess':
    'Roll your next weapon attack before the end of your next turn twice and take the better result.',
  'Open Hand|Sweep': 'Does not provoke an attack of opportunity.',
  'Scoundrel|Marked Target':
    'Hit batters for 1 round and gives −1 Perception, another −1 per 4 Sleight of Hand ranks.',
  'Scout|Scout': 'Use the relevant Knowledge skill or Perception at −5. Learn weaknesses only.',
  'Subterfuge|Fast Disguise':
    'Change clothing, accessories, worn magic items and shields. −5 Disguise for delicate details or impersonation.',
  'Warleader|Begin a tactic': 'Allies in the area who see you flank if both threaten the same foe.',
  'Warleader|Maintain a tactic': 'Continue directing allies who can see you this round.',
  'Warleader|Maintain or switch tactics':
    'Continue the active tactic or switch to another known tactic.',
  'Wrestling|Snag': 'Hold a target on a hit and apply battered while held.',
}

const variants: Record<string, string> = {
  Darkvision: '1 SP · darkvision 60 ft for 1 hour/CL, or extend existing darkvision by 30 ft.',
  'Read Magic': 'Decipher magical writing. Read the same inscription later without this sense.',
  Serendipity:
    'Allies gain +1 luck to attacks, skill and ability checks, and saves. Concentrate or spend 1 SP for 1 round/CL.',
  Hallow:
    '1 SP · 1 min/CL. Pick one of your alignments. Target gains +1 sacred or profane to attacks, AC and saves vs. its opposite.',
  Telescope:
    '+2 circumstance to sight-based Perception, +1/5 CL. Increase distance per +1 DC by 10 ft/CL.',
  'Enhance Equipment':
    'Weapon, armor, shield or up to 50 grouped ammunition gain +1 enhancement, +1/4 CL (max +5). Does not stack.',
  Deflection: 'Touch · 1 hour/CL · +1 deflection AC, +1/5 CL. Will negates if unwilling. SR applies.',
  Barrier: 'Blocks movement and line of effect across the perimeter, not sight.',
  'Exhausting Strike':
    'Melee or medium ranged touch. Fatigue for 1 round/CL (Fort negates). Spend 1 SP for exhaustion for 1 min/CL (Fort reduces to 1 round of fatigue).',
  'Totem of War': 'Allies and you gain +2 circumstance to weapon damage, +1/5 CL.',
  'Commanding Aid':
    'Aid another using CL + casting ability modifier instead of your melee attack bonus.',
}

// Some powers state the payment, trigger and outcome in different paragraphs.
const special: Record<string, string> = {
  'blood#toc45':
    'Check a creature under your blood control for bleeding and health (normal, fair, poor or weak). Disease and injury can worsen the category.',
  'brute#toc11':
    'Trip all valid targets within 5 ft + 5 ft/10 BAB using one check. Can use bull rush CMB. No AoO or return trips. Expend martial focus to use as a standard action instead of full-round.',
  'dual-wielding#toc21':
    'Forgo the ranged half of a dual attack. Until next turn, spend an AoO to shoot a melee attacker. On hit, +2 dodge AC and +2 circumstance to attacks vs. that foe through your next turn. Both attacks take dual attack penalties.',
  'dual-wielding#toc22':
    'Give up one attack during Dual Attack, keeping penalties. Once/round against a melee attack, spend an AoO to roll an attack at −2 per size category foe is larger. Higher result negates hit. At BAB +10, also attack that foe on success.',
  'fate#toc102':
    'Spend 1 SP on a weapon. Damage beyond 0 HP to a subordinate or called, summoned or magically animated creature transfers to the master or caster (Will negates). Once per creature.',
  'protection#toc32':
    'Aegis · no need for air, withstand extreme pressures. +4 morale on saves vs. poison or disease. Immune to effects requiring breathing.',
  'warleader-sphere#toc19':
    'After a successful attack action, shout as a swift action or expend martial focus to shout as a free action.',
  'destruction#toc28':
    'Make one weapon attack. On a hit apply the blast to the same target (one chosen target for scatter). Minimum standard action. Only a normal ranged attack provokes.',
  'enhancement#toc21':
    'Wake target and suppress fatigue. Exhaustion becomes fatigue, or spend 1 SP to suppress it too. Carrying capacity ×2 (+1 per 5 CL). Add CL to CON for time running or holding breath.',
  'protection#toc74':
    'When a spell or sphere ability targets only your aegis bearer, before any attack or save, spend 1 SP and sacrifice an aegis on them. Magic skill check vs. caster’s MSD to redirect it to the caster.',
  'protection#toc71':
    'After a save, dismiss an aegis on that creature to reroll. The second result stands.',
  'shield#toc22':
    'When a melee attack misses a creature using your Active Defense, bull rush the attacker even off turn. You may add your shield bonus to the check.',
  'practitioner-feats#toc83':
    'Expend martial focus to ready an attack action to interrupt casting within your weapon’s reach or range. One interruption per casting attempt.',
  'navigation#toc47':
    'Allies in your pathing may adjust falling speed by 50 ft/round (min 10) and move 5 ft horizontally per 20 ft fallen. Add that much again per 2 associated skill ranks. Slower halves fall damage, faster doubles it. No damage at 10 ft/round.',
  'artifice#toc13':
    'Adopt as a swift action. While active, observe a lock as a swift action to tell if open, closed or jammed, or as a standard action to also learn its quality.',
  'warp#toc6': '1 SP · Teleport up to 5 ft per 2 CL (min 5 ft). Range-increasing talents do not apply.',
}
const classNotes: Record<string, string> = {
  'Paladin|lay on hands':
    '1 use · one free hand. Heal 1d6 per 2 paladin levels. Against undead, use a melee touch attack to deal that damage instead.',
  'Paladin|smite evil':
    '1 use · against evil, add CHA bonus to attack and deflection AC, level to damage and bypass DR. Double damage bonus on first hit vs. undead, evil dragons and evil-subtype outsiders. Ends on target death or rest to regain uses.',
  'Brawler|martial flexibility':
    '1 minute · spend 1 use per combat feat. Meet prerequisites, including through other feats chosen together.',
  'Inquisitor|bane':
    'Imbue a wielded weapon with bane or change its target type (also subtype for humanoids and outsiders). Up to inquisitor level rounds/day, split as desired.',
  'Inquisitor|discern lies':
    'Detect deliberate lies as discern lies. Up to inquisitor level rounds/day, split as desired.',
  'Ninja|ki pool':
    'Spend 1 ki for an extra attack at highest bonus on a full attack, +20 ft speed for 1 round or +4 insight to Stealth for 1 round.',
  'Cleric|channel energy':
    '1 use · present holy symbol. Heal or harm living or undead creatures according to energy type. 1d6 + 1d6/2 levels after 1st. Will halves damage. Does not provoke.',
}
const feats: Record<string, string> = {
  'power attack':
    'Before rolling, take −1 melee attack/CMB for +2 melee damage until next turn. Scale each 4 BAB. Damage ×1½ two-handed, ×½ off-hand.',
  'deadly aim':
    'Before rolling, take −1 ranged attack for +2 damage until next turn. Scale each 4 BAB. Excludes touch attacks and effects without HP damage.',
  'combat expertise':
    'On a melee attack or full attack, take −1 melee attack/CMB for +1 dodge AC until next turn. Scale each 4 BAB.',
  'vital strike':
    'On an attack action, roll weapon damage dice twice. Extra dice are not multiplied on a critical hit.',
  'rapid shot': 'Ranged full attack · one extra attack at highest BAB, −2 to all attacks.',
  'stunning fist':
    'Declare before an unarmed attack. Spend a use even on a miss. On damage, Fort (DC 10 + half level + WIS) or stunned for 1 round.',
  cleave:
    'Single melee attack. On hit, attack an adjacent foe also within reach at the same bonus. −2 AC until next turn.',
  'great cleave':
    'On each melee hit, attack another adjacent foe within reach. Once per foe. −2 AC until next turn.',
}

export function actionText(r: CombatAction) {
  const name = clean(r.name)
  const classKey = r.source + '|' + name.split(/ [+-]?\d|:/)[0]
  const link = r.url.startsWith(wiki) ? r.url.slice(wiki.length) : ''
  const key = r.source + '|' + r.name
  const indexed = r.note.startsWith('Check trigger and cost')
  const talent = indexed || !!r.feature || !!r.key?.startsWith('Granted ')
  const rule = (indexed && references[classKey]) || (talent && link ? references[link] : undefined)
  const timing = r.note.match(/Extended Casting · normally ([a-z-]+)/)?.[1] ?? r.type.toLowerCase()
  const cue =
    (!r.manual && classNotes[classKey]) ||
    (talent && special[link]) ||
    rule?.[timing] ||
    rule?.base ||
    (rule && !r.manual && (indexed || Object.keys(rule).length === 1) ? Object.values(rule)[0] : '')
  let note = r.manual ? r.note : r.note.replace(/^(Check trigger and cost|Check activation)( · |$)/, '')
  if (cue && !r.manual)
    note = note.replace(
      /^(Regain martial focus after two or more hits in a barrage|Expend focus · special barrage in a close-range cone|Apply an enhancement|Apply an aegis|Create a ward|Modify a destructive blast|Shape a destructive blast|Use Ghost Strike|Shapeshift|Grant a sense|Use Charm|After a qualifying trigger with martial focus|Rally a qualifying target|Weapon attack with a strike)( · |$)/,
      '',
    )
  const specific = !r.manual && talent && Object.hasOwn(feats, name) ? feats[name] : ''
  const variant = note.split(' · ').find((n) => Object.hasOwn(variants, n))
  const info = specific || cue || (!talent && base[key])
  const condition =
    link === 'practitioner-feats#toc83' && timing === 'swift' && 'Requires taking the feat twice'
  return [
    r.source !== r.name && r.source,
    condition,
    note,
    info,
    !talent && variant && variants[variant],
  ]
    .filter(Boolean)
    .join(' · ')
}
