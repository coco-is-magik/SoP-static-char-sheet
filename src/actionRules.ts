import type { Actor } from './model.ts'
import {
  boundCreatureGrant,
  featureActive,
  bab,
  casting,
  castingChoices,
  eligible,
  progression,
  sphereLevel,
} from './progression.ts'
import { effectiveRanks, sphereTraining } from './training.ts'
import { limits as rosterLimits } from './roster.ts'
import { running } from './effects.ts'
import spheres from './spheresData.json' with { type: 'json' }

export const timings = [
  'Standard',
  'Move',
  'Swift',
  'Immediate',
  'Full-round',
  'Free',
  'Attack of opportunity',
  'No action',
  'Part of another action',
  '1 round',
  'Longer',
  'Check timing',
] as const
export type Timing = (typeof timings)[number]
export type Entry = {
  type: Timing
  name: string
  source: string
  note: string
  url: string
  core?: boolean
}
export const wiki = 'https://spheresofpower.wikidot.com/'
const pf = 'https://legacy.aonprd.com/coreRulebook/combat.html'
export const sphereData: Record<
  string,
  { kind: string; url: string; actions: string[]; talents: Record<string, string> }
> = spheres
export const clean = (s: string) =>
  s
    .split(/ \[| \(/)[0]
    .trim()
    .toLowerCase()

// Pathfinder Core Rulebook, Actions in Combat and Special Attacks.
// A melee replacement or a rider is not another action to pay for.
const basics: Partial<Record<Timing, (string | [string, string])[]>> = {
  Standard: [
    ['Attack', 'One melee, ranged or unarmed attack'],
    ['Aid another', 'Help an ally attack, defend or use a skill'],
    ['Ready an action', 'Specify a trigger and a standard, move, swift or free action'],
    ['Total defense', '+4 dodge AC for 1 round · no attacks of opportunity'],
    ['Feint', 'Bluff against an opponent'],
    'Bull rush',
    'Dirty trick',
    'Drag',
    'Grapple',
    'Maintain or escape a grapple',
    'Overrun',
    'Reposition',
    'Steal',
    ['Demoralize', 'Intimidate a foe within 30 ft who can see and hear you'],
    ['Charge or withdraw at reduced speed', 'Only when limited to a standard action · move up to speed'],
    'Stabilize a dying creature',
    'Drink a potion or apply an oil',
    'Read a scroll',
    ['Activate a magic item', 'Unless the item specifies another action'],
    'Draw a hidden weapon',
    'Light a torch with a tindertwig',
    'Start or complete a full-round action',
  ],
  Move: [
    ['Move', 'Up to your speed'],
    'Stand up from prone',
    'Open or close a door',
    'Pick up an item',
    'Retrieve a stored item',
    'Move a heavy object',
    'Draw a weapon',
    'Sheathe a weapon',
    'Ready or drop a shield',
    'Load a hand or light crossbow',
    'Mount or dismount',
    'Control a frightened mount',
    ['Seek a stimulus', 'Make an intentional Perception check'],
  ],
  'Full-round': [
    'Full attack',
    ['Charge', 'Move at least 10 ft, up to twice speed, then attack'],
    ['Withdraw', 'Up to twice speed · first square protected against visible foes'],
    ['Run', 'Straight line · up to 4× speed, or 3× in heavy armor or with a heavy load'],
    'Deliver a coup de grace',
    'Escape from a net',
    'Extinguish flames',
    'Light a torch',
    'Load a heavy or repeating crossbow',
    'Lock or unlock a weapon in a locked gauntlet',
    'Prepare to throw a splash weapon',
  ],
  Free: ['Draw ammunition', 'Drop an item', 'Drop prone', 'Speak briefly', 'Release a grapple'],
  'Attack of opportunity': [['Make a melee attack', 'When a foe provokes in your threatened area']],
  'No action': [
    ['5-foot step', 'Only if you take no other movement this round'],
    'Delay',
    'Identify a creature with Knowledge',
  ],
  'Part of another action': [
    ['Fight defensively', 'With an attack or full attack · −4 attacks, +2 dodge AC'],
    ['Trip, disarm or sunder', 'In place of a melee attack'],
    ['Bull rush or overrun', 'May replace the attack on a charge'],
    ['Use Stealth', 'Usually as part of movement'],
  ],
}
export function slower(type: Timing): Timing {
  switch (type) {
    case 'Swift':
    case 'Immediate':
      return 'Move'
    case 'Move':
      return 'Standard'
    case 'Standard':
      return 'Full-round'
    case 'Full-round':
      return '1 round'
    case '1 round':
      return 'Longer'
    default:
      return type
  }
}

export function actionRules(
  a: Actor,
  known: Set<string>,
  has: (n: string, sphere?: string) => boolean,
  drawbacks: Map<string, Set<string>>,
  choices: ReturnType<typeof castingChoices>,
) {
  const rows: Entry[] = []
  const active = (n: string) => choices.active.has(n)
  const easy = active('Easy Focus')
  const extended = choices.counts.get('Extended Casting') || 0
  const packages = sphereTraining(a)
  const cast = casting(a)
  const attackBonus = bab(a)
  const magic =
    [...known].some((n) => Object.hasOwn(spheres, n) && sphereData[n].kind === 'Magic') || cast.enabled
  const martial =
    has('Combat Training') ||
    has('Martial Focus') ||
    has('Extra Combat Talent') ||
    (!!a.details['Martial tradition'] && eligible(a, 'Combat')) ||
    a.classes.some((c) => progression(c).combat > 0 || progression(c).blended > 0)
  const use = (type: Timing, name: string, source: string, note = '', url = '', core = false) =>
    rows.push({ type, name, source, note, url, core })
  const option = (type: Timing, name: string, source: string, note = '') =>
    use(type, name, source, note, pf)
  const fastFeint = has('Fast Feint', 'Fencing')
  const fastDraw = has('Fast Draw', 'Equipment')
  const acrobatics = effectiveRanks(a, 'Acrobatics', undefined, packages)
  for (const [type, values] of Object.entries(basics)) {
    for (const value of values) {
      const [name, note] = typeof value === 'string' ? [value, ''] : value
      if (
        (name === 'Draw a hidden weapon' && fastDraw) ||
        (name === 'Feint' && (has('Improved Feint') || fastFeint)) ||
        (['Draw a weapon', 'Draw a hidden weapon'].includes(name) && has('Quick Draw')) ||
        (name === 'Light a torch' && known.has('Survivalism')) ||
        (name === 'Light a torch with a tindertwig' && known.has('Survivalism'))
      )
        continue
      const total = name === 'Total defense'
      const detail = total
        ? (acrobatics >= 3 ? '+6' : '+4') +
          ' dodge AC for 1 round · no attacks of opportunity' +
          (martial ? ' · regain martial focus' : '')
        : name === 'Fight defensively' && acrobatics >= 3
          ? note.replace('+2', '+3')
          : name === 'Withdraw' && known.has('Athletics')
            ? note + ' · regain martial focus (Athletics)'
            : name === 'Run' &&
                (has('Run') || packages.find((p) => p.sphere === 'Athletics')?.packages.includes('Run'))
              ? 'Up to 5× speed, or 4× in heavy armor or with a heavy load'
              : note
      use(type as Timing, name, 'Pathfinder', detail, pf, true)
    }
  }
  if (bab(a) >= 1)
    option(
      'Part of another action',
      'Draw a weapon or ready/drop a shield',
      'BAB +1',
      'Combine with a regular move',
    )
  if (has('Quick Draw')) {
    option('Free', 'Draw a weapon', 'Quick Draw')
    option('Move', 'Draw a hidden weapon', 'Quick Draw')
  }
  if (!fastFeint && has('Improved Feint')) option('Move', 'Feint', 'Improved Feint')
  if (has('Greater Grapple')) option('Move', 'Maintain a grapple', 'Greater Grapple')
  if (martial) {
    use(
      'Standard',
      'Regain martial focus',
      'Martial focus',
      'Take total defense · regain focus at most once per round',
      wiki + 'using-spheres-of-might#toc13',
    )
    use(
      'Part of another action',
      'Expend martial focus',
      'Martial focus',
      'Treat one Fortitude or Reflex save as a roll of 13',
      wiki + 'using-spheres-of-might#toc13',
    )
  }
  const traditional = a.classes.some(
    (c) =>
      (c.level > 0 &&
        /^(Wizard|Sorcerer|Bard|Cleric|Druid|Witch|Oracle|Magus|Summoner|Unchained Summoner|Arcanist|Inquisitor|Warpriest|Psychic|Shaman|Skald|Adept)$/.test(
          c.name,
        )) ||
      (c.level >= 4 && ['Ranger', 'Paladin', 'Bloodrager', 'Antipaladin'].includes(c.name)),
  )
  if (traditional) {
    option('Standard', 'Cast a spell', 'Spellcasting', 'For spells with a standard action casting time')
    option('Standard', 'Concentrate on a spell', 'Spellcasting', 'Maintain a traditional spell')
    option('Move', 'Direct or redirect a spell', 'Spellcasting', 'When the spell allows')
    option('Free', 'Prepare spell components', 'Spellcasting')
    if (has('Quicken Spell')) option('Swift', 'Cast a quickened spell', 'Quicken Spell')
  }
  if (magic || traditional) {
    option(
      'Free',
      'Cease concentration',
      'Concentration',
      'An effect may end when you stop concentrating',
    )
    option(
      'Standard',
      'Dismiss a dismissible spell',
      'Spellcasting',
      'Unless its effect specifies otherwise',
    )
  }
  const hold = a.conditions
    .filter((e) => running(e) && e.concentrating && !/^divine\b/i.test(e.name))
    .map((e) => e.name)
    .filter(Boolean)
  if (magic) {
    use(
      easy ? 'Move' : 'Standard',
      'Concentrate',
      easy ? 'Easy Focus' : 'Spherecasting',
      'Maintain a sphere effect that normally takes a standard action' +
        (hold.length ? ' · Tracking ' + hold.join(', ') : ''),
      wiki + (easy ? 'casting-traditions#toc293' : 'using-spheres-of-power#toc12'),
    )
    if (active('Mental Focus'))
      use(
        'Full-round',
        'Refocus',
        'Mental Focus',
        'Meditate after losing focus · provokes',
        wiki + 'casting-traditions#toc40',
      )
    if (active('Diagram Magic'))
      use(
        'Full-round',
        'Draw a magic diagram',
        'Diagram Magic',
        'Per 5-foot square',
        wiki + 'casting-traditions#toc25',
      )
  }
  const timing = (type: Timing) => (!extended ? type : extended > 1 ? 'Longer' : slower(type))
  const change = (type: Timing) =>
    timing(type) === type
      ? ''
      : 'Extended Casting · ' +
        (extended > 1
          ? 'at least 1 minute'
          : type === '1 round'
            ? '1 minute'
            : 'normally ' + type.toLowerCase())
  for (const sphere of known) {
    if (!Object.hasOwn(spheres, sphere)) continue
    const data = sphereData[sphere]
    const hasTalent = (n: string) => has(n, sphere)
    const pack = (n: string) =>
      packages.some((p) => p.sphere === sphere && p.packages.includes(n)) ||
      (sphere === 'Guardian' &&
        a.classes.some(
          (c) =>
            c.level > 0 &&
            ((c.name === 'Sentinel' && n === 'Challenge') || (c.name === 'Warden' && n === 'Patrol')),
        ))
    const lost = (n: string) => drawbacks.get(sphere)?.has(clean(n))
    const url = (toc?: number) => data.url + (toc === undefined ? '' : '#toc' + toc)
    const act = (type: Timing, name: string, note = '', toc?: number) =>
      use(type, name, sphere, note, url(toc))
    const spell = (name: string, toc: number, note = '', type: Timing = 'Standard') => {
      if (lost('Striker')) return
      act(timing(type), name, [note, change(type)].filter(Boolean).join(' · '), toc)
    }
    const tag = (name: string) =>
      a.features.some(
        (f) =>
          featureActive(a, f) &&
          f.name.toLowerCase().includes('(' + name) &&
          a.spheres.some((s) => s.id === f.sphere && s.name === sphere),
      )
    const limit = (n: string) => (lost(n) ? 'Check ' + n + ' choice' : '')
    switch (sphere) {
      case 'Alteration':
        if (!lost('Transformative Brew'))
          spell(
            'Shapeshift',
            0,
            lost('Lycanthropic')
              ? 'Self only'
              : lost('Fleshwarper')
                ? 'Others only'
                : 'Self or touched creature',
          )
        if (has('Quick Transformation') && !lost('Fleshwarper')) {
          spell('Shapeshift self', 0, 'Quick Transformation', 'Move')
          act('Move', 'Concentrate on your own shapeshift', 'Quick Transformation', 0)
        }
        break
      case 'Bear':
        spell('Bear Spirit', 0, '', 'Swift')
        act('Free', 'Bear Strength', '1 SP · when making a melee attack', 1)
        break
      case 'Blood':
        if (!lost('Cruoromancy') && !lost('Hemokinetic')) {
          spell('Blood Control', 0)
          act(
            'Standard',
            'Apply a quicken or still effect',
            limit('Limited Acceleration') || 'Active blood control · Bleed or Coagulate',
            0,
          )
        }
        break
      case 'Conjuration':
        if (!lost('Caller') && (!boundCreatureGrant(a) || rosterLimits(a).conj > 1)) {
          spell(
            'Summon companion',
            0,
            [
              lost('Elongated Summoning') ? 'Elongated Summoning · 1 minute' : '',
              '1 SP · concentrate',
              lost('Constant Link')
                ? ''
                : '+1 SP for ' + (hasTalent('Greater Summoning') ? '10 min' : '1 min') + '/CL',
            ]
              .filter(Boolean)
              .join(' · '),
            lost('Elongated Summoning') ? 'Longer' : 'Standard',
          )
          act('Free', 'Dismiss companion', '', 0)
        }
        break
      case 'Creation':
        spell('Alter · destroy or repair', 0)
        spell('Create', 3)
        break
      case 'Dark':
        if (
          ![
            'Meld Into Dark',
            'Penumbra',
            'Shadow Master',
            'Dark Domain',
            'Shadow Puppetry',
            'Collapse Manipulator',
          ].some(lost)
        )
          spell('Darkness', 0)
        spell('Meld', 2, lost('Personal Meld') ? 'Self only' : 'Darkvision')
        if (hasTalent('Quick Meld')) spell('Meld on yourself', 2, 'Quick Meld', 'Swift')
        break
      case 'Death':
        spell('Ghost Strike', 0, limit('Necromantic Limit') || 'Exhausting Strike')
        spell('Reanimate', 2, '1 SP · ' + (limit('Necromantic Limit') || 'touch a corpse'))
        break
      case 'Destruction': {
        const blast = lost('Destructive Touch')
          ? 'Melee touch only'
          : lost('Shape Focus')
            ? 'Requires a blast shape'
            : 'Melee or ranged touch'
        spell('Destructive Blast', 0, blast)
        if (hasTalent('Gather Energy'))
          spell('Destructive Blast · Gather Energy', 0, 'Reduce cost by 1 SP, minimum 0', 'Full-round')
        if (hasTalent('Energetic Response') && !extended)
          act('Attack of opportunity', 'Destructive Blast', 'Energetic Response', 0)
        break
      }
      case 'Divination': {
        if (lost('Divining Concoction')) break
        const hidden = lost('Hidden Magic')
        const limited = limit('Limited Divination')
        if (!hidden || tag('sense'))
          spell('Sense', 25, limited || (hidden ? 'Learned senses only' : 'Read Magic · 1 SP'))
        const mind = has('Tabulated Mind')
        const quick = mind && easy
        act(
          'Longer',
          'Divine',
          '1 minute · ' +
            (limited ||
              (hidden ? 'Alternate divinations only' : 'detect magic or use an alternate divination')),
          0,
        )
        spell('Divine', 0, '1 SP to shorten the initial casting' + (limited ? ' · ' + limited : ''))
        act(
          quick ? 'Standard' : 'Full-round',
          'Concentrate on Divine',
          mind
            ? (quick ? 'Tabulated Mind + Easy Focus' : 'Tabulated Mind') +
                ' · swift and immediate actions allowed'
            : 'Flat-footed · only free actions allowed',
          0,
        )
        if (mind) {
          act(
            'Free',
            'Speed up Divine concentration',
            'Tabulated Mind · 1 SP for ' + sphereLevel(a, sphere) + ' rounds',
            122,
          )
          act(
            quick ? 'Move' : 'Standard',
            'Concentrate on Divine',
            'Tabulated Mind' + (quick ? ' + Easy Focus' : '') + ' · while the 1 SP reduction is active',
            122,
          )
        }
        break
      }
      case 'Enhancement':
        if (!lost('Special Delivery'))
          spell(
            'Enhance',
            0,
            lost('Personal Magics') ? 'Self or own equipment only' : 'Enhance Equipment',
          )
        break
      case 'Fallen Fey':
        spell('Fey-Link', 1, '1 min/CL', 'Swift')
        act('Free', 'Activate a fey-blessing', '1 SP · while Fey-Link is active', 1)
        break
      case 'Fate':
        if (!lost('Luckless') || tag('consecration'))
          spell('Consecration', 0, lost('Luckless') ? 'Learned consecrations' : 'Serendipity')
        if (!lost('Sanctified')) spell('Word', 2, lost('Neutrality') ? 'Learned words' : 'Hallow')
        if (has('Sword Of Omens'))
          act(
            easy ? 'Swift' : 'Move',
            'Concentrate on a consecration',
            'Sword of Omens' + (easy ? ' + Easy Focus' : ''),
            0,
          )
        if (hasTalent('Get a Word In') && !lost('Sanctified'))
          spell('Word', 2, 'Get a Word In · eligible words last 1 round', 'Immediate')
        break
      case 'Illusion':
        if (!lost('Glamered Brew')) {
          spell('Illusion', 0, lost('Disappearance') ? 'Suppression only' : '1 SP')
          spell('Trick', 3, lost('Disappearance') ? 'Suppression only' : 'Minor figment or glamer')
        }
        break
      case 'Life':
        if (lost('Medicinal')) break
        spell(
          'Cure',
          0,
          '1 SP · ' +
            (limit('Limited Restoration') ||
              (lost('Slow Recovery')
                ? 'Requires Revitalize'
                : 'touch · heal 1d8 + ' + sphereLevel(a, sphere))),
        )
        spell(
          'Invigorate',
          1,
          limit('Limited Restoration') ||
            'Injured target · up to ' + Math.max(1, sphereLevel(a, sphere)) + ' temporary HP',
        )
        spell('Restore', 2, '1 SP · ' + (limit('Limited Restoration') || 'touch'))
        if (hasTalent('Self-Renewal') && !extended)
          for (const n of ['Cure', 'Restore']) spell(n, 29, 'Self-Renewal · self only · +1 SP', 'Swift')
        if (hasTalent('Sudden Invigoration'))
          spell('Invigorate', 31, 'Sudden Invigoration · 1 SP · before or after damage', 'Immediate')
        break
      case 'Light':
        if (!lost('Lens Focus') && !lost('Luminous Form')) spell('Glow', 0)
        if (!lost('Lens Focus')) spell('Bright Light', 1, 'Can combine with Glow')
        if (!lost('Light Focus')) spell('Lens', 2, 'Telescope')
        break
      case 'Mana':
        spell('Expunge', 0, 'Spellburn')
        spell('Manipulation', 4, 'Shuffle')
        spell('Manabond', 2, 'Touch · 1 SP', 'Move')
        spell('Manabond', 2, 'On a successful targeted expunge or manipulation costing SP', 'Swift')
        act('Swift', 'Concentrate on a manabond', '', 2)
        break
      case 'Mind':
        if (!lost('Inward Focus') && !lost('Addling Brew'))
          spell('Charm', 0, lost('Empath') ? 'Learned charms' : 'Suggestion')
        break
      case 'Nature':
        for (const [i, [packName, list]] of [
          ['Air', 'Breeze, Gust of Wind, Purify Air'],
          ['Earth', 'Bury, Dust Storm, Tremor'],
          ['Fire', 'Affect Fire, Create Fire, Manipulate Lava'],
          ['Metal', 'Magnetize, Recover Ore, Reforge'],
          ['Plant', 'Entangle, Harvest, Pummel'],
          ['Water', 'Fog, Freeze, Vortex'],
        ].entries())
          if (pack(packName)) spell('Geomancing · ' + packName, i + 1, limit('Limited Nature') || list)
        if (!packages.some((t) => t.sphere === sphere && t.packages.length))
          spell('Geomancing', 0, 'Choose a Nature package')
        break
      case 'Polished Dark':
        spell('Cloak', 0)
        spell('Gloom', 3)
        break
      case 'Protection':
        spell(
          'Aegis',
          0,
          '1 SP · ' +
            (limit('Limited Protection') ||
              (lost('Alternate Aegis') ? 'Learned aegides' : 'Deflection')),
        )
        spell('Ward', 2, limit('Limited Protection') || 'Barrier')
        if (hasTalent('Instant Guard')) spell('Aegis', 0, 'Instant Guard · lasts 1 round', 'Immediate')
        if (hasTalent('Reactive Barrier')) {
          spell('Reactive Barrier', 3, 'Spend 1 SP')
          spell('Reactive Barrier', 3, 'Instead of spending 1 SP', 'Full-round')
        }
        break
      case 'Technomancy':
        spell('Sprite', 0, 'Place in a technological target')
        break
      case 'Telekinesis':
        if (lost('Gravity')) break
        spell('Lift', 0)
        if (!lost('Passive Telekinesis'))
          spell('Bludgeon', 1, 'Can combine with concentration using the longer action')
        spell('Catch a projectile', 2, 'Often readied')
        act('Free', 'Sustained Force', '1 SP', 4)
        act('Move', 'Change Sustained Force orders', '', 4)
        if (hasTalent('Idle Concentration'))
          act('Swift', 'Concentrate on telekinesis', 'Idle Concentration · hold motionless only', 0)
        break
      case 'Time':
        if (!lost('Temporal Blade') && !lost('Temporal Brew'))
          spell('Alter Time', 0, limit('Altered Time') || 'Haste or Slow')
        break
      case 'Veilweaving':
        act('Swift', 'Condense or draw essence', '', 6)
        break
      case 'War':
        if (!['Battle Manipulation', 'Small Unit Strategist', 'Mark of Victory'].some(lost))
          spell('Totem', 0, lost('Alternate Totem') ? 'Learned totems' : 'Totem of War')
        if (!lost('Commando'))
          spell('Rally', 2, lost('Alternate Rally') ? 'Learned rallies' : 'Commanding Aid', 'Immediate')
        break
      case 'Warp':
        if (lost('Bender')) break
        spell(
          'Teleport',
          0,
          lost('Personal Warp')
            ? 'Self only'
            : lost('Taxing Teleport')
              ? 'Must pay for extended range'
              : 'Self or touched willing creature',
        )
        if (hasTalent('Quick Teleport'))
          spell('Teleport', 0, 'Quick Teleport · +1 SP · must include yourself', 'Move')
        if (hasTalent('Pouncing Teleport'))
          spell(
            'Pouncing Teleport',
            0,
            'Increase casting time in place of 1 SP · attack after teleporting yourself',
            'Full-round',
          )
        break
      case 'Weather':
        spell('Control Weather', 0, 'Wind, temperature or precipitation')
        break
      case 'Alchemy':
        if (pack('Poison')) {
          act('Standard', 'Create poison', 'May also apply it to a weapon', 1)
          act('Move', 'Create poison', 'With alchemist’s lab or crafting kit', 1)
        }
        break
      case 'Pilot':
        if (pack('Terrestrial')) act('Move', 'Mount or dismount a vessel', 'Regain martial focus', 7)
        break
      case 'Tech':
        if (tag('routine') || tag('gadget, routine'))
          act('Swift', 'Attach routine storage device', 'Upload or download a routine to your gadget', 7)
        break
      case 'Barrage':
        if (hasTalent('Intercepting Shot')) {
          act('Standard', 'Ready Intercepting Shot', 'Shoot down a ranged attack', 9)
          if (hasTalent('Vigilant Sharpshooter'))
            act(
              'Attack of opportunity',
              'Intercepting Shot',
              'Vigilant Sharpshooter · attack crosses threatened area',
              9,
            )
        }
        if (hasTalent('Vigilant Sharpshooter'))
          act(
            'Attack of opportunity',
            'Ranged or thrown attack',
            'Vigilant Sharpshooter · maintain focus',
          )
        act(
          'Standard',
          'Barrage',
          'Special attack · two ranged attacks at −2' +
            (bab(a) >= 6 ? ' · expend focus for extra attacks' : ''),
          1,
        )
        break
      case 'Barroom':
        if (!lost('Alcoholic'))
          act(
            'Standard',
            'Brutal Breaker',
            'Grab an unattended object within reach and attack with it',
            0,
          )
        if (!lost('Teetotaler')) {
          act('Standard', 'Hard Drinker', 'Imbibe alcohol to gain drunk status', 1)
          act('Move', 'Retrieve and drink', 'Alcohol, elixir or potion · no provocation', 1)
        }
        if (hasTalent('Rapid Drinker')) {
          act('Swift', 'Retrieve and drink', 'Rapid Drinker · no move-action drink this turn', 1)
          act(
            'Free',
            'Retrieve and drink',
            'Rapid Drinker · expend focus · no move-action drink this turn',
            1,
          )
        }
        break
      case 'Beastmastery':
        if (pack('Ride') && !lost('Offensive Rider'))
          act(
            'Attack of opportunity',
            'Defensive Rider',
            'Ride check when your mount is attacked or makes a Reflex save',
            4,
          )
        if (pack('Handle Animal')) {
          const rapid = hasTalent('Rapid Handle')
          act(
            rapid ? 'Swift' : 'Move',
            'Handle an animal',
            rapid ? 'Rapid Handle · known trick' : 'Known trick',
            1,
          )
          act(
            rapid ? 'Standard' : 'Full-round',
            'Push an animal',
            rapid ? 'Rapid Handle · untrained trick' : 'Untrained trick',
            1,
          )
        }
        break
      case 'Berserker':
        if (!lost('Undying') && !lost('Savage Offense'))
          act(
            'Free',
            'Berserking',
            'Start of turn · −2 AC for ' + (3 + attackBonus) + ' temporary HP',
            0,
          )
        act(
          'Standard',
          'Brutal Strike',
          'Special attack · melee' +
            (lost('Unbattered') ? '' : ' · batter on damage') +
            (attackBonus ? ' · expend focus for +' + 2 * attackBonus + ' damage' : ''),
          1,
        )
        if (hasTalent('Extended Exertion'))
          act('Full-round', 'Brutal Strike', 'Extended Exertion · combine two exertions', 1)
        break
      case 'Boxing':
        act('Standard', 'Counter Punch', 'Ready a light melee attack', 0)
        break
      case 'Brute':
        if (!lost('Burly')) {
          act('Move', 'Shove', 'Move up to half speed and make a melee touch attack', 0)
          act('Part of another action', 'Shove', 'In place of the attack on a charge', 0)
        }
        if (hasTalent('Quick Force')) {
          for (const n of ['Bull rush', 'Drag', 'Reposition']) {
            act(
              'Move',
              n,
              'Quick Force · ' +
                (bab(a) >= 10 ? 'move with the target' : 'need movement left to follow'),
              21,
            )
            act('Swift', n, 'Quick Force · expend focus', 21)
          }
        }
        break
      case 'Dual Wielding':
        if (!['Arrow Juggle', 'Dancer', 'Guarded Shooter', 'Versatile Weapon-Wielder'].some(lost))
          act('Standard', 'Dual Attack', 'Attack action with an off-hand attack', 0)
        break
      case 'Duelist':
        if (!lost('Disarming Duelist'))
          act('Part of another action', 'Blooded Strike', 'Attack action or attack of opportunity', 0)
        break
      case 'Equipment':
        if (fastDraw) {
          act(
            'Part of another action',
            'Draw a weapon',
            'Fast Draw · with its attack, including splash weapons',
            27,
          )
          if (!has('Quick Draw')) act('Move', 'Draw a hidden weapon', 'Fast Draw', 27)
        }
        break
      case 'Fencing':
        if (!['Distracting', 'Defensive Style', 'Active Defense'].some(lost))
          act(
            'Part of another action',
            'Fatal Thrust',
            '+' +
              (1 + Math.floor(attackBonus / 5)) +
              'd6 precision · qualifying attack action or attack of opportunity within 30 ft',
            0,
          )
        if (fastFeint)
          act(
            'Move',
            'Feint',
            'Fast Feint · expend focus after success to move up to speed once per round',
          )
        break
      case 'Gladiator':
        if (!lost('Humble Combatant'))
          act(
            'Immediate',
            'Boast · Prowess',
            'Maintain focus · critical hit, enemy dropped or successful maneuver',
            0,
          )
        if (!lost('Braggart'))
          act(
            hasTalent('Master of Fear') ? 'Standard' : 'Full-round',
            'Strike Fear',
            hasTalent('Master of Fear')
              ? 'Master of Fear · no focus cost'
              : 'Expend focus or take −10 on Intimidate',
            3,
          )
        break
      case 'Guardian': {
        const swift = hasTalent('Swift Guardian')
        const challenge =
          'One visible creature · ' +
          (3 + Math.floor(attackBonus / 2)) +
          ' rounds · +2 to attack only you, −' +
          (2 + Math.floor(attackBonus / 4)) +
          ' if excluding you'
        if (pack('Challenge') && !lost('Indifferent Defender')) {
          act(
            swift ? 'Swift' : 'Move',
            'Challenge',
            (swift ? 'Swift Guardian · ' : '') + challenge,
            swift ? 24 : 0,
          )
          act(
            swift ? 'Free' : 'Swift',
            'Challenge',
            (swift ? 'Swift Guardian · ' : '') + 'expend martial focus',
            swift ? 24 : 0,
          )
        }
        if (pack('Patrol') && !lost('Indifferent Defender')) {
          act(
            swift ? 'Standard' : 'Full-round',
            'Patrol',
            (swift ? 'Swift Guardian · ' : '') +
              'maintain martial focus · +' +
              (5 + 5 * Math.floor(attackBonus / 4)) +
              ' ft threatened area',
            swift ? 24 : 1,
          )
          if (swift) act('Move', 'Patrol', 'Swift Guardian · expend martial focus', 24)
        }
        break
      }
      case 'Lancer':
        act('Part of another action', 'Impale', 'Melee attack action · −2 to hit · lethal damage', 0)
        break
      case 'Open Hand':
        act('Move', 'Sweep', 'Trip at −2 without a manufactured weapon', 0)
        break
      case 'Scoundrel':
        act('Swift', 'Marked Target', 'Melee touch attack', 1)
        break
      case 'Scout':
        if (!lost('Hidden Eyes')) act('Swift', 'Scout', 'Identify weaknesses · DC 10 + CR', 0)
        break
      case 'Shield':
        if (!lost('Passive Blocker'))
          act(
            'Attack of opportunity',
            'Active Defense',
            '+' +
              (2 + Math.floor(bab(a) / 4)) +
              ' shield AC · before the roll, with a shield, aware and not flat-footed',
            0,
          )
        break
      case 'Sniper':
        act(
          'Standard',
          'Deadly Shot',
          'Special attack · one snipe · expend focus for +' +
            (1 + Math.floor(attackBonus / 4)) +
            'd10 damage (d6 vs touch AC or with scatter)',
          0,
        )
        break
      case 'Tinker':
        act(has('Quick Draw') ? 'Free' : 'Swift', 'Attach a battery', 'Gizmo in your possession', 0)
        break
      case 'Trap':
        if (!lost('Battle Trapper')) {
          if (lost('Slow Worker')) act('Longer', 'Set a trap', 'Slow Worker · at least 1 minute')
          else {
            act('Full-round', 'Set a trap', limit('Focused Trapper') || 'Dart or snare')
            act('Standard', 'Set a trap', 'While focused')
            if (hasTalent('Rapid Placement')) act('Move', 'Set a trap', 'Rapid Placement · expend focus')
          }
        }
        break
      case 'Warleader':
        if (!lost('Barbaric Shout')) {
          act('Move', 'Begin a tactic', 'Aggressive Flanking', 0)
          act('Move', 'Maintain a tactic', '', 0)
          act('Swift', 'Maintain or switch tactics', '', 0)
        }
        if (!lost('Meek Leader')) {
          act(
            'Standard',
            'Shout',
            'Fierce Shout · +' +
              (1 + Math.floor(effectiveRanks(a, 'Diplomacy', undefined, packages) / 2)) +
              ' morale damage on first attack each turn',
            3,
          )
          act('Move', 'Warn allies', 'Before shouting', 2)
        }
        break
      case 'Wrestling':
        if (!lost('Jobber')) act('Swift', 'Snag', 'Melee touch attack', 0)
        break
      case 'Artifice':
        act('Swift', 'Cobbled Creation', 'Adopt approach', 1)
        act(
          hasTalent('Greater Trinkets') ? 'Standard' : 'Full-round',
          'Make a trinket',
          (hasTalent('Greater Trinkets') ? 'Greater Trinkets · ' : '') +
            'while maintaining Cobbled Creation',
          1,
        )
        act('Longer', 'Make a trinket', '1 minute · artisan’s kit', 0)
        break
      case 'Bluster':
        act('Standard', 'Quip', 'Target in close range', 1)
        break
      case 'Body Control':
        act('Swift', 'Meditate', 'Adopt approach', 0)
        act('Move', 'Meditate', 'Adopt approach', 0)
        act('Free', 'Abandon meditation', 'Even off turn', 0)
        break
      case 'Communication':
        act('Standard', 'Build Rapport', 'Non-hostile creature within 30 ft', 1)
        act('Move', 'Build Rapport', 'If you know a motivation', 1)
        act('Swift', 'End rapport', '', 1)
        break
      case 'Herbalism':
        if (pack('Herbal')) act('Swift', 'Naturalist’s Eye', 'Adopt approach', 3)
        if (pack('Remedy')) act('Swift', 'Physician’s Efficacy', 'Adopt approach', 6)
        break
      case 'Infiltration':
        act('Standard', 'Fast Sabotage', 'Disable Device task taking up to 2d4 rounds', 0)
        act('Swift', 'Light Step', 'While using Stealth', 1)
        break
      case 'Investigation':
        act('Swift', 'Analyze', 'Target in close range', 0)
        act('Swift', 'Scrutinize', 'Adopt approach', 3)
        break
      case 'Navigation':
        act('Standard', 'Pathing', 'Clear Shot', 1)
        act('Longer', 'Acclimate', '10 minutes', 0)
        break
      case 'Occultism':
        act('Swift', 'Attuned', 'Adopt approach', 0)
        break
      case 'Performance':
        if (pack('Act'))
          act(
            hasTalent('Flowing Theatrics') ? 'Swift' : 'Move',
            'Begin an act',
            (hasTalent('Flowing Theatrics') ? 'Flowing Theatrics · ' : '') +
              'adopt its approach · provokes',
            1,
          )
        if (pack('Dance')) act('Move', 'Begin a dance', 'Move up to half speed', 2)
        if (pack('Instrumental')) {
          act('Standard', 'Play an instrument', '30-ft radius', 3)
          act('Move', 'Maintain instrumental performance', '', 3)
        }
        if (pack('Lyric')) act('Standard', 'Perform a lyric', 'One creature within close range', 4)
        break
      case 'Spellhacking':
        for (const type of ['Swift', 'Immediate'] as const)
          act(type, 'Control Mishap', 'Failed item activation or spell concentration check', 2)
        act('Standard', 'Hack Magic', 'Touch with a hacking instrument', 4)
        break
      case 'Study':
        act('Immediate', 'Theorize', 'After successfully recalling information', 2)
        break
      case 'Subterfuge':
        act('Swift', 'Confident Subtlety', 'Adopt approach', 1)
        act('Full-round', 'Fast Disguise', '', 2)
        break
      case 'Survivalism':
        act('Standard', 'Light a torch', 'Canny Survivor', 0)
        act('Move', 'Light a torch', 'With a tindertwig', 0)
        if (pack('Dredge')) act('Full-round', 'Dredge', 'While moving', 2)
        break
    }
  }
  return { rows, timing, change }
}
