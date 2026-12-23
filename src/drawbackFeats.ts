import { associatedFeats } from './qualifications.ts'
import { classPowers } from './classPowers.ts'
import { type Actor, stat } from './model.ts'
import { alignment } from './oaths.ts'
import { automaticGrants } from './acquisitions.ts'
import {
  bab,
  casting,
  castingClass,
  eligible,
  featureActive,
  grants,
  grantedSpheres,
  progression,
  sphereActive,
} from './progression.ts'
import spheres from './spheresData.json' with { type: 'json' }

// Compare the feat itself, independent of source tags, feat types and typography.
function key(name: string) {
  return name
    .split(/\s+[([]/)[0]
    .trim()
    .replace(/[’‘]/g, "'")
    .toLowerCase()
}
const metamagic = new Set(
  [
    'Align Spell',
    'Aquatic Spell',
    'Bouncing Spell',
    'Brisk Spell',
    'Burning Spell',
    'Burrowing Magic',
    'Cascade Spell',
    'Cascade Spell, Improved',
    'Coaxing Spell',
    'Concussive Spell',
    'Conditional Spell',
    'Consecrate Spell',
    'Contagious Spell',
    'Contingent Spell',
    'Dazing Spell',
    'Delayed Magic',
    'Disruptive Spell',
    'Dueling Spell',
    'Ectoplasmic Spell',
    'Elemental Spell',
    'Empower Spell',
    'Encouraging Spell',
    'Energized Spell',
    'Enlarging Spell',
    'Essence-Linked Spell',
    'Extend Spell',
    'Fearsome Spell',
    'Finishing Spell',
    'Flaring Spell',
    'Fleeting Spell',
    'Focusing Spell',
    'Furious Spell',
    'Habit Forming',
    'Horrifying Imagination',
    'Impossible Spell',
    'Intuitive Spell',
    'Irradiating Spell',
    'Lingering Spell',
    'Logical Spell',
    'Maximize Spell',
    'Merciful Spell',
    'Opportune Spell',
    'Persistent Spell',
    'Piercing Spell',
    'Quicken Spell',
    'Reach Spell',
    'Rime Spell',
    'Scarring Spell',
    'Seeking Spell',
    'Selective Spell',
    'Shadow Grasp',
    'Sickening Spell',
    'Silent Spell',
    'Snuffing Spell',
    'Solar Spell',
    'Still Spell',
    'Studied Spell',
    'Suppressed Spell',
    'Tempest-Tossed Spell',
    'Tenacious Spell',
    'Tenebrous Spell',
    'Thanatopic Spell',
    'Threnodic Spell',
    'Thundering Spell',
    'Toppling Spell',
    'Toxic Spell',
    'Traumatic Spell',
    'Trick Spell',
    'Umbral Spell',
    'Void Spell',
    'Widen Spell',
    'Enlarge Spell',
    'Heighten Spell',
  ].map(key),
)
const sphereKind = (name: string) =>
  Object.hasOwn(spheres, name) ? spheres[name as keyof typeof spheres].kind : ''
const taggedTalents = (sphere: 'Mana' | 'War', tag: RegExp) =>
  new Set(
    Object.keys(spheres[sphere].talents)
      .filter((name) => tag.test(name))
      .map(key),
  )
const amps = taggedTalents('Mana', /\([^)]*\bamp\b/i)
const momentum = taggedTalents('War', /\([^)]*\bmomentum\b/i)

// This snapshot deliberately excludes boon grants. Only paid, eligible picks
// are added during casting evaluation, so a feat cannot qualify itself.
function facts(a: Actor, active: Set<string>, counts: Map<string, number>) {
  const rows = a.features.filter((f) => featureActive(a, f))
  const automatic = automaticGrants(a)
  const trained = [...automatic, ...rows]
  const owned = new Map<string, number>()
  function add(name: string, delta = 1) {
    const k = key(name)
    owned.set(k, (owned.get(k) ?? 0) + delta)
  }
  for (const f of trained) if (f.category === 'Feat') add(f.name)
  const equivalents = new Set(
    associatedFeats(a)
      .filter((x) => !x.review)
      .map((x) => key(x.name)),
  )
  const feat = (name: string) => (owned.get(key(name)) ?? 0) > 0 || equivalents.has(key(name))
  const known = new Set([
    ...grantedSpheres(a),
    ...a.spheres.filter((s) => sphereActive(a, s)).map((s) => s.name),
  ])
  const magic = [...known].filter((s) => sphereKind(s) === 'Magic').length
  const talents = trained.filter((f) => f.category.endsWith(' talent'))
  function inSphere(f: (typeof trained)[number], sphere: string) {
    if (f.category !== sphereKind(sphere) + ' talent') return false
    return !('sphere' in f) || !f.sphere || a.spheres.some((s) => s.id === f.sphere && s.name === sphere)
  }
  const talent = (sphere: string, name: string | Set<string>) =>
    known.has(sphere) &&
    talents.some(
      (f) =>
        inSphere(f, sphere) &&
        (typeof name === 'string' ? key(name) === key(f.name) : name.has(key(f.name))),
    )
  const grantedPowers = classPowers(a)
  const classFeatures = [
    ...grantedPowers
      .filter((p) => ['Channel Energy', 'Animal Companion', 'Familiar'].includes(p.name))
      .map((p) => p.name),
    ...a.classes.flatMap((c) => grants(c).flatMap((r) => r.features)),
    ...rows
      .filter((f) => ['Class feature', 'Archetype feature', 'Special ability'].includes(f.category))
      .map((f) => f.name),
  ]
  const feature = (pattern: RegExp) => classFeatures.some((s) => pattern.test(s.trim()))
  const channel = Math.max(
    0,
    ...grantedPowers.filter((p) => p.name === 'Channel Energy').map((p) => p.dice ?? 0),
    ...classFeatures.map((s) => Number(s.match(/^channel energy\s*\(?(\d+)d6/i)?.[1] ?? 0)),
  )
  const cast = casting(a)
  const msb = stat(a, 'MSB')
  const traditions = new Set(
    rows
      .filter((f) => f.category === 'Tradition' && /\bCL\s*[1-9]\d*\b/i.test(f.name))
      .map((f) => key(f.name)),
  )
  if (cast.cl >= 1) traditions.add(key(a.details['Casting tradition'] || 'Custom'))
  const itemFeat = trained.some(
    (f) => f.category === 'Feat' && /(?:\(|,|\[)\s*item creation\b/i.test(f.name),
  )
  const spell = rows.some((f) => f.category === 'Spell' || /^spell:/i.test(f.name))
  const nonGood = /^(?:[lcn][ne]|(?:(?:lawful|neutral|chaotic|true) )?(?:neutral|evil))$/i.test(
    alignment(a).trim(),
  )
  const martial =
    feature(/^(?:martial focus|combat training|martial tradition)\b/i) ||
    (!!a.details['Martial tradition'] && eligible(a, 'Combat')) ||
    a.classes.some((c) => progression(c).combat > 0 || progression(c).blended > 0)
  const technique = rows.some((f) => f.category === 'Technique' || /^technique(?:\s*:|$)/i.test(f.name))
  const directional = rows.some(
    (f) =>
      f.category === 'Drawback' &&
      key(f.name) === 'directional control' &&
      a.spheres.some((s) => s.id === f.sphere && s.name === 'Telekinesis'),
  )
  const hasCasting = feature(/^(?:casting|spherecasting)$/i) || a.classes.some(castingClass)
  const kismet = a.pools.some((p) => /^kismet( pool)?$/i.test(p.name)) || feature(/^kismet\b/i)
  const meta = trained.some(
    (f) =>
      f.category === 'Feat' && (/(?:\(|,|\[)\s*metamagic\b/i.test(f.name) || metamagic.has(key(f.name))),
  )
  return {
    traditions: traditions.size,
    itemFeat,
    manifester: a.nums['Manifester level'] ?? 0,
    spell,
    active,
    counts,
    owned,
    add,
    feat,
    known,
    magic,
    talent,
    feature,
    channel,
    cast,
    msb,
    nonGood,
    martial,
    technique,
    directional,
    hasCasting,
    kismet,
    meta,
    bab: bab(a),
    talents: talents.length,
  }
}
type Facts = ReturnType<typeof facts>
type Requirement = (c: Facts) => boolean
type Limit = number | ((c: Facts) => number)
export type DrawbackFeat = { name: string; url: string }
type Rule = DrawbackFeat & { test: Requirement; limit: Limit }
const rules = new Map<string, Rule>()
const drawback =
  (name: string): Requirement =>
  (c) =>
    c.active.has(name)
const feat =
  (name: string): Requirement =>
  (c) =>
    c.feat(name)
const sphere =
  (name: string): Requirement =>
  (c) =>
    c.known.has(name)
const talent =
  (sphere: string, name: string | Set<string>): Requirement =>
  (c) =>
    c.talent(sphere, name)
const feature =
  (pattern: RegExp): Requirement =>
  (c) =>
    c.feature(pattern)
const msb =
  (min: number): Requirement =>
  (c) =>
    c.msb >= min
const cl =
  (min: number): Requirement =>
  (c) =>
    c.cast.cl >= min
const all =
  (...tests: Requirement[]): Requirement =>
  (c) =>
    tests.every((test) => test(c))
const any =
  (...tests: Requirement[]): Requirement =>
  (c) =>
    tests.some((test) => test(c))
const atLeast =
  (n: number, ...tests: Requirement[]): Requirement =>
  (c) =>
    tests.filter((test) => test(c)).length >= n
const nonGood: Requirement = (c) => c.nonGood
const castingFeature: Requirement = (c) => c.hasCasting
const repeat = Infinity
function register(page: string) {
  return (toc: number, name: string, test: Requirement, limit: Limit = 1) => {
    rules.set(key(name), {
      name,
      url: 'https://spheresofpower.wikidot.com/' + page + '#toc' + toc,
      test,
      limit,
    })
  }
}
const pick = register('drawback-feats')
const terrain = drawback('Terrain Casting')
const charged = drawback('Charged Spells')
const unsettling = drawback('Unsettling Casting')
const mental = drawback('Mental Focus')
const bonded = drawback('Bonded Casting')
const addictive = drawback('Addictive Casting')
const proxy = all(sphere('Enhancement'), feat('Circle Casting'), feat('Spell Proxy'))
const cardOrCharge = any(drawback('Card Casting'), charged)
// Localized Arcana and Secrets of the Land call Area Bound “Area Casting”.
const area = any(drawback('Area Bound'), drawback('Area Casting'))
const costs = atLeast(
  2,
  addictive,
  drawback('Decrepit Casting'),
  drawback('Draining Casting'),
  drawback('Madness Mantra'),
  drawback('Madness Mantra, Variant'),
  drawback('Narcoleptic Casting'),
  drawback('Painful Magic'),
  unsettling,
)
pick(1, 'Addictive Power', all(addictive, sphere('Enhancement')))
pick(2, 'At-Will Powers', charged)
pick(3, 'Augmented Modulation', all(mental, any(sphere('Enhancement'), sphere('Protection'))))
pick(4, 'Backdoor Arcana', drawback('Incompatible Energies'))
pick(5, 'Balatro’s Boons', all(drawback('Catastrophic Failure'), feat('Huckster’s Gamble')), repeat)
pick(6, 'Battlecry', drawback('Verbal Casting'))
pick(7, 'Beholden to the Uncanny', unsettling)
pick(8, 'Bloody Savage', drawback('Vampiric Casting'))
pick(9, 'Bottled Salvage', drawback('Vampiric Casting'))
pick(10, 'Bottled Spells', charged)
pick(11, 'Burn My Body', all(any(addictive, drawback('Decrepit Casting')), msb(5)))
pick(12, 'Burst of Concentration', mental)
pick(13, 'Careful Magic', all(sphere('Enhancement'), drawback('Extended Casting')))
pick(14, 'Clarity of Fortified Mind', unsettling, (c) => c.magic - 1)
pick(15, 'Combat Recharge', charged)
pick(16, 'Combat Recharge, Improved', all(charged, feat('Combat Recharge')))
pick(17, 'Combatant Caster', drawback('Galvanized'))
pick(18, 'Corrupted Form', all(any(addictive, unsettling), feat('Witchwarped'), msb(5)))
pick(19, 'Curse Mastery', drawback('Innate Curse'))
pick(20, 'Debasing Exultation', unsettling)
pick(
  21,
  'Eldritch Supplies',
  all(sphere('Faction'), castingFeature, any(drawback('Expensive Locus'), drawback('Material Casting'))),
)
pick(22, 'Environment Charge', charged)
pick(23, 'Fast Focus', mental)
pick(24, 'Habit Forming', addictive)
pick(25, 'Hidden Heretic', drawback('Witchmarked'))
pick(26, 'Huckster’s Gamble', drawback('Catastrophic Failure'))
pick(27, 'Huckster’s Gamble, Improved', feat('Huckster’s Gamble'), repeat)
pick(
  28,
  'Huckster’s Hypothetical',
  all(drawback('Catastrophic Failure'), feat('Huckster’s Gamble'), feature(/^hypothesis dice\b/i)),
)
pick(29, 'In Too Deep', all(unsettling, feat('No Cost Too Great')))
pick(30, 'Insidious Magic', drawback('Incompatible Energies'))
pick(31, 'Insinuating Incantation', all(drawback('Verbal Casting'), sphere('Bluster'), cl(1)))
pick(32, 'Instinctual Skittishness', drawback('Coy Caster'))
pick(33, 'Inspired Learning', all(drawback('Unreliable Training'), msb(1)))
pick(
  34,
  'Inspired Learning, Improved',
  all(drawback('Unreliable Training'), feat('Inspired Learning')),
  (c) => Math.floor(c.msb / 7),
)
pick(35, 'Land-Attuned Magic', any(area, terrain))
pick(36, 'Ley Line Affinity', area)
pick(37, 'Life Conversion', drawback('Draining Casting'))
pick(38, 'Localized Arcana', all(area, feature(/^(?:\d+(?:st|nd|rd|th) )?favored terrain\b/i)))
pick(39, 'Magic Runes', drawback('Diagram Magic'))
pick(
  40,
  'Magical Focus',
  all(sphere('Enhancement'), any(drawback('Focus Casting'), drawback('Galvanized'))),
)
pick(41, 'Manifold Foci', any(drawback('Center Of Power'), drawback('Focus Casting')))
pick(42, 'Mastery of Many', charged)
pick(
  43,
  'Mental Metamagic',
  all(mental, (c) => c.meta || c.feat('Habit Forming')),
)
pick(44, 'Mental Modulation', all(mental, sphere('Mind')))
pick(45, 'Minor Uncanniness Acclimation', unsettling)
pick(46, 'Multifarious Strain', unsettling)
pick(
  47,
  'Mystic Choreography',
  all(proxy, any(drawback('Skilled Casting'), drawback('Somatic Casting'), drawback('Verbal Casting'))),
)
pick(48, 'Network of Bonds', bonded, repeat)
pick(49, 'No Cost Too Great', any(drawback('Draining Casting'), unsettling))
pick(50, 'Off In A Blink', drawback('Coy Caster'))
pick(51, 'Pawn of Prophecy', all(unsettling, talent('Divination', 'Divine Future')))
pick(
  52,
  'Perpetual Connection',
  all(
    bonded,
    any(
      all(sphere('Communication'), feat('Posse Commander')),
      all(sphere('War'), feat('Squadron Commander')),
      all(sphere('Warleader'), feat('Troop Commander')),
    ),
  ),
  repeat,
)
pick(53, 'Planar Tether', drawback('Planebound Magic'))
pick(54, 'Poisoned Apple', all(charged, feat('Bottled Spells')))
pick(55, 'Power Of Fear', drawback('Emotional Casting'))
pick(56, 'Power of Friendship', drawback('Emotional Casting'))
pick(57, 'Powerful Focus', mental)
pick(58, 'Practiced Concentration', (c) => (c.counts.get('Consciousness Linked') ?? 0) >= 2)
pick(59, 'Prepared Diagram', drawback('Diagram Magic'), repeat)
pick(60, 'Preserved Integrity', charged)
pick(61, 'Preternatural Pizazz', drawback('Magical Signs'))
pick(
  62,
  'Push/Pull Mastery',
  all(sphere('Telekinesis'), (c) => c.directional),
)
pick(63, 'Racing Ramp', all(drawback('Ramp Up'), sphere('Time')))
pick(64, 'Refined Amplification', all(talent('Mana', amps), drawback('Skilled Casting')))
pick(65, 'Reinforced Structure', drawback('Substantial Magic'))
pick(66, 'Rerouted Costs', costs)
pick(67, 'Resistant Veins', drawback('Anemic'))
pick(68, 'Restorative Rush', charged, repeat)
pick(69, 'Rush Of Magic', all(addictive, talent('Barroom', 'Chasing the Dragon')))
pick(70, 'Sanctum Magic', area)
pick(71, 'Sanguinivorous', all(feat('Bloody Savage'), drawback('Vampiric Casting')))
pick(72, 'Secrets of the Land', area)
pick(73, 'Soul Harvester', charged)
pick(74, 'Spellbound Rebuke', drawback('Substantial Magic'))
pick(
  75,
  'Spell Capacitor Agenda',
  all(sphere('Time'), talent('War', momentum), drawback('Substantial Magic'), feat('Spell Capacitor')),
)
pick(76, 'Spell Kicker', cardOrCharge)
pick(77, 'Spell Kicker, Improved', all(feat('Spell Kicker'), cardOrCharge))
pick(78, 'Spells to Life', all(talent('Enhancement', 'Animate Object'), drawback('Substantial Magic')))
pick(79, 'Suffer By Proxy', all(proxy, drawback('Draining Casting')))
pick(80, 'Surrender of the Self', unsettling)
pick(
  82,
  'Terrain Focus',
  all(terrain, sphere('Nature'), (c) => !c.feat('Terrain Defiler') && !c.feat('Specialist Defiler')),
  repeat,
)
pick(83, 'Thematic Augmentation', drawback('Magical Signs'))
pick(
  84,
  'Unified Focus',
  all(feat('Fast Focus'), (c) => c.martial || c.feat('Extra Combat Talent')),
)
pick(85, 'Unlocked Power', drawback('Ramp Up'))
pick(86, 'Unnatural Company', drawback('Coy Caster'))
pick(87, 'Whispers From Beyond', unsettling)
pick(88, 'Wild Casting', any(drawback('Somatic Casting'), drawback('Verbal Casting')))
pick(89, 'Wishbound Casting', all(drawback('Extended Casting'), drawback('Verbal Casting')))
pick(90, 'Witchwarped', drawback('Witchmarked'))
pick(92, 'Agonizing Defiling', all(terrain, nonGood))
pick(93, 'Broken Earth', terrain)
pick(94, 'Charged Despoilation', all(terrain, charged))
pick(
  95,
  'Defiler’s Channel',
  all(terrain, (c) => c.channel >= 3),
)
pick(
  96,
  'Devouring Defiling',
  all(terrain, any(feat('Agonizing Defiling'), feat('Ruinous Defiling'), feat('Spellburn Defiling'))),
)
pick(97, 'Distant Defiling', terrain)
pick(98, 'Inhuman Defiler', all(sphere('Death'), terrain, nonGood))
pick(99, 'Intense Defiling', terrain)
pick(
  100,
  'Purging Despoilation',
  all(terrain, feat('Counterspell'), feat('Improved Counterspell'), castingFeature, msb(5)),
)
pick(101, 'Ruinous Defiling', all(terrain, nonGood))
pick(
  102,
  'Specialist Defiler',
  all(terrain, nonGood, (c) => !c.feat('Terrain Focus')),
  repeat,
)
pick(103, 'Spellburn Defiling', all(terrain, sphere('Mana')))
pick(
  104,
  'Terrain Defiler',
  all(terrain, nonGood, (c) => !c.feat('Terrain Focus')),
)
pick(106, 'Bonded Alliance', bonded, repeat)
pick(107, 'Coordinated Combo', all(bonded, feature(/^(?:sequence|tension)\b/i)))
pick(108, 'Never Beyond Reach', all(bonded, sphere('Mana')))
pick(109, 'Thoughtbond', bonded)

// Other feats expressly selectable in place of a drawback feat.
const chance = register('chance-feats')
const failure = drawback('Catastrophic Failure')
const kismet: Requirement = (c) => c.kismet || chanceNames.some(c.feat)
const chanceNames = [
  'Channel Luck',
  'Defy Fate',
  'Karmic Healing',
  'Lucky Streak',
  'Roll Redemption',
  'So Close, Yet So Far',
  'Surge of Fortune',
  'Weighted Dice',
]
chanceNames.forEach((name, i) =>
  chance(
    i,
    name,
    i === 0
      ? all(failure, feature(/^channel energy\b/i))
      : [1, 4, 5].includes(i)
        ? all(failure, kismet)
        : failure,
  ),
)
register('general-feats')(72, 'Sudden Recall', drawback('Card Casting'))

const item = register('item-creation-feats')
const wright = drawback('Dedicated Wright')
const craft: Requirement = all(wright, cl(1))
item(1, 'Capture Spell', craft)
item(2, 'Craft Apparatus', craft)
item(3, 'Craft Implement Of Power', all(wright, msb(3)))
item(
  5,
  'Craft Magical Traps',
  all(wright, feat('Contingency'), any(feat('Craft Apparatus'), feat('Craft Marvelous Item'))),
)
item(6, 'Craft Marvelous Item', craft)
item(7, 'Craft Rituals', all(wright, feat('Ritual Caster'), castingFeature))
item(8, 'Craft Spell Engine', craft)
item(
  9,
  'Craft Stimulant',
  all(
    wright,
    any(cl(5), (c) => c.manifester >= 5),
  ),
)
item(10, 'Develop Spellzone', all(wright, cl(5)))
item(11, 'Distill Compound', craft)
item(
  12,
  'Eldritch Craft',
  all(wright, (c) => c.itemFeat || itemNames.some(c.feat)),
)
item(13, 'Etch Schematic', craft)
item(14, 'Forge Charm', all(wright, msb(1)))
item(
  15,
  'Forge Construct',
  all(
    wright,
    msb(5),
    atLeast(
      2,
      feat('Craft Apparatus'),
      feat('Craft Marvelous Item'),
      feat('Forge Charm'),
      feat('Smith Magical Weapons And Armor'),
    ),
  ),
)
item(16, 'Smith Magical Weapons And Armor', all(wright, msb(3)))
const itemNames = [...rules.values()]
  .filter((r) => r.url.includes('/item-creation-feats'))
  .map((r) => r.name)
itemNames.push(
  'Scribe Scroll',
  'Brew Potion',
  'Craft Wand',
  'Craft Staff',
  'Craft Rod',
  'Forge Ring',
  'Craft Wondrous Item',
  'Craft Magic Arms and Armor',
  'Craft Construct',
)
item(17, 'Sphere Crafting Affinity', wright, (c) => c.known.size)
item(18, 'Talent Crafting Affinity', wright, (c) => c.talents)

const technique = register('techniques')
const technical = drawback('Technical Caster')
const learned = all(technical, (c) => c.technique)
register('spellcrafting')(1, 'Spellcrafting', all(technical, castingFeature))
technique(35, 'Adept Initiator', learned)
technique(36, 'Burning Technique', learned)
technique(
  37,
  'Companion Techniques',
  all(learned, any(sphere('Conjuration'), feature(/^animal companion\b/i))),
)
technique(38, 'Coordinated Initiation', learned)
technique(41, 'Grand Technique Expertise', learned)
technique(42, 'Group Initiation', learned)
technique(43, 'Improved Assistance', learned)
technique(48, 'Pinnacle Clarity', learned)
technique(49, 'Rampant Consumption', all(learned, feature(/^forbidden consumption technique$/i)))
technique(50, 'Ready Initiation', learned)
technique(53, 'Strike from the Heart', learned)
technique(54, 'Surefire Coordination', learned)
technique(56, 'Technique Crafting', technical)
technique(
  57,
  'Technique Prowess',
  all(learned, (c) => c.bab >= 5),
)
technique(
  58,
  'Technique Skimmer',
  all(technical, (c) => c.technique || c.spell),
)

const theurge = register('theurge-feats')
const multi: Requirement = (c) => c.traditions >= 2
theurge(0, 'Arcane Combo', multi)
theurge(1, 'Arcane Fusion', all(multi, feature(/^shared casting effect$/i)))
theurge(2, 'Crossform Admixture', all(multi, talent('Destruction', 'Admixture')))
theurge(3, 'Flexible Energies', multi)
theurge(4, 'Fluid Energies', feat('Flexible Energies'))
theurge(
  5,
  'Fused Technique',
  all(feat('Arcane Fusion'), (c) => c.technique),
)
theurge(6, 'Manifold Spell Knowledge', multi, (c) => c.traditions - 1)
theurge(7, 'Sectioned Theurgy', feature(/^(?:method acting|lesser spirit power)\b/i))
theurge(8, 'Theurgic Advantage', multi)
theurge(9, 'Theurgic Virtuoso', multi, repeat)

const sorted = [...rules.values()].sort((a, b) => a.name.localeCompare(b.name, 'en'))
export function drawbackFeat(name: string): DrawbackFeat | undefined {
  const rule = rules.get(key(name))
  if (rule) return { name: rule.name, url: rule.url }
}

export function featPool(a: Actor, active: Set<string>, counts: Map<string, number>) {
  const c = facts(a, active, counts)
  function qualifies(rule: Rule, state: Facts) {
    const limit = typeof rule.limit === 'number' ? rule.limit : rule.limit(state)
    return (state.owned.get(key(rule.name)) ?? 0) < limit && rule.test(state)
  }
  const awarded = new Map<string, string>()
  function grant(name: string, id?: string) {
    c.add(name)
    if (id) awarded.set(id, name)
  }
  function accepts(name: string) {
    const rule = rules.get(key(name))
    return !!rule && qualifies(rule, c)
  }
  function options(id?: string) {
    // The current row must not satisfy its own prerequisites or block its own selection.
    const current = id && awarded.get(id)
    if (current) c.add(current, -1)
    const list = sorted.filter((rule) => qualifies(rule, c)).map(({ name, url }) => ({ name, url }))
    if (current) c.add(current)
    return list
  }
  return { grant, accepts, options }
}
