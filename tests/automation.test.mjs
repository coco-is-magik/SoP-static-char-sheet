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
  assert.equal(eligible(a, 'Skill'), false)
  assert.equal(castingAbility(a), '')
  assert.ok(!grants(c)[3].features.includes('Bonus feat'))
  add(a, 'features', { name: 'Fortified Casting', category: 'Boon' })
  assert.equal(castingAbility(a), 'CON')
  a.features[0].archived = true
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
