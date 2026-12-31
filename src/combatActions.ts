import { innateCurse } from './innateCurse.ts'
import { type Actor, wikiLink } from './model.ts'
import { derived } from './derived.ts'
import { displayedGrants } from './acquisitions.ts'
import { conscriptFlexibilityLimit, scaledPowers } from './classPowers.ts'
import { knownSpheres, attacks } from './play.ts'
import { bab, castingChoices, grants, featureActive, table } from './progression.ts'
import { racialUses } from './traits.ts'
import { featUrls } from './featCatalog.ts'
import { racialGifts, ancestryState } from './ancestry.ts'
import { ratfolk, ratRule } from './ratfolk.ts'
import { actionRules, clean, timings, sphereData, wiki, type Timing, type Entry } from './actionRules.ts'
import raw from './actionTimes.json' with { type: 'json' }
import classes from './classActions.json' with { type: 'json' }

const index: Record<string, string[]> = raw
const byClass: Record<string, Record<string, string[]>> = classes
export type CombatAction = Entry & { feature?: string; key?: string; manual?: string }
type Pick = {
  name: string
  sphere: string
  category: string
  source: string
  url: string
  feature?: Actor['features'][number]
}
type Activation = [Timing, string?]
const join = (...values: (string | undefined | false)[]) => values.filter(Boolean).join(' · ')
const title = (s: string) => s.replace(/^./, (c) => c.toUpperCase())
const normalized = (s: string) => clean(s).split(/ [+-]?\d|:/)[0]

export function parseAction(value: string): Timing | undefined {
  const key = value.toLowerCase().trim()
  if (!key) return
  if (/^(?:full[ -]?round|full attack)/.test(key)) return 'Full-round'
  if (/^(?:one|1) round/.test(key)) return '1 round'
  if (/^(?:aoo|attack of opportunity)/.test(key)) return 'Attack of opportunity'
  if (/^(?:special )?attack action/.test(key)) return 'Standard'
  if (/^(?:none|no action)/.test(key)) return 'No action'
  if (/^(?:\d+|one) (?:minutes?|hours?|rounds?)/.test(key)) return 'Longer'
  return timings.find((t) => key === t.toLowerCase() || key.startsWith(t.toLowerCase() + ' '))
}

function urlFor(p: Pick) {
  if (p.url) return wikiLink(p.url)
  if (p.category === 'Feat' && Object.hasOwn(featUrls, p.name)) return featUrls[p.name]
  if (!Object.hasOwn(sphereData, p.sphere)) return ''
  const { url, talents } = sphereData[p.sphere]
  const found = Object.hasOwn(talents, p.name)
    ? p.name
    : Object.keys(talents).find((n) => clean(n) === clean(p.name))
  return found ? url + '#' + talents[found] : url
}

// Entries with changes to other actions are handled at their point of use.
// Do not list an extra activation for spending a feat or selecting a passive.
const applied = new Set([
  'swift guardian',
  'rapid handle',
  'rapid drinker',
  'quick force',
  'fast feint',
  'fast draw',
  'intercepting shot',
  'vigilant sharpshooter',
  'sudden invigoration',
  'self-renewal',
  'greater trinkets',
  'tabulated mind',
  'sword of omens',
  'quick teleport',
  'instant guard',
  'quick meld',
  'gather energy',
  'idle concentration',
  'get a word in',
  'reactive barrier',
  'energetic response',
  'master of fear',
  'rapid placement',
  'extended exertion',
  'quick transformation',
  'quick draw',
  'improved feint',
  'greater grapple',
  'run',
])
const passive = new Set([
  'iron will',
  'great fortitude',
  'lightning reflexes',
  'toughness',
  'improved initiative',
  'dodge',
  'weapon finesse',
  'weapon focus',
  'skill focus',
  'extra combat talent',
  'extra magic talent',
  'extra skill talent',
  'extra spell points',
  'extra companion',
  'improved unarmed strike',
  'point-blank shot',
  'precise shot',
  'combat reflexes',
  'easy focus',
  'extended casting',
  'basic magic training',
  'advanced magic training',
  'greater summoning',
  'spell attack',
  'combat training',
])
const specific: Record<string, Activation[]> = {
  'power attack': [['Part of another action', 'Choose before making melee attack rolls']],
  'deadly aim': [['Part of another action', 'Choose before rolling a ranged attack']],
  'combat expertise': [['Part of another action', 'Melee attack or full attack']],
  'vital strike': [['Part of another action', 'Attack action']],
  cleave: [['Standard', 'Attack a second adjacent foe if the first attack hits']],
  'great cleave': [['Standard', 'Continue against adjacent foes on hits']],
  'rapid shot': [['Full-round', 'Ranged full attack']],
  'spring attack': [['Full-round', 'Move and make one melee attack']],
  'blitz focus': [['Immediate', 'Regain martial focus after two or more hits in a barrage']],
  'cone of death': [['Full-round', 'Expend focus · special barrage in a close-range cone']],
  'bind weapon': [
    ['Part of another action', 'Bind instead of disarming'],
    ['Free', 'Release the bind'],
  ],
  'catch blade': [
    ['Part of another action', 'After Active Defense · bind a missed piercing or slashing weapon'],
  ],
  'energy aura': [['Move', 'Spend 1 SP to surround yourself with destructive energy']],
  'air blast': [
    ['Standard', 'Destructive blast · nonlethal bludgeoning damage'],
    ['Free', 'Bull rush a creature struck by the blast or failing its Reflex save'],
  ],
  'sight beyond sight': [['Move', 'Blindsense for 1 round · expend focus for blindsight instead']],
  'stunning fist': [['Part of another action', 'Declare before making the attack']],
  'mobile focus': [['Move', 'Regain focus after moving at least 10 ft and no more than half speed']],
  'companion concentration': [['Swift', 'Pass or resume concentration within close range']],
  'variable size': [
    ['Standard', 'Suppress Altered Size within close range'],
    ['Free', 'End suppression within close range'],
  ],
  'emergency teleport': [['Immediate', '1 SP · reduced range']],
  'pouncing teleport': [['Standard', '+1 SP · attack after teleporting yourself']],
  'defend other': [['Immediate', 'Ally attacked within your threatened area']],
}
const defaults: Record<string, Activation[]> = {
  'smite evil': [['Swift', 'Choose one target within sight']],
  'smite good': [['Swift', 'Choose one target within sight']],
  'channel energy': [['Standard', '30-ft burst']],
  'lay on hands': [
    ['Swift', 'Heal yourself'],
    ['Standard', 'Touch another creature'],
  ],
  'touch of corruption': [['Standard', 'Melee touch']],
  'arcane pool': [['Swift', 'Enhance a held weapon']],
  'flurry of blows': [['Full-round', 'Full attack']],
  "brawler's flurry": [['Full-round', 'Full attack']],
  'sneak attack': [['Part of another action', 'Qualifying attack']],
  spellstrike: [['Part of another action', 'Deliver a touch spell through a weapon']],
  'stunning fist': [['Part of another action', 'Declare before making the attack']],
  'detect evil': [
    ['Standard', 'Begin detection'],
    ['Move', 'Study one individual or object'],
  ],
  'detect good': [
    ['Standard', 'Begin detection'],
    ['Move', 'Study one individual or object'],
  ],
  rage: [['Free', 'Start on your turn or end rage']],
  bloodrage: [['Free', 'Start on your turn or end bloodrage']],
  bomb: [['Standard', 'Draw, mix and throw']],
  mutagen: [['Standard', 'Drink a prepared mutagen']],
}
// Conscript specializations have their own activation rules even when
// they count as another class feature for prerequisites.
function conscriptTimes(name: string, level: number, sneakAttack: boolean): Activation[] | undefined {
  const options: Activation[] = []
  switch (name) {
    case 'martial flexibility': {
      const limit = conscriptFlexibilityLimit(level)
      const counts = ['one combat feat', 'two feats', 'three feats']
      options.push(['Move', 'Gain ' + counts[limit - 1]])
      if (limit >= 2) options.push(['Swift', 'Gain ' + counts[limit - 2]])
      if (limit >= 3) options.push(['Free', 'Gain one combat feat'])
      return options
    }
    case 'studied target':
      options.push(['Move', 'Study a visible creature'], ['Free', 'Discard a studied target'])
      if (level >= 10) options.push(['Swift', 'Study a visible creature'])
      if (sneakAttack)
        options.push([
          'Immediate',
          'On dealing sneak attack damage, study the target and apply bonuses to this attack',
        ])
      return options
    case 'inspiration':
      return [
        [
          'Free',
          'Add to a skill or ability check or attack after rolling, before the result · once per roll',
        ],
        ['Immediate', 'Add to a save after rolling, before the result · once per roll'],
      ]
    case 'spell drain':
      options.push([
        'Immediate',
        join(
          'Damage a spellcaster with an attack action · drain a highest-level slot or spell-like/psi-like use, power points equal to manifester level, or SP equal to ⅓ MSB (min 1) · AC lasts PAM rounds · affected target immune for 24 h',
          level >= 6 && 'May end AC early for extra damage on next attack',
          level >= 9 &&
            'Alternatively, as an immediate action when taking damage, end AC to reduce it by the drain damage roll',
          level >= 12 && 'Ending AC adds minimum drain damage through next turn',
        ),
      ])
      return options
    case 'resolve':
      return [
        [
          'Standard',
          'Determined · 1 use · remove fatigued, shaken or sickened' +
            (level >= 8 ? ', or exhausted, frightened, nauseated or staggered' : '') +
            ' for up to 1 hour',
        ],
        [
          'Immediate',
          'Resolute · 1 use before a Fort or Will save · roll twice, keep the better result',
        ],
        [
          'Immediate',
          'Unstoppable · 1 use when reduced below 0 HP but alive · stabilize and stay conscious, staggered',
        ],
      ]
    case 'vindictive smite':
      options.push([
        'Swift',
        '1 use · visible target that damaged you or an ally within 24 h or ever killed either · until death or rest',
      ])
      if (level >= 11)
        options.push([
          'Move',
          '2 uses · share half the bonus for PAM rounds (min 1) with allies within 30 ft who see and hear you',
        ])
      return options
    case 'dual identity':
      return [['Longer', 'Change identity']]
    case 'bloodhound':
      return [['Swift', 'Stop bleeding']]
    case 'blackpowder training':
      return [['Free', '1 grit · trip on dealing damage with a melee firearm attack action']]
    case 'swashbuckler training':
      return [
        ['Part of another action', 'If you know Parry And Riposte, spend 1 panache in place of focus'],
      ]
  }
}

function classTimes(name: string, level: number): Activation[] | undefined {
  if (name === 'bardic performance' || name === 'raging song')
    return [
      [level >= 13 ? 'Swift' : level >= 7 ? 'Move' : 'Standard', 'Start'],
      ['Free', 'Maintain each round'],
    ]
  if (name === 'martial flexibility') {
    const options: Activation[] = []
    if (level < 12)
      options.push([
        'Move',
        'Gain ' + (level >= 10 ? 'three feats' : level >= 6 ? 'two feats' : 'one combat feat'),
      ])
    if (level >= 6)
      options.push([
        'Swift',
        'Gain ' +
          (level >= 20
            ? 'any number of feats'
            : level >= 12
              ? 'three feats'
              : level >= 10
                ? 'two feats'
                : 'one combat feat'),
      ])
    if (level >= 10) options.push(['Free', 'Gain one combat feat'])
    if (level >= 12) options.push(['Immediate', 'Gain one combat feat'])
    return options
  }
  if (Object.hasOwn(defaults, name)) return defaults[name]
}

const tagged: Record<string, [Timing, string]> = {
  'fey-blessing': ['Free', 'While Fey-Link is active · 1 SP'],
  'blast shape': ['Standard', 'Shape a destructive blast'],
  'blast type': ['Standard', 'Modify a destructive blast'],
  darkness: ['Standard', 'Create darkness'],
  'ghost strike': ['Standard', 'Use Ghost Strike'],
  transformation: ['Standard', 'Shapeshift'],
  rally: ['Immediate', 'Rally a qualifying target'],
  succor: ['Immediate', 'Dismiss an aegis'],
  motif: ['Standard', 'Bestow a motif'],
  enhance: ['Standard', 'Apply an enhancement'],
  word: ['Standard', 'Invoke a word'],
  charm: ['Standard', 'Use Charm'],
  sense: ['Standard', 'Grant a sense'],
  aegis: ['Standard', 'Apply an aegis'],
  ward: ['Standard', 'Create a ward'],
  time: ['Standard', 'Alter Time'],
  space: ['Standard', 'Bend Space'],
  totem: ['Standard', 'Create a totem'],
  consecration: ['Standard', 'Create a consecration'],
  mandate: ['Standard', 'Create a mandate'],
  spirit: ['Standard', 'Nature spirit ability'],
  meld: ['Standard', 'Apply a meld'],
  lens: ['Standard', 'Apply a lens'],
  shadow: ['Standard', 'Shadow talent'],
  shout: ['Standard', 'Use a shout'],
  tactic: ['Move', 'Begin a tactic'],
  boast: ['Immediate', 'After a qualifying trigger with martial focus'],
  slam: ['Immediate', 'After initiating or maintaining a grapple'],
  motion: ['Part of another action', 'Modify a movement'],
  manhandle: ['Part of another action', 'With a qualifying successful maneuver'],
  snipe: ['Part of another action', 'Modify Deadly Shot'],
  blitz: ['Part of another action', 'Modify Barrage'],
  deflect: ['Part of another action', 'With Active Defense'],
  exertion: ['Part of another action', 'Modify Brutal Strike'],
  exploit: ['Part of another action', 'With Fatal Thrust'],
  analyze: ['Swift', 'Analyze a target'],
  pathing: ['Standard', 'Use Pathing'],
  quip: ['Standard', 'Make a quip'],
  dance: ['Move', 'Begin a dance'],
  act: ['Move', 'Begin an act'],
  lyric: ['Standard', 'Perform a lyric'],
  instrumental: ['Standard', 'Play an instrument'],
  hack: ['Standard', 'Hack magic'],
  theory: ['Immediate', 'After recalling information'],
}
const allowedTypes = (list: string[]) => list.map(parseAction).filter((t): t is Timing => !!t)
function pickTimings(p: Pick, url: string): Activation[] {
  const name = clean(p.name)
  const taggedName = p.name.toLowerCase()
  const tag = taggedName.match(/\(([^,)]+)/)?.[1]
  if (p.category === 'Attack' || p.category === 'Special attack action')
    return [['Standard', p.category]]
  if (Object.hasOwn(specific, name)) return specific[name]
  if (applied.has(name) || passive.has(name)) return []
  if (p.category === 'Class feature' && Object.hasOwn(defaults, name)) return defaults[name]
  if (p.sphere === 'Conjuration' && /\((?:form|type)\)/.test(p.name)) return []
  const link = url.startsWith(wiki) ? url.slice(wiki.length) : ''
  const times = Object.hasOwn(index, link) ? allowedTypes(index[link]) : []
  const result: Activation[] = times.map((t) => [t, 'Check trigger and cost'])
  const base = tag && Object.hasOwn(tagged, tag) ? tagged[tag] : undefined
  if (/\[strike\]|\(strike\)/.test(taggedName) && !times.includes('Standard'))
    result.push(['Standard', 'Weapon attack with a strike'])
  if (/\[stance\]|\(stance\)/.test(taggedName) && !times.includes('Swift'))
    result.push(['Swift', 'Enter at the beginning of your round'])
  if (tag === 'divine') {
    result.push(['Longer', 'Divine · 1 minute'])
    if (!times.includes('Standard')) result.push(['Standard', 'Divine · spend 1 SP'])
  }
  if (base && p.category.endsWith(' talent') && !result.length) return [base]
  if (taggedName.includes('[approach]') && !times.length) return [['Swift', 'Adopt approach']]
  if (
    !result.length &&
    [
      'Feat',
      'Magic talent',
      'Combat talent',
      'Skill talent',
      'Class feature',
      'Special ability',
      'Archetype feature',
      'Custom',
      'Racial ability',
      'Spell',
    ].includes(p.category)
  )
    return [['Check timing', 'Unassigned or passive']]
  return result
}

// Some classes supply actions before the player has recorded any talent
// picks in that sphere. Include only fixed grants in the combat reference.
const classSpheres: Record<string, string[]> = {
  Advisor: ['Communication'],
  Commander: ['Warleader'],
  Conduit: ['Spellhacking'],
  Courser: ['Navigation'],
  'Crimson Dancer': ['Blood'],
  Dragoon: ['Berserker'],
  Elementalist: ['Destruction'],
  Eliciter: ['Mind'],
  'Fey Adept': ['Illusion'],
  Mountebank: ['Illusion'],
  Reaper: ['Duelist'],
  Scholar: ['Scout', 'Alchemy'],
  Sentinel: ['Guardian'],
  'Shifter (Spheres)': ['Alteration'],
  Symbiat: ['Mind', 'Telekinesis'],
  Technician: ['Trap'],
  Theorist: ['Study'],
  Warden: ['Guardian'],
}

export const combatActions = derived((a: Actor) => {
  const known = new Set(knownSpheres(a))
  for (const c of a.classes)
    if (c.level > 0 && Object.hasOwn(classSpheres, c.name)) {
      for (const name of classSpheres[c.name]) known.add(name)
    }
  const selected: Pick[] = []
  const choices = castingChoices(a)
  for (const f of a.features) {
    if (!f.name.trim() || !featureActive(a, f) || choices.results.get(f.id)?.reason) continue
    const sphere = a.spheres.find((s) => s.id === f.sphere)?.name || ''
    selected.push({
      feature: f,
      name: f.name,
      sphere,
      category: f.category,
      source: sphere || f.source || f.category,
      url: f.wiki,
    })
  }
  for (const g of displayedGrants(a)) {
    const sphere =
      'skillSphere' in g
        ? String(g.skillSphere || '')
        : g.source.endsWith(' · Equipment')
          ? 'Equipment'
          : ''
    selected.push({
      name: g.name,
      sphere,
      source: g.source,
      category: g.category,
      url: 'url' in g ? String(g.url || '') : '',
    })
  }
  if (a.optionalRules?.elephantInTheRoom && bab(a) >= 1) {
    for (const name of ['Power Attack', 'Combat Expertise', 'Deadly Aim']) {
      if (!selected.some((p) => p.category === 'Feat' && clean(p.name) === clean(name)))
        selected.push({ name, source: 'Elephant in the Room', category: 'Feat', sphere: '', url: '' })
    }
  }
  const classRows = a.classes.flatMap((c) =>
    grants(c).flatMap((r) => r.features.map((name) => ({ c, name }))),
  )
  const has = (n: string, sphere?: string) =>
    selected.some(
      (p) =>
        (p.category === 'Feat' || p.category.endsWith(' talent') || p.category.endsWith(' feature')) &&
        (!sphere || p.sphere === sphere) &&
        clean(p.name) === clean(n),
    ) ||
    (!sphere && classRows.some((r) => normalized(r.name) === clean(n)))
  const drawbacks = new Map<string, Set<string>>()
  function restrict(s: string, n: string) {
    if (!drawbacks.has(s)) drawbacks.set(s, new Set())
    drawbacks.get(s)!.add(clean(n))
  }
  for (const p of selected) if (p.category === 'Drawback' && p.sphere) restrict(p.sphere, p.name)
  for (const g of racialGifts(a))
    for (const drawback of [g.drawback, g.extraDrawback]) if (drawback) restrict(g.sphere, drawback)
  const base = actionRules(a, known, has, drawbacks, choices)
  const entries: CombatAction[] = [...base.rows]
  const add = (
    entry: Omit<CombatAction, 'type' | 'note'>,
    options: Activation[],
    note = '',
    manual = '',
    spell = false,
  ) => {
    const override = manual.trim()
    if (/^passive$/i.test(override)) {
      entries.push({ ...entry, type: 'Check timing', note: 'Marked passive', manual: override })
      return
    }
    const times: Activation[] = override
      ? [[parseAction(override) || 'Check timing', timings.includes(override as Timing) ? '' : override]]
      : options
    for (const [type, text] of times) {
      const cast =
        spell &&
        !override &&
        ![
          'Free',
          'Check timing',
          'Part of another action',
          'Attack of opportunity',
          'No action',
          'Longer',
        ].includes(type)
      entries.push({
        ...entry,
        type: cast ? base.timing(type) : type,
        note: join(text, cast && base.change(type), note),
        ...(override ? { manual: override } : {}),
      })
    }
  }
  for (const p of selected) {
    const f = p.feature
    const url = urlFor(p)
    const v = f?.choices ?? {}
    if ((p.category === 'Boon' || p.category === 'Drawback' || p.category === 'Trait') && !v.Action)
      continue
    const note = join(
      v.Range,
      v.DC && 'DC ' + v.DC,
      v.Duration,
      v.Cost && v.Cost + ' ' + (v.Resource === 'SP' ? 'SP' : 'uses'),
      f?.notes,
    )
    const strikeOnly =
      p.category === 'Magic talent' &&
      drawbacks.get(p.sphere)?.has('striker') &&
      !/\[strike\]/i.test(p.name)
    const options: Activation[] = strikeOnly
      ? [['Part of another action', 'Striker · use through a strike only']]
      : pickTimings(p, url)
    if (
      options.length &&
      options[0][0] === 'Check timing' &&
      p.category === 'Combat talent' &&
      (/special attack action/i.test(p.name) ||
        (Object.hasOwn(sphereData, p.sphere) && sphereData[p.sphere].actions.includes(p.name)))
    ) {
      options[0] = ['Standard', 'Special attack action']
    }
    if (!options.length && v.Pin === 'yes') options.push(['Check timing'])
    const key = f ? undefined : 'Granted ' + p.source + ' ' + p.name + ' Action'
    add(
      { name: p.name, source: p.source, url, feature: f?.id, key },
      options,
      note,
      v.Action || (key ? a.details[key] : ''),
      p.category === 'Magic talent',
    )
  }
  for (const x of attacks(a)) {
    if (x.itemId) {
      const key = x.itemId + ' Action'
      add(
        { name: x.name, source: 'Equipped weapon', url: '', key },
        [['Standard']],
        x.detail,
        a.details[key],
      )
      continue
    }
    if (x.special && x.name === 'Spell Attack' && x.detail === 'Requires a strike talent') continue
    if (known.has('Destruction') && x.name === 'Destructive Blast') {
      const blast = entries.find(
        (r) => r.source === 'Destruction' && r.name === x.name && r.type !== 'Attack of opportunity',
      )
      if (blast && !drawbacks.get('Destruction')?.has('destructive touch'))
        blast.note = join(blast.note.replace(/^Melee or ranged touch(?: · )?/, ''), x.detail)
      continue
    }
    if (entries.some((r) => r.name === x.name && r.type !== 'Check timing')) continue
    if (selected.some((p) => p.name === x.name && p.category !== 'Feat')) continue
    add(
      { name: x.name, source: x.special ? 'Special attack' : 'Equipped weapon', url: '' },
      [['Standard']],
      x.detail,
    )
  }
  // Include carried consumables with a known activation, without assuming a
  // time for every item in the inventory. Custom items can be assigned below.
  for (const item of a.items) {
    if (
      item.qty <= 0 ||
      item.stored ||
      !item.name.trim() ||
      a.containers.some((c) => c.id === item.container && c.stored)
    )
      continue
    const key = item.id + ' Action'
    const options: Activation[] = []
    if (/^(?:potion|oil)\b/i.test(item.name)) options.push(['Standard', 'Drink or apply'])
    else if (/^(?:wand|scroll)\b/i.test(item.name))
      options.push(['Standard', 'Or the spell’s casting time if longer'])
    else if (item.category === 'Consumable') options.push(['Check timing', 'Check activation'])
    else continue
    add(
      { name: item.name, source: 'Inventory', url: wikiLink(item.wiki), key },
      options,
      join('×' + item.qty, item.charges, item.notes),
      a.details[key],
    )
  }
  for (const x of a.attacks) {
    if (!x.name.trim()) continue
    const key = x.id + ' Action'
    add(
      { name: x.name, source: 'Attacks', url: wikiLink(x.wiki), key },
      [[parseAction(x.type) || 'Standard']],
      join(x.bonus, x.damage, x.critical, x.range, x.notes),
      a.details[key],
    )
  }
  const powers = scaledPowers(a)
  const sneakAttack = powers.some((p) => p.source === 'Conscript' && p.name === 'Sneak Attack')
  const flexibility = powers.find((p) => p.source === 'Conscript' && p.name === 'Martial Flexibility')
  for (const p of powers) {
    const key = p.id + ' Action'
    const name = clean(p.name)
    const options = (p.source === 'Conscript' && conscriptTimes(name, p.level, sneakAttack)) ||
      classTimes(name, p.level) || [['Check timing'] as Activation]
    const info = join(
      p.choice,
      p.dice ? p.dice + 'd' + (p.die || 6) : '',
      p.dc ? 'DC ' + p.dc : '',
      a.details[p.id + ' Range'],
      a.details[p.id + ' Duration'],
      p.cost && p.cost > 1 ? p.cost + ' uses per activation' : '',
      p.uses !== undefined ? (a.nums[p.pool || ''] ?? p.uses) + '/' + p.uses + ' uses' : '',
      p.scope,
    )
    add(
      { name: p.name, source: p.source, url: wikiLink(p.url || ''), key },
      options,
      info,
      a.details[key],
    )
  }
  const seen = new Set<string>()
  // A specialization appears in the grant list as soon as it is selected.
  // Only its scaled power knows when the actual action becomes available.
  for (const { c, name } of classRows) {
    const n = normalized(name)
    const key = c.id + ' ' + n + ' Action'
    if (
      !n ||
      n === 'stunning fist' ||
      (c.name === 'Conscript' &&
        (['combat specializations', 'teamwork feat', 'squadron feat'].includes(n) ||
          (c.specializations ?? []).some((spec) => normalized(spec) === n))) ||
      seen.has(key) ||
      entries.some((r) => r.source === c.name && clean(r.name) === n)
    )
      continue
    seen.add(key)
    if (
      /^(?:bonus |casting$|cantrips|orisons|spell pool|spell points|specializations|quick transformation|path |secret|combat training|domains|still mind|revelation|alchemy$)/.test(
        n,
      )
    )
      continue
    const match =
      Object.hasOwn(byClass, c.name) && Object.hasOwn(byClass[c.name], n)
        ? byClass[c.name][n]
        : undefined
    const url = (table(c)?.url || '') + (match?.[0] ? '#' + match[0] : '')
    const effectiveLevel =
      c.name === 'Brawler' && n === 'martial flexibility' && flexibility ? flexibility.level : c.level
    const options =
      c.name === 'Monk' && n === 'ki pool'
        ? [
            [
              'Swift',
              '1 ki · extra attack in a flurry, +20 ft speed or +4 dodge AC for 1 round',
            ] as Activation,
          ]
        : (classTimes(n, effectiveLevel) ??
          allowedTypes(match?.slice(1) || []).map((t): Activation => [t, 'Check trigger and cost']))
    if (!options.length) {
      if (passive.has(n) || applied.has(n) || selected.some((p) => clean(p.name) === n)) continue
      options.push(['Check timing', 'Unassigned or passive'])
    }
    add({ name: title(n), source: c.name, key, url }, options, '', a.details[key])
  }
  if (ratfolk(a.ancestry?.name)) {
    const { race, rows, active } = ancestryState(a)
    const action = (name: string, options: Activation[]) => {
      const key = race + ' · ' + name + ' Action'
      add(
        { name, source: race, key, url: ratRule(race, name === 'Bravado' ? '' : name).url },
        options,
        '',
        a.details[key],
      )
    }
    if (rows.some((r) => r.name === 'Bravado' && !r.replacedBy))
      action('Bravado', [['Swift', '+1 attacks against one visible target until down or changed']])
    if (active.includes('Cheek Pouches'))
      action('Cheek Pouches', [
        ['Swift', 'Stow or retrieve one item'],
        ['Move', 'Empty all items at your feet; provokes'],
      ])
  }
  if (a.ancestry?.name === 'Kobold' && ancestryState(a).active.includes('Prehensile Tail')) {
    const key = 'Kobold · Prehensile Tail Action'
    add(
      { name: 'Prehensile Tail', source: 'Kobold', key, url: '' },
      [['Move', 'Draw a hidden weapon']],
      '',
      a.details[key],
    )
  }
  for (const r of racialUses(a)) {
    const key = r.key + ' Action'
    const type = ['Lab Rat', 'Dragonmaw', 'Spellcaster Sneak'].includes(r.trait)
      ? 'Part of another action'
      : r.name === 'Enlarge Person'
        ? '1 round'
        : ['Fey Magic', 'Echo Whistler', 'Secret Strider'].includes(r.trait)
          ? 'Check timing'
          : 'Standard'
    add(
      { name: r.name, source: a.ancestry?.name || 'Racial ability', url: '', key },
      [[type]],
      join(r.detail, (a.nums[r.key] ?? r.max) + '/' + r.max + ' uses'),
      a.details[key],
    )
  }
  const curse = innateCurse(a)
  if (curse?.active) {
    const source = 'Innate Curse · ' + curse.name
    const url = curse.url
    for (const entry of entries) {
      if (
        entry.core &&
        entry.name === 'Retrieve a stored item' &&
        ['Haunted', 'Pranked'].includes(curse.name)
      ) {
        if (curse.name === 'Haunted') entry.type = 'Standard'
        Object.assign(entry, {
          source,
          url,
          core: false,
          note: curse.name === 'Haunted' ? 'Or longer if normally required' : '25% chance to fail',
        })
      }
      if (entry.core && entry.name === 'Drop an item' && curse.name === 'Haunted')
        Object.assign(entry, {
          source,
          url,
          core: false,
          note: 'Lands 10 ft away in a random direction',
        })
      if (curse.name === 'Possessed' && /^Concentrate\b/.test(entry.name))
        entry.note = join(entry.note, 'Maintaining a spell provokes attacks of opportunity')
    }
    if (curse.mastery) {
      if (curse.name === 'Hive')
        entries.push({
          type: 'Standard',
          name: 'Create acid flask',
          source,
          url,
          note: 'Once per day · lasts 24 hours',
        })
      if (curse.name === 'Wrecker')
        entries.push({
          type: 'Move',
          name: 'Destroy a nonmagical trap',
          source,
          url,
          note: 'Disable Device by touch without tools',
        })
    }
  }
  const keys = new Set<string>()
  return entries
    .filter((r) => {
      const id = [r.type, r.name, r.source, r.note, r.feature || r.key].join('|')
      if (keys.has(id)) return false
      keys.add(id)
      return true
    })
    .sort(
      (a, b) =>
        timings.indexOf(a.type) - timings.indexOf(b.type) ||
        Number(!!a.core) - Number(!!b.core) ||
        a.name.localeCompare(b.name),
    )
})
