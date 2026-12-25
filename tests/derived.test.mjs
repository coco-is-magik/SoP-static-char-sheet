import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reactive } from 'vue'
import { actor, add, withRules, newSheet, skillTotal, hitPoints, restrictions } from '../src/model.ts'
import { tradeTradition, tradeKey } from '../src/trade.ts'
import { sphereTraining } from '../src/training.ts'
import { requirements } from '../src/talents.ts'
import { contributions } from '../src/effects.ts'
import { casting } from '../src/progression.ts'

test('reactive panels share derived values and recompute only affected rules after edits', () => {
  const sheet = reactive(newSheet())
  const a = withRules(sheet.hero, sheet)
  add(a, 'classes', { name: 'Rogue', level: 8 })
  a.details['Trade tradition'] = 'Charming Actor'
  a.details[tradeKey('Charming Actor', 'Automatic skill')] = 'Performance (lyric)'
  const skillKey = tradeKey('Charming Actor', 'Performance associated skill')
  const choice = tradeKey('Charming Actor', 'Virtuoso skill')
  a.details[skillKey] = 'Perform (sing)'
  add(a, 'skills', { name: 'Perform (sing)', ability: 'CHA' })
  const sing = a.skills.at(-1)
  a.scores[2].base = 18
  const funcs = [
    tradeTradition,
    sphereTraining,
    requirements,
    contributions,
    hitPoints,
    restrictions,
    casting,
  ]
  const initial = funcs.map((f) => f(a))
  a.name = 'An unrelated edit'
  for (const [i, f] of funcs.entries()) assert.equal(f(a), initial[i])
  assert.equal(skillTotal(a, sing), 8)
  a.details[choice] = 'Perform (sing)'
  assert.equal(skillTotal(a, sing), 12)
  a.details[skillKey] = 'Perform (comedy)'
  assert.equal(skillTotal(a, sing), 0)
  assert.notEqual(sphereTraining(a), initial[1])
  assert.notEqual(requirements(a), initial[2])
  a.details[skillKey] = 'Perform (sing)'
  a.classes[0].level = 2
  assert.equal(skillTotal(a, sing), 9)
  a.scores[1].base = 20
  assert.equal(skillTotal(a, sing), 10)
  add(a, 'features', { name: 'Basic Magic Training', category: 'Feat' })
  assert.equal(casting(a).enabled, true)
  a.features.at(-1).archived = true
  assert.equal(casting(a).enabled, false)
  add(a, 'items', { name: 'Rocks', weight: 500 })
  assert.equal(restrictions(a).over, true)
  a.items[0].weight = 0
  assert.equal(restrictions(a).over, false)
})

test('plain mutable sheets never reuse stale calculations or share state across characters', () => {
  const a = actor.parse({ classes: [{ name: 'Rogue', level: 1 }] })
  const b = actor.parse(a)
  const old = hitPoints(a).max
  a.classes[0].level = 5
  assert.ok(hitPoints(a).max > old)
  assert.equal(hitPoints(b).max, old)
})
