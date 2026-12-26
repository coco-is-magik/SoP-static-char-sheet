import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actor, stat, add, earned, restrictions } from '../src/model.ts'
import equipment from '../src/equipment.json' with { type: 'json' }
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

import { sheet, importSheet, skillAbility, knownLanguages, skillTotal } from '../src/model.ts'
import { traitFields } from '../src/traitChoices.ts'
import { senses } from '../src/traits.ts'
import { castingAbility } from '../src/progression.ts'
import { createSheetAPI } from '../src/api/sheet.ts'
import { reactive } from 'vue'

const worn = (name) => {
  const item = equipment.find((i) => i.name === name)
  return { ...item, slot: item.category }
}
const armorExpert = {
  category: 'Trait',
  name: 'Armor Expert',
  choices: { Catalog: 'yes', List: 'Combat' },
}
test('Armor Expert and masterwork independently reduce worn armor, including on existing sheets', () => {
  const a = reactive(actor.parse({ items: [worn('Chain shirt')] }))
  const acrobatics = a.skills.find((s) => s.name === 'Acrobatics')
  const climb = a.skills.find((s) => s.name === 'Climb')
  const check = (penalty) => {
    assert.equal(restrictions(a).penalty, penalty)
    assert.equal(skillTotal(a, acrobatics), 0 - penalty)
    assert.equal(skillTotal(a, climb), 0 - penalty)
    assert.equal(
      skillTotal(
        a,
        a.skills.find((s) => s.name === 'Perception'),
      ),
      0,
    )
    assert.equal(restrictions(a).dex, 4)
  }
  check(2)
  add(a, 'features', armorExpert)
  check(1)
  a.items[0].stats.Masterwork = 'yes'
  check(0)
  const saved = actor.parse(JSON.parse(JSON.stringify(a)))
  assert.equal(restrictions(saved).penalty, 0)
  assert.equal(saved.items[0].stats['Check penalty'], '-2')
  a.features[0].archived = true
  check(1)
  a.features[0].archived = false
  check(0)
  a.features = [{ ...a.features[0], category: 'Combat talent' }]
  check(1)
})

test('Armor Expert stops at zero per suit and cannot reduce shield or load penalties', () => {
  const a = reactive(
    actor.parse({
      items: [worn('Studded leather'), worn('Shield, heavy wooden')],
      features: [armorExpert],
    }),
  )
  a.scores[0].base = 18
  assert.equal(restrictions(a).penalty, 2)
  a.items[0].stats.Masterwork = 'yes'
  assert.equal(restrictions(a).penalty, 2)
  a.items[0].slot = ''
  assert.equal(restrictions(a).penalty, 2)
  a.items[1].stats.Masterwork = 'yes'
  assert.equal(restrictions(a).penalty, 1)
  a.items = []
  add(a, 'items', worn('Chainmail'))
  add(a, 'classes', { name: 'Fighter', level: 3 })
  a.items[0].stats.Masterwork = 'yes'
  assert.equal(restrictions(a).penalty, 2)
  assert.equal(restrictions(a).dex, 3)
  a.items[0].stats.Material = 'Mithral'
  assert.equal(restrictions(a).penalty, 0)
  a.items[0].stats.Material = ''
  a.scores[0].base = 10
  assert.equal(restrictions(a).penalty, 3)
  add(a, 'items', { name: 'Supplies', weight: 32 })
  assert.equal(restrictions(a).penalty, 6)
})

test('local records and imported heroes recover legacy allowances without changing cards or explicit limits', () => {
  for (const load of [(s) => sheet.parse(s), importSheet]) {
    const doc = {
      version: 1,
      hero: { name: 'Legacy', budgets: [] },
      companions: [{ name: 'Card', budgets: [] }],
    }
    assert.equal(traitBudget(load(doc).hero).earned, 2)
    assert.deepEqual(load(doc).companions[0].budgets, [])
    const id = crypto.randomUUID()
    doc.hero.budgets = [{ id, name: 'Traits', earned: 0 }]
    const original = load(doc)
    assert.equal(traitBudget(original.hero).earned, 2)
    assert.equal(traitBudget(original.hero).id, id)
    doc.hero.budgets[0].earned = 4
    assert.equal(traitBudget(load(doc).hero).earned, 4)
    doc.hero.budgets[0] = { id, name: 'Traits', earned: 0, customAllowance: true }
    assert.equal(traitBudget(load(doc).hero).earned, 0)
  }
  const a = importSheet({
    version: 1,
    hero: { name: 'Test', budgets: [], features: [{ category: 'Trait', budget: 'Traits', name: 'A' }] },
  }).hero
  assert.equal(a.features[0].budget, traitBudget(a).id)
})
test('skill shortlists distinguish bonuses on both checks from a single selected class skill', () => {
  const a = reactive(actor.parse({}))
  add(a, 'features', {
    name: 'Child of the Temple',
    category: 'Trait',
    choices: { Catalog: 'yes', Skill: 'Knowledge (religion)' },
  })
  const f = a.features[0]
  for (const n of ['Nobility', 'Religion']) {
    const name = 'Knowledge (' + n + ')'
    assert.equal(bonus(a, 'Skill: ' + name), 1)
    assert.equal(automaticClassSkill(a, name), n === 'Religion')
  }
  f.choices.Skill = 'Knowledge (nobility)'
  assert.equal(automaticClassSkill(a, 'Knowledge (Religion)'), false)
  assert.equal(automaticClassSkill(a, 'Knowledge (Nobility)'), true)
  f.name = 'World Traveler'
  f.choices.Skill = 'Bluff'
  assert.equal(automaticClassSkill(a, 'Bluff'), false)
  assert.equal(bonus(a, 'Skill: Bluff'), 0)
  f.choices.Skill = 'Knowledge (local)'
  assert.equal(automaticClassSkill(a, 'Knowledge (Local)'), true)
  assert.equal(bonus(a, 'Skill: Knowledge (Local)'), 1)
  assert.equal(bonus(a, 'Skill: Knowledge (Religion)'), 0)
  f.archived = true
  assert.equal(bonus(a, 'Skill: Knowledge (Local)'), 0)
})
test('selecting skills, languages, abilities and benefits updates only their own calculations', () => {
  const a = reactive(actor.parse({}))
  a.scores[4].base = 18
  a.scores[5].base = 16
  add(a, 'features', {
    category: 'Trait',
    name: 'Transcendent Intuition',
    choices: { Catalog: 'yes', Skill: 'Knowledge (nature)' },
  })
  const f = a.features[0]
  const nature = a.skills.find((s) => s.name === 'Knowledge (Nature)')
  assert.equal(skillAbility(a, nature).ability, 'WIS')
  assert.equal(skillTotal(a, nature), 4)
  f.name = 'Wisdom in the Flesh (Irori)'
  f.choices.Skill = 'Climb'
  assert.equal(skillTotal(a, nature), 0)
  assert.equal(
    skillTotal(
      a,
      a.skills.find((s) => s.name === 'Climb'),
    ),
    4,
  )
  f.name = 'Unintentional Linguist'
  f.choices.Language = 'Aquan'
  assert.ok(knownLanguages(a).includes('Aquan'))
  f.name = 'Blood of Dragons'
  assert.ok(!knownLanguages(a).includes('Aquan'))
  f.choices.Benefit = 'Low-light vision'
  assert.equal(senses(a), 'Low-light vision')
  f.choices.Benefit = '+1 Perception'
  assert.equal(senses(a), '')
  assert.equal(bonus(a, 'Skill: Perception'), 1)
  f.name = 'Unorthodox Casting'
  a.details['Casting ability'] = 'INT'
  f.choices['Casting ability'] = 'WIS'
  assert.equal(castingAbility(a), '')
  add(a, 'classes', { name: 'Incanter', level: 1 })
  assert.equal(castingAbility(a), 'WIS')
  f.archived = true
  assert.equal(castingAbility(a), 'INT')
})
test('automation exposes nested selections, including adopted race and distinct herbs', () => {
  const api = createSheetAPI()
  api.create({
    name: 'Elf',
    race: 'Elf',
    features: [
      {
        category: 'Trait',
        name: 'Adopted',
        choices: { Catalog: 'yes', Race: 'Human', 'Race trait': 'World Traveler', Skill: 'Diplomacy' },
      },
    ],
  })
  const { traitChoices, skills } = api.calculate().hero
  const fields = traitChoices[0].fields
  assert.deepEqual(
    fields.map((f) => f.key),
    ['Race', 'Race trait', 'Skill'],
  )
  assert.equal(fields[0].options.includes('Elf'), false)
  assert.equal(fields[2].selected, 'Diplomacy')
  assert.equal(skills.find((s) => s.name === 'Diplomacy').total, 1)
  const herbs = traitFields(api.get().hero, 'Herbal Knowledge (Region) [DRS]', { 'Herb 1': 'Dry' })
  assert.ok(herbs[0].options.includes('Dry'))
  assert.ok(!herbs[1].options.includes('Dry'))
})
