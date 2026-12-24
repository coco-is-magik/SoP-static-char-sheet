import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actor, add } from '../src/model.ts'
import { hedge, paths } from '../src/hedge.ts'
import { scaledPowers } from '../src/classPowers.ts'
import { limits } from '../src/roster.ts'
import { pools } from '../src/play.ts'
import { createSheetAPI } from '../src/api/sheet.ts'
const witch = (p, q, choices = {}) =>
  actor.parse({
    classes: [{ name: 'Hedgewitch', level: 10, choices: { 'Path 1': p, 'Path 2': q, ...choices } }],
  })
const power = (a, name) => scaledPowers(a).find((p) => p.name === name)
test('21 paths, regular and grand slots, martial retention and restored dependent selections', () => {
  assert.equal(Object.keys(paths).length, 21)
  for (const name in paths) {
    const a = witch(name, name)
    assert.equal(hedge(a).full.length, 1)
    assert.equal(hedge(a).skills.length, 3)
    a.classes[0].level = 20
    assert.ok(power(a, name + ' mastery'), name)
  }
  const a = witch('Black Magic', 'Combat', {
    'Oracle Curse': 'Haunted',
    'Secret 2': 'Hexcrafter',
    'Secret 2 choice': 'Witch · Slumber',
    'Secret 2 verified': 'Witch · Slumber',
    'Secret 10': 'Armor Training',
  })
  const c = a.classes[0]
  assert.equal(hedge(a).sp, 3)
  assert.equal(hedge(a).slots.length, 5)
  assert.ok(power(a, 'Hexcrafter'))
  assert.ok(power(a, 'Armor Training'))
  c.level = 9
  assert.equal(hedge(a).sp, 2)
  assert.equal(power(a, 'Armor Training'), undefined)
  c.level = 10
  assert.ok(power(a, 'Armor Training'))
  c.choices.Archetype = 'Martial Hedgewitch'
  assert.equal(power(a, 'Armor Training'), undefined)
  c.choices.Retain = 'Path 2'
  assert.ok(power(a, 'Armor Training'))
  assert.equal(power(a, 'Hexcrafter'), undefined)
})
test('Covenant spends one shared pool and grants only scoped powers', () => {
  const a = witch('Covenant', 'Charlatanism', {
    Energy: 'Negative',
    'Secret 2': 'Divine Portfolio',
    'Secret 2 choice': 'Air',
    'Secret 2 verified': 'Air',
    'Secret 4': 'Extra Healing',
    'Secret 6': 'Trickery',
    'Secret 6 choice': 'Acrobatic Assist',
    'Secret 6 verified': 'Acrobatic Assist',
    'Secret 10': 'Greater Divinity',
    'Secret 10 choice': 'Air',
  })
  assert.equal(power(a, 'Channel Energy').pool, power(a, 'Touch of Corruption').pool)
  assert.equal(power(a, 'Channel Energy').cost, 2)
  assert.equal(power(a, 'Channel Energy').uses, 12)
  assert.equal(power(a, 'Lay on Hands'), undefined)
  assert.match(power(a, 'Divine Portfolio').scope, /First power only/)
  assert.ok(power(a, 'Greater Divinity'))
  add(a, 'classes', { name: 'Cleric', level: 3, choices: { Domain: 'Air' } })
  add(a, 'classes', { name: 'Rogue', level: 2 })
  assert.equal(power(a, 'Divine Portfolio').level, 13)
  assert.equal(power(a, 'Trickery').level, 12)
  a.details.Alignment = 'LG'
  assert.equal(power(a, 'Touch of Corruption'), undefined)
  assert.ok(power(a, 'Lay on Hands'))
})
test('amateur grants benefits and secret access, with independent advancement and stacked familiar levels', () => {
  const a = witch('Combat', 'Academia', {
    'Academia secret': 'Familiar',
    'Secret 2': 'Amateur Hedgewitch',
    'Secret 2 choice': 'Green Magic',
    'Secret 4': 'Animal Companion',
    'Secret 6': 'Magus Arcana',
    'Secret 6 choice': 'Arcane Accuracy',
    'Secret 6 verified': 'Arcane Accuracy',
  })
  add(a, 'classes', { name: 'Wizard', level: 3, choices: { Bond: 'Familiar' } })
  add(a, 'classes', { name: 'Magus', level: 4 })
  assert.equal(limits(a).animals[0].level, 4)
  assert.equal(limits(a).familiar, 13)
  assert.equal(hedge(a).skills.includes('Ride'), false)
  assert.equal(power(a, 'Magus Arcana').level, 10)
  assert.deepEqual(
    pools(a)
      .filter((p) => p.name === 'Arcane Pool')
      .map((x) => x.max),
    [10],
  )
  a.classes[0].choices['Path 1'] = 'Green Magic'
  assert.equal(limits(a).animals[0].level, 14)
  assert.equal(power(a, 'Magus Arcana'), undefined)
})
test('Dreamwalking Initiate outside the class allows only additional Acolyte Dreaming', () => {
  const api = createSheetAPI()
  api.create({
    classes: [{ name: 'Fighter', level: 5 }],
    features: ['Dreamspace', 'Dreamwalking Initiate', 'Extra Secret'].map((name) => ({
      name,
      category: 'Feat',
    })),
  })
  const [s] = api.calculate().hero.hedgewitch.slots
  assert.deepEqual(s.options, ['Acolyte Dreaming'])
  api.update({ details: { [s.key]: 'Acolyte Dreaming' } })
  assert.equal(api.calculate().hero.powers.find((p) => p.name === 'Acolyte Dreaming').level, 5)
})
