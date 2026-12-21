import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  newSheet,
  add,
  remove,
  stat,
  mod,
  total,
  skillTotal,
  wealth,
  heavy,
  load,
  importSheet,
  spent,
  wikiLink,
} from '../src/model.ts'
test('fresh characters have independent IDs, sheets and default skill rows', () => {
  const one = newSheet(),
    two = newSheet()
  assert.notEqual(one.hero.id, two.hero.id)
  assert.equal(one.hero.skills.length, 35)
  assert.notEqual(one.hero.skills[0].id, two.hero.skills[0].id)
  one.hero.scores[0].base = 7
  assert.equal(mod(one.hero.scores[0]), -2)
  assert.equal(total(two.hero.scores[0]), 10)
})
test('modifiers, shared defenses, class skills and manual overrides', () => {
  const a = newSheet().hero
  a.scores[1].base = 16
  a.nums['AC Armor'] = 5
  a.nums['AC Deflection'] = 1
  assert.deepEqual(
    ['Armor class', 'Touch', 'Flat-footed', 'Initiative', 'Reflex', 'CMD'].map((k) => stat(a, k)),
    [19, 14, 16, 3, 3, 14],
  )
  a.overrides.Initiative = 0
  assert.equal(stat(a, 'Initiative'), 0)
  a.scores[1].mod = 5
  const s = a.skills[0]
  s.classSkill = true
  assert.equal(skillTotal(a, s), 5)
  s.ranks = 3
  s.armor = 2
  assert.equal(skillTotal(a, s), 9)
  s.override = 0
  assert.equal(skillTotal(a, s), 0)
})
test('inventory, currency, storage and reduced load', () => {
  const a = newSheet().hero
  Object.assign(a.nums, { Platinum: 12, Gold: 342, Silver: 48, Copper: 120, Debts: 60, Valuables: 10 })
  const id = add(a, 'containers', { factor: 0.5 })
  add(a, 'items', { qty: 2, value: 25, weight: 100, container: id, slot: 'Belt' })
  assert.equal(wealth(a).net, 468)
  assert.equal(load(a).carried, 100)
  assert.equal(load(a).category, 'Heavy')
  a.containers[0].stored = true
  a.coins = true
  assert.equal(load(a).carried, 10.44)
  assert.equal(wealth(a).goods, 50)
  remove(a, 'containers', id)
  assert.equal(load(a).category, 'Overloaded')
  assert.equal(a.items[0].container, '')
})
test('carry capacity table, size, additive bonuses and override', () => {
  const a = newSheet().hero
  assert.deepEqual([1, 10, 18, 29, 30, 40].map(heavy), [10, 100, 300, 1400, 1600, 6400])
  a.overrides.Strength = 18
  a.nums['Capacity factor'] = 1.5
  assert.deepEqual(load(a).thresholds, [150, 300, 450])
  a.nums['Extra lb'] = 30
  a.overrides.Light = 190
  assert.deepEqual(load(a).thresholds, [190, 330, 480])
})
test('budgets, archives, reference cleanup and copy on import', () => {
  const s = newSheet(),
    a = s.hero
  const budget = a.budgets[0].id
  const sphere = add(a, 'spheres', { name: 'Light' })
  add(a, 'features', { name: 'Light talent', budget, sphere, cost: 2 })
  const restored = importSheet(JSON.parse(JSON.stringify(s)))
  assert.notEqual(restored.hero.id, a.id)
  assert.equal(spent(restored.hero, budget), 2)
  a.features[0].archived = true
  assert.equal(spent(a, budget), 0)
  remove(a, 'spheres', sphere)
  assert.equal(a.features[0].sphere, '')
  assert.throws(() => importSheet({ ...s, version: 2 }))
  assert.throws(() => importSheet({ ...s, hero: {} }))
  assert.equal(wikiLink('javascript:alert(1)'), '')
  assert.equal(wikiLink('https://example.com/#test'), 'https://example.com/#test')
})
test('caster and dodge components are shared without overriding user totals', () => {
  const a = newSheet().hero
  a.nums['AC Dodge'] = 2
  assert.deepEqual(
    ['Armor class', 'Touch', 'Flat-footed', 'CMD'].map((k) => stat(a, k)),
    [12, 12, 10, 12],
  )
  a.nums['CAM'] = 4
  a.nums['MSB Base'] = 7
  a.nums['Spell save DC Half CL'] = 3
  assert.deepEqual(
    ['Spell points', 'Concentration', 'MSD', 'Spell save DC'].map((k) => stat(a, k)),
    [4, 11, 18, 17],
  )
  a.overrides.MSB = 12
  assert.equal(stat(a, 'MSD'), 23)
})
