import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actor, stat, add, earned } from '../src/model.ts'
import { preset } from '../src/presets.ts'
import { castingChoices, sphereLevel } from '../src/progression.ts'
import { traitOptions, traitBudget, racialMap } from '../src/traits.ts'
import { automaticClassSkill } from '../src/rules.ts'
import { bonus } from '../src/effects.ts'
test('catalog traits consume separate lists, typed bonuses, HD cap and character drawback credits', () => {
  const a = actor.parse({
    classes: [
      { name: 'Incanter', level: 4 },
      { name: 'Fighter', level: 1 },
    ],
  })
  const b = traitBudget(a)
  const options = () => traitOptions(a).map((t) => t.name)
  assert.equal(earned(a, b), 2)
  assert.ok(!options().includes('Destructive Talent'))
  add(a, 'spheres', { name: 'Destruction' })
  assert.ok(options().includes('Destructive Talent'))
  add(a, 'features', {
    name: 'Deft Dodger',
    category: 'Trait',
    choices: { Catalog: 'yes' },
    budget: b.id,
  })
  assert.ok(!options().includes('Reactionary'))
  assert.equal(stat(a, 'Reflex'), 2)
  add(a, 'features', {
    name: 'Gift for Magic',
    category: 'Trait',
    choices: { Catalog: 'yes', Sphere: 'Destruction' },
    budget: b.id,
  })
  assert.equal(sphereLevel(a, 'Destruction'), 5)
  assert.equal(sphereLevel(a, 'Light'), 4)
  add(a, 'features', { name: 'Doubt', category: 'Character drawback' })
  assert.equal(castingChoices(a).boon, 0)
  assert.equal(earned(a, b), 3)
  add(a, 'features', { name: 'Additional Traits', category: 'Feat' })
  assert.equal(earned(a, b), 5)
})
test('alternate replacement audit and class skills follow active grants', () => {
  const a = actor.parse({
    ancestry: { ...preset('Human', 'INT'), alternate: ['Heart of the Sea', 'Dual Talent'] },
  })
  assert.deepEqual(racialMap(a).inactive, ['Dual Talent'])
  assert.ok(automaticClassSkill(a, 'Swim'))
  assert.equal(bonus(a, 'Skill: Swim'), 2)
  a.ancestry.alternate.shift()
  assert.equal(bonus(a, 'Skill: Swim'), 0)
  assert.deepEqual(racialMap(a).active, ['Dual Talent'])
})
