import test from 'node:test'
import assert from 'node:assert/strict'
import { newSheet, add, load, stat, abilityScore, importSheet, skillTotal } from '../src/model.ts'
import { contributions } from '../src/effects.ts'
import { racialScore, customRace } from '../src/model.ts'
test('custom racial values never stack with presets and survive round trips', () => {
  const a = newSheet().hero
  assert.equal(customRace(a), false)
  a.scores[1].racial = 4
  assert.equal(customRace(a), true)
  a.ancestry = preset('Elf', 'STR')
  assert.equal(customRace(a), false)
  assert.equal(racialScore(a, 1), 2)
  assert.equal(racialScore(a, 2), -2)
  assert.equal(abilityScore(a, 1), 12)
  const b = importSheet({ version: 1, hero: a }).hero
  delete b.ancestry
  assert.equal(abilityScore(b, 1), 14)
  assert.equal(racialScore(b, 1), 4)
})
import { preset, races } from '../src/presets.ts'
test('all race defaults are isolated, with constrained flexible bonuses', () => {
  assert.equal(new Set(races).size, 86)
  for (const name of races) {
    const a = preset(name, 'STR')
    assert.equal(a.name, name)
    assert.ok(a.speed >= 0)
    a.tongues.push('Test')
    assert.ok(!preset(name, 'STR').tongues.includes('Test'))
  }
  assert.throws(() => preset('Primitive Human', 'CHA'))
  assert.equal(preset('Created', 'WIS').modifiers[0].target, 'WIS')
  assert.equal(preset('Goblin', 'STR').size, 'Small')
  assert.notDeepEqual(preset('Cecaelia', 'STR'), preset('Cecaelia (Spheres)', 'STR'))
})
import { createSheetAPI } from '../src/api/sheet.ts'

test('legacy race is inert; presets replace without editing base stats', () => {
  const a = importSheet({ version: 1, hero: { name: 'A', race: 'Elf' } }).hero
  assert.equal(abilityScore(a, 1), 10)
  a.ancestry = preset('Elf', 'STR')
  assert.equal(abilityScore(a, 1), 12)
  assert.equal(
    skillTotal(
      a,
      a.skills.find((s) => s.name === 'Perception'),
    ),
    2,
  )
  a.ancestry = preset('Human', 'STR')
  assert.equal(abilityScore(a, 1), 10)
  assert.equal(abilityScore(a, 0), 12)
  assert.equal(a.scores[0].base, 10)
})
test('carrying STR follows real changes, scales rows and respects manual overrides', () => {
  const a = newSheet().hero
  a.scores[1].base = 8
  assert.equal(stat(a, 'Flat-footed'), 9)
  a.scores[0].base = 29
  a.nums['Carrying STR'] = 1
  assert.deepEqual(load(a).thresholds, [532, 1064, 1600])
  a.body = 'Quadruped'
  a.details.Size = 'Large'
  a.scores[0].base = 14
  assert.equal(load(a).overhead, 600)
  a.overrides.Strength = 10
  assert.equal(load(a).overhead, 300)
})
test('concentration, restoration and expiration are deterministic', () => {
  const api = createSheetAPI()
  api.create({ name: 'A', abilities: { STR: 14 }, items: [{ weight: 150 }] })
  assert.equal(api.calculate().hero.load.category, 'Heavy')
  const e = api.energize(5).hero.conditions[0]
  api.advance(30)
  assert.equal(api.calculate().hero.load.category, 'Light')
  assert.throws(() => api.maintain(e.id))
  api.update({ sp: 1 })
  api.maintain(e.id)
  assert.equal(api.get().hero.sp, 0)
  const saved = api.export()
  const expected = api.advance(49)
  assert.equal(expected.hero.conditions[0].rounds, 1)
  api.load(saved)
  assert.deepEqual(api.advance(49), expected)
  api.advance(1)
  assert.equal(api.calculate().hero.load.category, 'Heavy')
  assert.throws(() => api.advance(-1))
  assert.throws(() => api.energize(0))
  assert.throws(() => api.update({ conditions: [{ modifiers: [{ target: 'Capacity', value: 0 }] }] }))
  assert.equal(api.get().hero.conditions[0].active, false)
})
test('equipment and abilities suppress lower bonuses and respect storage and archive', () => {
  const a = newSheet().hero
  const effect = (value) => [{ target: 'STR', type: 'Enhancement', value }]
  a.scores[0].enhance = 2
  add(a, 'items', { slot: 'Belt', modifiers: effect(6) })
  add(a, 'features', { modifiers: effect(4) })
  assert.equal(abilityScore(a, 0), 16)
  assert.equal(contributions(a)[1].suppressed, true)
  a.items[0].stored = true
  assert.equal(abilityScore(a, 0), 14)
  a.features[0].archived = true
  assert.equal(abilityScore(a, 0), 12)
  a.scores[0].total = 8
  assert.equal(abilityScore(a, 0), 8)
})
