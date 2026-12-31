import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reactive } from 'vue'
import { actor, add, component, stat, load, speed, restrictions } from '../src/model.ts'
import { defensiveReport } from '../src/defenses.ts'
import { classPowers } from '../src/classPowers.ts'
import { attacks, pools, knownSpheres } from '../src/play.ts'
import { bonusSlots } from '../src/slots.ts'
import { sphereTraining } from '../src/training.ts'
import { progression, trained } from '../src/progression.ts'
import { baseGrants } from '../src/acquisitions.ts'
import { contributions } from '../src/effects.ts'
import { createSheetAPI } from '../src/api/sheet.ts'
import equipment from '../src/equipment.json' with { type: 'json' }
const talent = (name) => ({ name, category: 'Combat talent' })
function setup(level, ...talents) {
  const a = reactive(
    actor.parse({ classes: [{ name: 'Conscript', level }], features: talents.map(talent) }),
  )
  a.overrides.Strength = 22
  return a
}
function wear(a, name) {
  const item = equipment.find((i) => i.name === name)
  add(a, 'items', { ...item, slot: item.category })
  return a.items.at(-1)
}
test('Conscript restricted feat slots, Guardian package and resource thresholds', () => {
  const a = setup(18)
  const c = a.classes[0]
  c.specializations = ['Squadron Commander', 'Coordinated Combatant']
  const slots = bonusSlots(a).filter((s) => /^(Teamwork|Squadron)/.test(s.kind))
  assert.deepEqual(
    slots.map((s) => s.at),
    [1, 1, 8, 10, 18],
  )
  assert.ok(slots.every((s) => !s.automatic.length))
  c.specializations = ['Cavalier Training', 'Ki Cultivator', 'Resolve']
  assert.deepEqual(sphereTraining(a).find((s) => s.sphere === 'Guardian').packages, ['Challenge'])
  c.level = 2
  assert.ok(!pools(a).some((p) => p.name === 'Ki'))
  c.level = 3
  assert.equal(pools(a).find((p) => p.name === 'Ki').max, 1)
  assert.equal(pools(a).find((p) => p.name === 'Resolve').max, 2)
})
test('Finesse Training limits Dexterity damage to unlocked choices', () => {
  const a = setup(3)
  a.scores[1].base = 18
  const c = a.classes[0]
  c.specializations = ['Finesse Training']
  c.choices = { 'Finesse Training': 'Dagger, Rapier' }
  wear(a, 'Rapier')
  const rapier = () => attacks(a).find((r) => r.name === 'Rapier')
  assert.equal(rapier().toHit.total, 7)
  c.level = 4
  assert.doesNotMatch(rapier().detail, /1d6\+4/)
  c.level = 12
  assert.match(rapier().detail, /1d6\+4/)
  c.specializations = []
  assert.doesNotMatch(rapier().detail, /1d6\+4/)
})
test('Indomitable Will replaces only the Conscript base progression', () => {
  const a = setup(6)
  const c = a.classes[0]
  const original = stat(a, 'Will')
  c.specializations = ['Indomitable Will']
  assert.equal(component(a, 'Will', 'Base'), 5)
  assert.equal(stat(a, 'Will'), original + 3)
  for (let level = 1; level <= 20; level++) {
    c.level = level
    const good = 2 + Math.floor(level / 2)
    assert.deepEqual(progression(c).saves, [good, good, good])
  }
  c.level = 6
  add(a, 'classes', { name: 'Wizard', level: 1 })
  assert.equal(component(a, 'Will', 'Base'), 7)
  c.level = 0
  assert.equal(component(a, 'Will', 'Base'), 2)
  c.level = 6
  c.specializations = []
  assert.equal(component(a, 'Will', 'Base'), 4)
})
test('Conscript training scales with class levels and drops inactive grants', () => {
  const a = setup(2)
  const c = a.classes[0]
  a.nums.Speed = 30
  c.specializations = ['Fast Movement', 'Finesse Training', 'Mount']
  assert.equal(speed(a), 30)
  assert.ok(baseGrants(a).some((g) => g.name === 'Finesse Fighting'))
  assert.ok(classPowers(a).some((p) => p.name === 'Mount'))
  c.level = 3
  assert.equal(speed(a), 40)
  c.level = 18
  assert.equal(speed(a), 70)
  assert.ok(trained(c, 'Ride'))
  c.specializations = ['Sneak Attack', 'Inspiration']
  assert.equal(speed(a), 30)
  assert.equal(classPowers(a).find((p) => p.name === 'Sneak Attack').dice, 6)
  assert.equal(pools(a).find((p) => p.name === 'Inspiration').max, 9)
  assert.ok(!trained(c, 'Ride'))
  c.specializations = ['Swashbuckler Training', 'Blackpowder Training']
  assert.ok(knownSpheres(a).includes('Fencing'))
  assert.ok(baseGrants(a).some((g) => g.name === 'Firearm Proficiency'))
  assert.equal(pools(a).find((p) => p.name === 'Grit / Panache').max, 2)
  c.specializations = []
  assert.ok(!knownSpheres(a).includes('Fencing'))
  assert.ok(!pools(a).some((p) => p.name === 'Inspiration'))
})
const defenses = (a) => ['Armor class', 'Touch', 'Flat-footed', 'CMD'].map((k) => stat(a, k))
const pair = ['Armored Deflection [Apoc]', 'Armored Defense']
test('armor talents use the lower of half a worn suit and the BAB cap, including BAB zero', () => {
  const a = setup(1, ...pair)
  a.classes[0].name = 'Wizard'
  assert.deepEqual(defenses(a), [10, 10, 10, 10])
  const suit = wear(a, 'Full plate')
  assert.deepEqual(defenses(a), [19, 11, 19, 11])
  a.classes[0].name = 'Conscript'
  for (const [level, b] of [
    [1, 1],
    [3, 1],
    [5, 1],
    [6, 2],
    [8, 2],
    [9, 3],
    [12, 4],
    [15, 4],
    [20, 4],
  ]) {
    a.classes[0].level = level
    assert.deepEqual(defenses(a), [19, 10 + b, 19, 10 + level + b])
  }
  suit.stats.AC = '+5'
  assert.equal(stat(a, 'Touch'), 12)
  suit.stats.AC = '+1'
  assert.equal(stat(a, 'Touch'), 10)
  suit.stats.AC = '+6'
  suit.slot = ''
  assert.equal(stat(a, 'Touch'), 10)
  suit.slot = 'Armor'
  suit.stored = true
  assert.equal(stat(a, 'Touch'), 10)
  suit.stored = false
  suit.qty = 0
  assert.equal(stat(a, 'Touch'), 10)
  suit.qty = 1
  add(a, 'containers', { stored: true })
  suit.container = a.containers[0].id
  assert.equal(stat(a, 'Touch'), 10)
  a.containers[0].stored = false
  assert.equal(stat(a, 'Touch'), 13)
  a.features[0].archived = true
  assert.deepEqual(defenses(a), [16, 10, 16, 33])
  a.features.splice(1, 1)
  assert.equal(stat(a, 'CMD'), 30)
})
test('only the strongest worn suit feeds the two circumstance bonuses, shielding and competing armor stay separate', () => {
  const a = setup(18, ...pair, ...pair)
  wear(a, 'Chain shirt')
  wear(a, 'Breastplate')
  wear(a, 'Shield, heavy steel')
  add(a, 'conditions', {
    name: 'Magical ward',
    modifiers: [
      { target: 'Armor class', type: 'Armor', value: 10 },
      { target: 'Armor class', type: 'Natural armor', value: 4 },
    ],
  })
  assert.deepEqual(defenses(a), [26, 13, 26, 31])
  assert.equal(
    contributions(a).filter((m) => m.type === 'Circumstance' && m.target === 'Touch').length,
    1,
  )
  a.features[0].modifiers.push({ target: 'Touch', type: 'Circumstance', value: 1 })
  assert.equal(stat(a, 'Touch'), 11)
  a.overrides.Touch = 24
  assert.equal(stat(a, 'Touch'), 24)
  a.features = []
  assert.equal(defensiveReport(a), null)
})
test('custom suits use their typed AC modifier once, ignoring legacy armor and unrelated bonuses', () => {
  const a = setup(12, ...pair, 'Armor Expert')
  a.nums['AC Armor'] = 3
  const suit = wear(a, 'Padded')
  delete suit.stats.AC
  suit.modifiers.push({ target: 'Armor class', type: 'Armor', value: 5 })
  assert.deepEqual(defenses(a), [16, 13, 16, 25])
  suit.stats.AC = '5'
  assert.deepEqual(defenses(a), [16, 13, 16, 25])
  suit.slot = ''
  assert.deepEqual(defenses(a), [13, 10, 13, 22])
})
test('inactive grants and other categories do not qualify, and multiclass scaling uses BAB', () => {
  const a = setup(5)
  add(a, 'classes', { name: 'Wizard', level: 1 })
  const sphere = add(a, 'spheres', {
    name: 'Equipment',
    grantSource: 'Removed source',
    origin: 'Granted',
  })
  add(a, 'features', { ...talent('Armored Deflection'), sphere })
  add(a, 'features', { category: 'Feat', name: 'Armored Defense' })
  wear(a, 'Breastplate')
  assert.equal(stat(a, 'Touch'), 10)
  delete a.spheres[0].grantSource
  assert.equal(stat(a, 'Touch'), 11)
  assert.equal(stat(a, 'CMD'), 15)
  a.classes[1].level = 2
  assert.equal(stat(a, 'Touch'), 12)
  a.spheres[0].name = 'Shield'
  assert.equal(stat(a, 'Touch'), 10)
})
test('Armor Expert and Shield Expert improve the matching item, independent of the PF trait and masterwork', () => {
  const a = setup(7, 'Armor Expert [High. HB]', 'Shield Expert', ...pair)
  const armor = wear(a, 'Full plate')
  wear(a, 'Shield, heavy wooden')
  assert.deepEqual(defenses(a), [23, 12, 23, 19])
  assert.equal(restrictions(a).penalty, 8)
  a.classes[0].level = 8
  assert.equal(restrictions(a).penalty, 6)
  add(a, 'features', { name: 'Armor Expert', category: 'Trait', choices: { Catalog: 'yes' } })
  armor.stats.Masterwork = 'yes'
  assert.equal(restrictions(a).penalty, 4)
  a.classes[0].level = 16
  assert.deepEqual(defenses(a), [23, 15, 23, 31])
  assert.equal(restrictions(a).penalty, 2)
  add(a, 'features', {
    name: 'Armor Focus (full plate)',
    category: 'Feat',
    modifiers: [{ target: 'Armor class', type: 'Untyped', value: 1 }],
  })
  assert.equal(stat(a, 'Armor class'), 23)
  a.features.at(-1).archived = true
  a.features[0].archived = true
  assert.equal(restrictions(a).penalty, 4)
  assert.deepEqual(defenses(a), [22, 14, 22, 30])
})
test('Magic Armor derives deflection from armor enhancement, competes with rings and keeps shield enhancement separate', () => {
  const a = setup(18, 'Magic Armor', ...pair, 'Tough Shield [EO3]', 'Deflecting Shield')
  const armor = wear(a, 'Chain shirt')
  const shield = wear(a, 'Shield, heavy steel')
  const mod = (n) => ({ type: 'Enhancement', target: 'Armor class', value: n })
  armor.modifiers.push(mod(2))
  shield.modifiers.push(mod(1))
  assert.deepEqual(defenses(a), [21, 18, 21, 36])
  add(a, 'items', {
    name: 'Ring',
    slot: 'Ring 1',
    modifiers: [{ target: 'Armor class', type: 'Deflection', value: 3 }],
  })
  assert.deepEqual(defenses(a), [22, 19, 22, 37])
  shield.stats.Blade = 'Klar'
  shield.stats['Shield suspended'] = 'yes'
  assert.deepEqual(defenses(a), [19, 16, 19, 34])
  armor.stored = true
  assert.deepEqual(defenses(a), [13, 13, 13, 31])
})
test('Tower Shield Mastery scales every five BAB, caps at zero penalty and respects other DEX limits', () => {
  const a = setup(4, 'Tower Shield Mastery', 'Shield Expert')
  wear(a, 'Shield, tower')
  assert.equal(restrictions(a).dex, 3)
  assert.equal(restrictions(a).penalty, 9)
  a.classes[0].level = 10
  assert.equal(restrictions(a).dex, 5)
  assert.equal(restrictions(a).penalty, 6)
  wear(a, 'Full plate')
  assert.equal(restrictions(a).dex, 1)
  a.items[0].stats['Check penalty'] = '-1'
  assert.equal(restrictions(a).penalty, 6)
})
test('Unfettering Armor restores speed by armor type without bypassing load', () => {
  const a = setup(6, 'Unfettering Armor [Apoc]')
  a.nums.Speed = 30
  const armor = wear(a, 'Breastplate')
  assert.equal(speed(a), 30)
  armor.stats.Type = 'Heavy armor'
  assert.equal(speed(a), 20)
  a.classes[0].level = 7
  assert.equal(speed(a), 30)
  a.overrides.Strength = 8
  assert.equal(speed(a), 20)
})
test('Unarmored Training follows martial grants, class skills, conditions and capacity without circular calculations', () => {
  const a = setup(9)
  a.details['Martial tradition'] = 'Courtesan'
  assert.deepEqual(defenses(a), [16, 16, 16, 19])
  const acro = a.skills.find((s) => s.name === 'Acrobatics')
  acro.classSkill = true
  acro.ranks = 6
  a.details['Unarmored Training scaling'] = 'Acrobatics'
  assert.deepEqual(defenses(a), [15, 15, 15, 19])
  add(a, 'conditions', { name: 'Immobilized' })
  assert.equal(stat(a, 'Touch'), 10)
  a.conditions[0].active = false
  a.details['Suspend Unarmored Training'] = 'yes'
  assert.equal(stat(a, 'Touch'), 10)
  delete a.details['Suspend Unarmored Training']
  const armor = wear(a, 'Padded')
  assert.equal(stat(a, 'Touch'), 10)
  armor.slot = ''
  a.overrides.Strength = 2
  assert.equal(load(a).category, 'Medium')
  assert.equal(stat(a, 'Touch'), 10)
  add(a, 'conditions', {
    name: 'Energize Body',
    modifiers: [{ target: 'Capacity', type: 'Enhancement', value: 2 }],
  })
  assert.equal(load(a).category, 'Light')
  assert.equal(stat(a, 'Touch'), 15)
  a.conditions.at(-1).active = false
  assert.equal(stat(a, 'Touch'), 10)
  delete a.overrides.Strength
  assert.equal(stat(a, 'Touch'), 15)
  delete a.details['Martial tradition']
  assert.equal(stat(a, 'Touch'), 10)
})
test('Balanced Defense uses actual grip and can be suspended without projecting to CMD or Touch', () => {
  const a = setup(8, 'Balanced Defense')
  const sword = wear(a, 'Longsword')
  assert.deepEqual(defenses(a), [13, 10, 13, 18])
  sword.stats.Grip = '2'
  assert.equal(stat(a, 'Armor class'), 10)
  sword.stats.Grip = '1'
  const dagger = wear(a, 'Dagger')
  assert.equal(stat(a, 'Armor class'), 10)
  dagger.stored = true
  a.details['Suspend Balanced Defense'] = 'yes'
  assert.equal(stat(a, 'Armor class'), 10)
  delete a.details['Suspend Balanced Defense']
  assert.equal(stat(a, 'Armor class'), 13)
})
test('Force Redirection is optional and keeps the applicable cap, dexterity loss and CMD separate', () => {
  const a = setup(4, 'Force Redirection Technique [Youxia HB]')
  a.scores[0].base = 26
  a.scores[1].base = 12
  assert.deepEqual(defenses(a), [11, 11, 10, 23])
  a.details['Force Redirection Technique'] = 'STR'
  assert.deepEqual(defenses(a), [15, 15, 10, 23])
  const s = a.skills.find((s) => s.name === 'Swim')
  s.ranks = 2
  s.classSkill = true
  a.details['Force Redirection scaling'] = 'Swim'
  assert.equal(component(a, 'Touch', 'DEX'), 4)
  wear(a, 'Full plate')
  assert.equal(component(a, 'Touch', 'DEX'), 1)
})
test('the static API reports capped bonuses and separates situational CMD from the total', () => {
  const api = createSheetAPI()
  api.create({
    classes: [{ name: 'Conscript', level: 9 }],
    items: [{ name: 'Mail', category: 'Armor', slot: 'Armor', stats: { AC: '5', Type: 'Heavy armor' } }],
    features: [...pair, 'Guarded Combatant', 'Immovable Object [Apoc]'].map(talent),
  })
  const h = api.calculate().hero
  assert.equal(h.stats.Touch, 12)
  assert.equal(h.stats.CMD, 21)
  assert.equal(h.defensiveTalents.cap, 3)
  assert.equal(h.defensiveTalents.half, 2)
  assert.ok(h.defensiveTalents.notes.some((n) => n.includes('+3 competence to CMD against disarm')))
  assert.ok(h.modifiers.some((m) => m.source === 'Armored Defense' && m.value === 2))
})
