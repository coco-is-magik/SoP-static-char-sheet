import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actor, stat, saves, add, component } from '../src/model.ts'
import { castingChoices } from '../src/progression.ts'
import { scaledPowers } from '../src/classPowers.ts'
test('class bases include custom classes and Divine Grace only once', () => {
  const a = actor.parse({ classes: [{ name: 'Paladin', level: 2 }] })
  a.scores[5].base = 16
  const totals = () => saves.map((k) => stat(a, k))
  assert.deepEqual(totals(), [6, 3, 6])
  a.classes[0].level = 1
  assert.deepEqual(totals(), [2, 0, 2])
  a.classes[0].level = 2
  add(a, 'classes', { name: 'Custom', choices: { Reflex: '2' } })
  assert.deepEqual(totals(), [6, 5, 6])
  a.overrides.Reflex = 8
  assert.equal(stat(a, 'Reflex'), 8)
  a.scores[5].base = 8
  assert.equal(stat(a, 'Will'), 3)
  for (const name of ['Conduit', 'Advisor'])
    assert.equal(component(actor.parse({ classes: [{ name, level: 9 }] }), 'Reflex', 'Base'), 2)
})
test('Incanter channel dice qualify at level five, independent of the name', () => {
  const a = actor.parse({
    classes: [
      {
        name: 'Incanter',
        level: 5,
        specializations: ['Channel Energy'],
        choices: { 'Channel Energy': 'Positive' },
      },
    ],
    features: ['Terrain Casting', 'Verbal Casting'].map((name) => ({
      name,
      category: 'Drawback',
      source: 'General drawback',
    })),
  })
  const can = () =>
    castingChoices(a)
      .featOptions()
      .some((p) => p.name === 'Defiler’s Channel')
  assert.ok(can())
  assert.equal(scaledPowers(a)[0].dice, 3)
  a.classes[0].level = 4
  assert.ok(!can())
  a.classes[0].level = 5
  a.features[0].archived = true
  assert.ok(!can())
})
