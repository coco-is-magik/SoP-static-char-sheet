import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actor, add, stat, skillTotal, speed, hitPoints, spent, wealth } from '../src/model.ts'
import { classes } from '../src/classes.ts'
import { table, progression, grants, casting, sphereLevel } from '../src/progression.ts'
import { earned, blended } from '../src/model.ts'
import { payment, attacks, pools } from '../src/play.ts'
import { companionStats } from '../src/companions.ts'
import { rankBudget } from '../src/rules.ts'
import { preset } from '../src/presets.ts'
import equipment from '../src/equipment.json' with { type: 'json' }
import { acquisitions, racialFeats } from '../src/acquisitions.ts'
import { effectiveRanks } from '../src/rules.ts'
import { hands } from '../src/hands.ts'
import { eligible, castingAbility, castingOptions, martialOption } from '../src/progression.ts'
import { talentChoices } from '../src/talents.ts'
import { gear } from '../src/gear.ts'
import { startingMagic, martialChoices, drawbackPoints } from '../src/progression.ts'
import { drawbackOptions } from '../src/drawbacks.ts'
import { remove, characterInput } from '../src/model.ts'
import { castingChoices } from '../src/progression.ts'
import { knownSpheres } from '../src/play.ts'
import { limits } from '../src/roster.ts'
import { baseGrants } from '../src/acquisitions.ts'
test('Bound Creature grants Conjuration only while valid, including linked rows', () => {
  const a = actor.parse({ classes: [{ name: 'Incanter', level: 1 }] })
  add(a, 'features', { category: 'Drawback', name: 'Verbal Casting' })
  add(a, 'features', { category: 'Boon', name: 'Bound Creature' })
  assert.ok(!knownSpheres(a).includes('Conjuration'))
  const focus = add(a, 'features', { category: 'Drawback', name: 'Focus Casting' })
  add(a, 'features', { category: 'Boon', name: 'Drawback Feat' })
  assert.ok(castingChoices(a).active.has('Bound Creature'))
  assert.ok(knownSpheres(a).includes('Conjuration'))
  add(a, 'spheres', { name: 'Conjuration', origin: 'Granted', grantSource: 'Bound Creature' })
  assert.equal(limits(a).conj, 1)
  remove(a, 'features', focus)
  assert.equal(limits(a).conj, 0)
})
test('Wild-Born grants Extra Companion instead of refunding paid Conjuration', () => {
  const a = actor.parse({
    classes: [{ name: 'Incanter', level: 1 }],
    spheres: [{ name: 'Conjuration', origin: 'Magic' }],
  })
  const budget = a.budgets.find((b) => b.name === 'Magic talents')
  a.details['Casting tradition'] = 'Wild-Born'
  assert.equal(spent(a, budget.id), 1)
  assert.equal(limits(a).conj, 2)
  assert.ok(baseGrants(a).some((g) => g.name === 'Extra Companion' && g.source === 'Bound Creature'))
  a.details['Casting tradition'] = 'Custom'
  assert.equal(limits(a).conj, 1)
})
test('card options require their parent and presets consume weighted credits', () => {
  const a = actor.parse({
    classes: [{ name: 'Incanter', level: 6 }],
    details: { 'Casting tradition': 'Blood Magic' },
  })
  assert.equal(castingChoices(a).boon, 0)
  assert.ok(castingChoices(a).active.has('Fortified Casting'))
  a.details['Casting tradition'] = 'Custom'
  add(a, 'features', {
    name: 'Card Casting [SM—]',
    category: 'Drawback',
    source: 'General drawback',
    choices: { Cooldown: 'yes', 'Mana Graveyard': 'yes' },
  })
  assert.equal(castingChoices(a).boon, 2)
  a.features[0].choices['Mana Pool'] = 'yes'
  assert.equal(castingChoices(a).boon, 4)
  assert.match(castingChoices(a).reason('Drawback', 'Ramp Up'), /Mana Pool/)
})
test('casting weights, conditions and eligibility survive restoration', () => {
  const a = actor.parse({ classes: [{ name: 'Incanter', level: 6 }] })
  const pick = (name, choices = {}) =>
    add(a, 'features', { category: 'Drawback', source: 'General drawback', name, choices })
  const totals = () => [castingChoices(a).boon, castingChoices(a).spell, drawbackPoints(a)]
  pick('Oathbound Casting [DbH]')
  assert.deepEqual(totals(), [0, 0, 0])
  a.features[0].choices.Oath = 'Oath against Harm'
  assert.deepEqual(totals(), [4, 4, 5])
  assert.equal(castingChoices(actor.parse(JSON.parse(JSON.stringify(a)))).boon, 4)
  a.features[0].archived = true
  pick('Vampiric Casting', { Times: '2' })
  assert.deepEqual(totals(), [2, 3, 3])
  a.features[1].archived = true
  pick('Charged Spells', { 'Daily Power': 'yes' })
  assert.deepEqual(totals(), [3, 2, 3])
  assert.match(castingChoices(a).reason('Drawback', 'Prepared Caster'), /Charged/)
  a.features[2].archived = true
  pick('Extended Casting', { Times: '2' })
  pick('Extended Casting')
  assert.deepEqual(totals(), [4, 4, 5])
  assert.match(castingChoices(a).reason('Boon', 'Bound Creature'), /Focus/)
  pick('Focus Casting')
  assert.equal(castingChoices(a).reason('Boon', 'Bound Creature'), '')
  assert.match(castingChoices(a).reason('Drawback', 'Galvanized'), /Focus/)
})
test('starting choices belong to the first casting grant and unfilled martial slots', () => {
  const a = actor.parse({
    classes: [
      { name: 'Incanter', level: 1 },
      { name: 'Thaumaturge', level: 1 },
    ],
  })
  const b = a.budgets[0],
    total = earned(a, b)
  assert.equal(startingMagic(a), 2)
  a.details['Casting tradition'] = 'Wizard'
  assert.equal(earned(a, b), total)
  add(a, 'spheres', {
    name: 'Light',
    origin: 'Tradition',
    grantTradition: 'Casting tradition',
    grantSource: 'Wizard',
  })
  assert.equal(spent(a, b.id), 1)
  a.classes.forEach((c) => (c.level = 0))
  assert.equal(startingMagic(a), 0)
  a.classes[0].level = 1
  assert.equal(startingMagic(a), 2)
  const m = actor.parse({ classes: [{ name: 'Conscript', level: 1 }] })
  for (const [name, n] of [
    ['Custom', 4],
    ['Knightly Arts', 1],
    ['Warden', 0],
    ['', 0],
  ]) {
    m.details['Martial tradition'] = name
    assert.equal(martialChoices(m), n, name)
  }
})
test('Equipment charges only purchased talents on new and saved characters', () => {
  const a = actor.parse({ classes: [{ name: 'Conscript', level: 3 }] })
  const budget = a.budgets.find((b) => b.name === 'Combat talents').id
  const sphere = add(a, 'spheres', { name: 'Equipment', origin: 'Combat' })
  const pick = { category: 'Combat talent', sphere, budget }
  assert.equal(spent(a, budget), 0)
  add(a, 'features', { ...pick, name: 'Armored Defense' })
  assert.equal(spent(a, budget), 1)
  add(a, 'features', { ...pick, name: 'Armored Deflection [Apoc]' })
  add(a, 'features', { ...pick, name: 'Shield Expert', cost: 0 })
  assert.equal(spent(a, budget), 2)
  const saved = actor.parse(JSON.parse(JSON.stringify(a)))
  assert.equal(spent(saved, budget), 2)
  saved.features[0].archived = true
  assert.equal(spent(saved, budget), 1)
  remove(saved, 'features', saved.features[1].id)
  assert.equal(spent(saved, budget), 0)
  add(saved, 'spheres', { name: 'Shield', origin: 'Combat' })
  assert.equal(spent(saved, budget), 1)
  remove(saved, 'spheres', sphere)
  assert.equal(spent(saved, budget), 1)
})
test('legacy martial traditions spend choices on Equipment picks and other base spheres', () => {
  const a = actor.parse({
    classes: [{ name: 'Conscript', level: 1 }],
    details: { 'Martial tradition': 'Custom' },
  })
  const budget = a.budgets.find((b) => b.name === 'Combat talents')
  const grant = { origin: 'Tradition', grantTradition: 'Martial tradition', grantSource: 'Custom' }
  const available = () => earned(a, budget) - spent(a, budget.id)
  const initial = available()
  const sphere = add(a, 'spheres', { ...grant, name: 'Equipment' })
  assert.equal(available(), initial)
  add(a, 'features', { category: 'Combat talent', name: 'Armor Training', sphere, budget: budget.id })
  assert.equal(available(), initial - 1)
  add(a, 'spheres', { ...grant, name: 'Barrage' })
  assert.equal(available(), initial - 2)
})
test('drawback credits stay with one eligible purchase, survive import and reverse on removal', () => {
  const a = actor.parse({ classes: [{ name: 'Incanter', level: 3 }] })
  const sphere = add(a, 'spheres', { name: 'Destruction', origin: 'Magic' }),
    budget = a.budgets[0].id
  const other = add(a, 'spheres', { name: 'Life', origin: 'Magic' })
  const drawbackId = add(a, 'features', {
    name: 'Energy Focus',
    category: 'Drawback',
    source: 'Sphere drawback',
    sphere,
  })
  assert.equal(drawbackPoints(a), 0)
  assert.ok(!drawbackOptions('Life')['Energy Focus'])
  assert.ok(drawbackOptions('Barrage')['Wild Shooter'])
  add(a, 'features', { name: 'Healing', sphere: other, budget, drawbackId })
  assert.equal(spent(a, budget), 3)
  for (const name of ['Fire Blast (blast type, fire)', 'Shock Blast (blast type, electricity)'])
    add(a, 'features', { name, sphere, budget, drawbackId })
  assert.equal(spent(a, budget), 4)
  const restored = characterInput.parse(JSON.parse(JSON.stringify({ version: 1, hero: a }))).hero
  assert.equal(spent(restored, budget), 4)
  restored.features[0].archived = true
  assert.equal(spent(restored, budget), 5)
  restored.features[0].archived = false
  remove(restored, 'features', drawbackId)
  assert.equal(spent(restored, budget), 5)
  assert.ok(restored.features.every((f) => !f.drawbackId))
})
import { weight, restrictions, load } from '../src/model.ts'
test('masterwork backpack changes carrying STR only while worn, once', () => {
  const base = equipment.find((i) => i.name === 'Backpack (empty)')
  const a = actor.parse({ items: [{ ...base, stats: { Masterwork: 'yes' } }] })
  a.scores[0].base = 10
  const pack = a.items[0]
  assert.equal(wealth(a).goods, 50)
  assert.equal(load(a).carried, 4)
  assert.equal(load(a).str, 10)
  pack.slot = 'Slotless'
  assert.equal(load(a).strength, 10)
  assert.deepEqual(load(a).thresholds, [38, 76, 115])
  assert.equal(load(actor.parse(JSON.parse(JSON.stringify(a)))).str, 11)
  pack.stats['Pack size'] = 'Small'
  assert.equal(load(a).carried, 1)
  pack.stored = true
  assert.equal(load(a).str, 10)
  pack.stored = false
  add(a, 'items', { name: 'Masterwork Backpack', slot: 'Slotless' })
  assert.equal(load(a).str, 11)
  pack.qty = 0
  a.items[1].slot = ''
  assert.equal(load(a).str, 10)
  pack.qty = 1
  pack.stats = {}
  assert.deepEqual([gear(pack).value, weight(a, pack), load(a).str], [2, 2, 10])
})
test('EitR and paid finesse use DEX for attacks independently of grip and damage', () => {
  const names = [
    'Chain, spiked',
    'Curve blade, elven',
    'Rapier',
    'Whip',
    'Dagger',
    'Longsword',
    'Spiked chain',
    'Elven curve blade',
    'Claw',
    'Unarmed strike',
  ]
  const a = actor.parse({
    items: names.map((name) => ({ ...equipment.find((i) => i.name === name), name, slot: 'Weapon' })),
  })
  a.scores[0].base = 14
  a.scores[1].base = 20
  assert.match(attacks(a)[0].detail, /^\+2 .*2d4\+3/)
  a.optionalRules = { elephantInTheRoom: true }
  for (const attack of attacks(a))
    assert.match(attack.detail, attack.name === 'Longsword' ? /^\+2 .*STR/ : /^\+5 .*DEX/, attack.name)
  assert.match(attacks(a)[0].detail, /2d4\+3 .*2H/)
  add(a, 'items', { name: 'Chain coat', slot: 'Armor' })
  assert.match(attacks(a)[0].detail, /^\+5 .*2d4\+2 .*1H/)
  a.items[0].stats['Attack ability'] = 'STR'
  assert.match(attacks(a)[0].detail, /^\+2 /)
  a.items[0].stats['Attack ability'] = 'DEX'
  a.optionalRules.elephantInTheRoom = false
  assert.match(attacks(a)[0].detail, /^\+2 /)
  add(a, 'features', { category: 'Feat', name: 'Weapon Finesse' })
  assert.match(attacks(a)[0].detail, /^\+5 /)
})
test('a light pick at DEX 18 and BAB 0 uses only its own weapon enhancements', () => {
  const pick = { ...equipment.find((i) => i.name === 'Pick, light'), slot: 'Weapon' }
  const a = actor.parse({
    classes: [{ name: 'Incanter', level: 1 }],
    features: [{ category: 'Feat', name: 'Weapon Finesse' }],
    items: [pick, pick],
  })
  a.scores[1].base = 18
  const [plain, magic] = a.items
  const lines = () => attacks(a).map((x) => x.detail.split(' · ').slice(0, 2).join(' '))
  assert.deepEqual(lines(), ['+4 1d4', '+4 1d4'])
  const enhance = (target, value) => ({ target, value, type: 'Enhancement' })
  magic.modifiers.push(enhance('Attack', 1), enhance('Damage', 1))
  assert.deepEqual(lines(), ['+4 1d4', '+5 1d4+1'])
  magic.stats.Masterwork = 'yes'
  plain.modifiers.push(enhance('Attack', 3), enhance('Damage', 3))
  assert.deepEqual(lines(), ['+7 1d4+3', '+5 1d4+1'])
  add(a, 'conditions', { name: 'Weapon buff', modifiers: [enhance('Attack', 2), enhance('Damage', 2)] })
  assert.deepEqual(lines(), ['+7 1d4+3', '+6 1d4+2'])
  const second = attacks(a)[1]
  assert.equal(second.itemId, magic.id)
  assert.equal(second.toHit.total, 6)
  assert.deepEqual(
    second.toHit.parts.filter((p) => p.suppressed).map((p) => p.source),
    ['Pick, light', 'Masterwork'],
  )
  assert.deepEqual(
    second.toHit.parts.filter((p) => !p.suppressed).map((p) => [p.source, p.value]),
    [
      ['BAB', 0],
      ['Size', 0],
      ['DEX', 4],
      ['Weapon buff', 2],
    ],
  )
  a.conditions[0].active = false
  plain.stored = true
  assert.deepEqual(lines(), ['+5 1d4+1'])
})
test('quality calculations are reversible and retain base data through saves', () => {
  const a = actor.parse({
    ancestry: preset('Human', 'DEX'),
    items: [{ ...equipment.find((i) => i.name === 'Chainmail'), slot: 'Armor' }],
  })
  a.scores[0].base = 20
  const i = a.items[0]
  i.stats.Masterwork = 'yes'
  assert.equal(wealth(a).goods, 300)
  assert.equal(restrictions(a).penalty, 4)
  i.stats.Material = 'Mithral'
  assert.equal(wealth(a).goods, 4150)
  assert.equal(weight(a, i), 20)
  assert.equal(restrictions(a).penalty, 2)
  assert.equal(restrictions(a).dex, 4)
  assert.equal(gear(i).stats['Spell failure'], '20%')
  assert.equal(speed(a), 30)
  assert.deepEqual(gear(actor.parse(JSON.parse(JSON.stringify(a))).items[0]), gear(i))
  i.stats.Material = ''
  assert.equal(speed(a), 20)
  assert.equal(weight(a, i), 40)
  assert.equal(i.stats['Check penalty'], '-5')
  const shield = equipment.find((i) => i.name === 'Shield, heavy wooden')
  const dark = gear({ ...shield, stats: { ...shield.stats, Material: 'Darkwood', Masterwork: 'yes' } })
  assert.deepEqual([dark.weight, dark.value, dark.stats['Check penalty']], [5, 257, '0'])
})
test('masterwork only improves its weapon and does not stack with enhancement', () => {
  const a = actor.parse({
    items: ['Rapier', 'Longsword'].map((name) => ({
      ...equipment.find((i) => i.name === name),
      slot: 'Weapon',
    })),
  })
  a.scores[0].base = 10
  const item = a.items[0]
  item.stats.Masterwork = 'yes'
  assert.equal(gear(item).value, 320)
  assert.match(attacks(a)[0].detail, /^\+1 /)
  assert.match(attacks(a)[1].detail, /^\+0 /)
  item.stats.Material = 'Adamantine'
  assert.equal(gear(item).value, 3020)
  assert.equal(gear(item).attack, 1)
  item.stats.Material = 'Cold iron'
  assert.equal(gear(item).value, 340)
  item.stats.Material = 'Alchemical silver'
  assert.equal(gear(item).value, 410)
  assert.match(attacks(a)[0].detail, /1d6-1/)
  item.modifiers.push({ target: 'Attack', type: 'Enhancement', value: 2 })
  assert.match(attacks(a)[0].detail, /^\+2 /)
})
test('known armor material compatibility, ammunition and double weapon pricing', () => {
  const quality = (name, Material) => {
    const i = equipment.find((i) => i.name === name)
    return gear({ ...i, stats: { ...i.stats, Material, Masterwork: 'yes' } })
  }
  const cloth = quality('Leather', 'Darkleaf cloth')
  assert.equal(cloth.value, 760)
  assert.equal(cloth.stats['Spell failure'], '5%')
  assert.ok(!cloth.options.includes('Mithral'))
  assert.equal(quality('Full plate', 'Dragonhide').value, 3300)
  assert.equal(quality('Arrows (20)', '').value, 121)
  assert.equal(quality('Sword, two-bladed', '').value, 700)
  assert.equal(quality('Longsword', 'Darkwood').weight, 4)
  assert.ok(quality('Spear', 'Cold iron').options.includes('Cold iron'))
  assert.ok(quality('Spear', 'Adamantine').options.includes('Adamantine'))
  assert.ok(quality('Spear', 'Alchemical silver').options.includes('Alchemical silver'))
  assert.ok(!quality('Longbow', 'Cold iron').options.includes('Cold iron'))
})
test('Martial Raveler replaces casting and restores it on removal', () => {
  const a = actor.parse({
    classes: [{ name: 'Raveler', level: 5, choices: { Archetype: 'Martial Raveler' } }],
  })
  const c = a.classes[0]
  assert.equal(progression(c).combat, 8)
  assert.equal(progression(c).blended, 0)
  assert.equal(casting(a).enabled, false)
  assert.equal(
    grants(c)
      .flatMap((r) => r.features)
      .filter((n) => n === 'Bonus feat').length,
    2,
  )
  c.choices.Archetype = ''
  assert.equal(casting(a).enabled, true)
  assert.equal(progression(c).combat, 0)
})
test('hands and damage follow equipment changes and restore saved grip', () => {
  const a = actor.parse({
    items: [
      { ...equipment.find((i) => i.name === 'Chain, spiked'), slot: 'Weapon' },
      { name: 'Chain coat', slot: 'Armor' },
    ],
  })
  a.scores[0].base = 18
  assert.equal(hands(a).free, 1)
  assert.match(attacks(a)[0].detail, /2d4\+4/)
  a.items[0].stats.Grip = '1'
  a.items[1].stored = true
  assert.equal(hands(a).free, 0)
  assert.match(attacks(a)[0].detail, /2d4\+6/)
  add(a, 'items', { name: 'Shield', slot: 'Shield' })
  assert.equal(hands(a).over, 1)
  a.items[1].stored = false
  assert.equal(hands(a).over, 0)
  assert.deepEqual(hands(actor.parse(JSON.parse(JSON.stringify(a)))), hands(a))
})
test('archetype eligibility and casting ability follow active sources', () => {
  const a = actor.parse({
    classes: [{ name: 'Thaumaturge', level: 4, choices: { Archetype: 'Martial Thaumaturge' } }],
    details: { 'Casting ability': 'CON', 'Martial tradition': 'Knightly Arts' },
  })
  const c = a.classes[0]
  assert.equal(progression(c).combat, 2)
  assert.equal(eligible(a, 'Combat'), true)
  assert.equal(eligible(a, 'Skill'), true)
  assert.equal(castingAbility(a), '')
  assert.ok(!grants(c)[3].features.includes('Bonus feat'))
  add(a, 'features', { name: 'Fortified Casting', category: 'Boon' })
  assert.equal(castingAbility(a), '')
  for (const name of ['Draining Casting', 'Verbal Casting'])
    add(a, 'features', { name, category: 'Drawback', source: 'General drawback' })
  assert.equal(castingAbility(a), 'CON')
  a.features[0].archived = true
  a.features.slice(1).forEach((f) => (f.archived = true))
  c.choices.Archetype = ''
  assert.ok(grants(c)[3].features.includes('Bonus feat'))
  assert.equal(eligible(a, 'Combat'), false)
  assert.equal(acquisitions(a).length, 0)
  for (const name of ['Shifter (Spheres)', 'Armorist', 'Mageknight']) {
    c.name = name
    c.choices.Archetype = martialOption(c)
    assert.equal(progression(c).blended, name === 'Shifter (Spheres)' ? 3 : 2)
    assert.equal(progression(c).magic, 0)
  }
  c.name = 'Armorist'
  assert.deepEqual(castingOptions(a), ['WIS'])
  assert.equal(castingAbility(a), 'WIS')
  a.details['Casting tradition'] = 'Blood Magic'
  assert.equal(castingAbility(a), 'CON')
  c.name = 'Agent'
  assert.equal(eligible(a, 'Skill'), true)
  assert.equal(eligible(a, 'Magic'), false)
})
test('talent candidates and actions follow BAB, ownership, and suspension', () => {
  const a = actor.parse({
    classes: [{ name: 'Conscript', level: 4 }],
    details: { 'Martial tradition': 'Custom' },
  })
  const sphere = add(a, 'spheres', {
    name: 'Barrage',
    origin: 'Tradition',
    grantSource: 'Custom',
    grantTradition: 'Martial tradition',
  })
  assert.equal(attacks(a)[0].name, 'Barrage')
  const blossom = () => talentChoices(a).some((t) => t.name.startsWith('Death Blossom'))
  assert.equal(blossom(), false)
  add(a, 'features', { sphere, name: 'Cone Of Death', category: 'Combat talent' })
  assert.equal(blossom(), false)
  a.classes[0].level = 5
  assert.equal(blossom(), true)
  a.features[0].archived = true
  assert.equal(blossom(), false)
  a.classes[0].name = 'Wizard'
  assert.equal(attacks(a).length, 0)
  assert.deepEqual(talentChoices(a), [])
  a.classes[0].name = 'Conscript'
  assert.equal(attacks(a).length, 1)
})
test('racial feats follow replacements without costing slots or doubling a learned feat', () => {
  const a = actor.parse({ classes: [{ name: 'Fighter', level: 3 }], ancestry: preset('Human', 'STR') })
  const base = stat(a, 'Will')
  a.ancestry.alternate = ['Shadowhunter']
  assert.equal(stat(a, 'Will'), base + 2)
  assert.equal(spent(a, a.budgets[3].id), 0)
  assert.equal(acquisitions(a)[0].source, 'Human · Shadowhunter')
  add(a, 'features', { name: 'Iron Will', category: 'Feat', budget: a.budgets[3].id })
  assert.equal(stat(a, 'Will'), base + 2)
  a.ancestry.alternate = []
  assert.equal(stat(a, 'Will'), base + 2)
  assert.equal(spent(a, a.budgets[3].id), 1)
  a.features[0].archived = true
  assert.equal(stat(a, 'Will'), base)
})
test('Focused Study choices survive level changes and JSON; granted ranks scale Skill Focus', () => {
  const a = actor.parse({ classes: [{ name: 'Fighter', level: 10 }], ancestry: preset('Human', 'STR') })
  a.ancestry.alternate = ['Focused Study']
  const s = a.skills.find((s) => s.name === 'Perception')
  const grants = racialFeats(a)
  assert.deepEqual(
    grants.map((g) => g.level),
    [1, 8],
  )
  a.details[grants[1].key] = s.id
  const id = add(a, 'spheres', { name: 'Scout', origin: 'Combat' })
  add(a, 'features', { name: 'Great Senses [utility]', category: 'Combat talent', sphere: id })
  assert.equal(effectiveRanks(a, s.name), 10)
  assert.equal(skillTotal(a, s), 16)
  assert.equal(s.ranks, 0)
  a.classes[0].level = 9
  assert.equal(skillTotal(a, s), 12)
  a.classes[0].level = 7
  assert.equal(skillTotal(a, s), 7)
  a.classes[0].level = 16
  const b = actor.parse(JSON.parse(JSON.stringify(a)))
  assert.equal(racialFeats(b)[1].choice, 'Perception')
  assert.equal(racialFeats(b).length, 3)
  b.features[0].archived = true
  assert.equal(effectiveRanks(b, s.name), 0)
})
test('fixed class and martial tradition acquisitions disappear with their source', () => {
  const a = actor.parse({
    classes: [{ name: 'Wizard', level: 1 }],
    features: [{ name: 'Martial Tradition', category: 'Class feature' }],
    details: { 'Martial tradition': 'Knightly Arts' },
  })
  assert.deepEqual(
    acquisitions(a).map((g) => g.name),
    ['Scribe Scroll', 'Armor Training', 'Knightly Training', 'Shield Training'],
  )
  a.classes = []
  a.details['Martial tradition'] = ''
  assert.deepEqual(acquisitions(a), [])
})
test('a lost sphere grant suspends its strike without buying the sphere or losing the talent', () => {
  const a = actor.parse({
    classes: [
      {
        name: 'Incanter',
        level: 3,
        specializations: ['Sphere Specialization'],
        choices: { 'Sphere Specialization': 'Destruction' },
      },
    ],
  })
  const sphere = add(a, 'spheres', {
    name: 'Destruction',
    origin: 'Granted',
    grantSource: 'Incanter specialization',
  })
  const budget = a.budgets[0].id
  add(a, 'features', { name: 'Energy Strike (blast shape) [strike]', sphere, budget })
  assert.equal(attacks(a).length, 2)
  a.classes[0].specializations = []
  assert.equal(attacks(a).length, 0)
  assert.equal(spent(a, budget), 1)
  Object.assign(a.spheres[0], {
    origin: 'Tradition',
    grantSource: 'Wizard',
    grantTradition: 'Casting tradition',
  })
  a.details['Casting tradition'] = 'Wizard'
  assert.equal(attacks(a).length, 2)
  a.details['Casting tradition'] = ''
  assert.equal(attacks(a).length, 0)
  assert.equal(a.features[0].archived, false)
})
test('companion form, archetype and learned talent recalculate without writing current HP', () => {
  const a = actor.parse({
    classes: [{ name: 'Incanter', level: 3 }],
    spheres: [{ name: 'Conjuration' }],
  })
  const c = actor.parse({ details: { Source: 'Conjuration', Form: 'Biped' }, hp: 8 })
  const original = companionStats(a, c)
  c.details.Archetype = 'Mage'
  assert.match(companionStats(a, c).summary, /3d6 · BAB \+1/)
  assert.ok(companionStats(a, c).hp < original.hp)
  add(c, 'features', { name: 'Quick Companion (form)' })
  assert.ok(companionStats(a, c).ac > original.ac)
  assert.equal(c.hp, 8)
})
test('alternate racial traits replace the old grants and restore cleanly', () => {
  const a = actor.parse({
    classes: [{ name: 'Fighter' }],
    ancestry: preset('Human', 'STR'),
    details: { 'Dual Talent': 'DEX' },
  })
  assert.equal(rankBudget(a, 0).normal, 3)
  a.ancestry.alternate = ['Dual Talent']
  assert.equal(rankBudget(a, 0).normal, 2)
  assert.equal(earned(a, a.budgets[3]), 2)
  assert.equal(stat(a, 'Touch'), 11)
  a.ancestry.alternate = []
  assert.equal(stat(a, 'Touch'), 10)
})
test('every class has 20 levels; specialization trades do not mutate grants', () => {
  for (const name of classes) {
    const t = table({ name })
    assert.equal(t.levels.length, 20, name)
    assert.ok(t.die >= 6 && t.ranks >= 2, name)
    for (const r of t.levels) assert.ok(r.slice(0, 4).every(Number.isFinite), name)
  }
  const a = actor.parse({
    classes: [
      {
        name: 'Incanter',
        level: 3,
        specializations: ['Sphere Specialization', 'Channel Energy'],
        choices: { 'Sphere Specialization': 'Destruction' },
      },
    ],
    details: { 'Casting ability': 'INT' },
  })
  const c = a.classes[0]
  a.scores[3].base = 16
  assert.equal(sphereLevel(a, 'Destruction'), 4)
  assert.equal(stat(a, 'Spell points'), 6)
  assert.equal(pools(a)[0].max, 6)
  assert.equal(earned(a, a.budgets[0]), 7)
  assert.equal(earned(a, a.budgets[3]), 2)
  assert.equal(progression(c).bab, 1)
  assert.equal(hitPoints(a).max, 14)
  assert.equal(attacks(a)[0].name, 'Destructive Blast')
  assert.deepEqual(grants(c), grants(actor.parse(JSON.parse(JSON.stringify(a))).classes[0]))
  assert.match(attacks(a)[0].detail, /2d6\+1/)
  assert.ok(grants(c)[2].features.includes('Intense Magic (Su)'))
  c.level = 1
  assert.deepEqual(pools(a), [])
  c.level = 3
  c.specializations = []
  assert.equal(earned(a, a.budgets[3]), 4)
  assert.equal(attacks(a).length, 0)
})
test('delayed conscript specialization and blended selections only consume their shared grant once', () => {
  const a = actor.parse({
    classes: [{ name: 'Conscript', level: 4, choices: { 'Additional sphere': 'Barrage' } }],
  })
  assert.equal(earned(a, a.budgets[1]), 5)
  assert.ok(grants(a.classes[0])[3].features.includes('Always Ready (Ex)'))
  a.classes[0].name = 'Prodigy'
  a.classes[0].level = 1
  add(a, 'spheres', { name: 'Barrage', origin: 'Combat' })
  assert.equal(blended(a).left, 0)
  assert.equal(earned(a, a.budgets[1]), 1)
})
test('armor and shield project once, speed and penalties recover, weapons follow storage', () => {
  const a = actor.parse({ ancestry: preset('Human', 'DEX'), classes: [{ name: 'Conscript', level: 2 }] })
  a.scores[1].base = 16
  a.scores[0].base = 20
  for (const name of ['Chainmail', 'Shield, heavy steel', 'Longsword']) {
    const item = equipment.find((x) => x.name === name)
    add(a, 'items', { ...item, slot: item.category })
  }
  assert.deepEqual(
    ['Armor class', 'Touch', 'Flat-footed'].map((k) => stat(a, k)),
    [20, 12, 18],
  )
  assert.equal(speed(a), 20)
  assert.equal(skillTotal(a, a.skills[0]), -3)
  assert.equal(attacks(a)[0].name, 'Longsword')
  a.items.forEach((i) => (i.stored = true))
  assert.equal(speed(a), 30)
  assert.equal(attacks(a).length, 0)
  assert.equal(stat(a, 'Armor class'), 14)
})
test('feat casting, archived strike, temporary HP and sphere spending have one source', () => {
  const a = actor.parse({
    classes: [{ name: 'Fighter', level: 3 }],
    features: [
      { name: 'Basic Magic Training', category: 'Feat' },
      { name: 'Spell Attack', category: 'Feat' },
      { name: 'Energy Strike (blast shape) [strike]' },
    ],
    conditions: [{ modifiers: [{ target: 'Temporary HP', value: 7 }] }],
  })
  add(a, 'spheres', { name: 'Destruction', origin: 'Magic' })
  assert.equal(spent(a, a.budgets[0].id), 1)
  assert.equal(stat(a, 'Spell points'), 1)
  assert.equal(hitPoints(a).temporary, 7)
  assert.equal(attacks(a).length, 3)
  a.conditions[0].active = false
  a.features.forEach((f) => (f.archived = true))
  assert.equal(casting(a).enabled, false)
  assert.equal(hitPoints(a).temporary, 0)
  assert.equal(attacks(a).filter((x) => x.special).length, 0)
})
test('exact change, insufficient money and invalid prices never mutate an actor', () => {
  const a = actor.parse({ nums: { Platinum: 2, Copper: 2 } })
  assert.equal(payment(a, 21), null)
  assert.equal(payment(a, -1), null)
  assert.equal(payment(a, 0.001), null)
  assert.equal(wealth(a).cash, 20.02)
  Object.assign(a.nums, payment(a, 15.01))
  assert.equal(wealth(a).cash, 5.01)
})
test('disabling optional grants preserves paid ranks; cohorts use granted ranks', () => {
  const a = actor.parse({
    classes: [{ name: 'Fighter' }],
    skills: [
      { name: 'Profession', ranks: 1 },
      { name: 'Craft', ranks: 2 },
    ],
    spheres: [{ name: 'Leadership' }],
  })
  a.optionalRules = { backgroundSkills: true, jobSkillPoint: true }
  assert.equal(rankBudget(a, 0).left, 2)
  a.optionalRules = {}
  assert.equal(rankBudget(a, 0).left, -1)
  assert.equal(a.skills[1].ranks, 2)
  const c = actor.parse({ details: { Source: 'Leadership', Form: 'Warrior' } })
  assert.equal(companionStats(a, c).scale, 1)
  a.classes[0].level = 6
  assert.equal(companionStats(a, c).scale, 5)
})
