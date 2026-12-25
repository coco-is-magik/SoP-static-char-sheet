import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reactive } from 'vue'
import { adventurePath, crimsonThrone, backgroundEffect } from '../src/adventurePath.ts'
import { createSheetAPI } from '../src/api/sheet.ts'
import {
  add,
  newSheet,
  withRules,
  spent,
  stat,
  restrictions,
  load,
  wealth,
  skillTotal,
} from '../src/model.ts'
import { bonus } from '../src/effects.ts'
import { automaticClassSkill } from '../src/rules.ts'
import { attacks, pools } from '../src/play.ts'
import { hands } from '../src/hands.ts'
import { traitOptions } from '../src/traits.ts'
import { pending } from '../src/advancement.ts'
import { limits, newCard } from '../src/roster.ts'
import { companionStats } from '../src/companions.ts'
const rules = { adventurePath: crimsonThrone }
const pathChoices = { AdventurePath: crimsonThrone }
function character() {
  const sheet = reactive(newSheet())
  sheet.optionalRules = { ...rules }
  return { sheet, a: withRules(sheet.hero, sheet) }
}
function trait(name, Benefit, Skill = '') {
  return {
    name,
    category: 'Trait',
    choices: { ...pathChoices, Catalog: 'yes', List: 'Campaign', Benefit, Skill },
  }
}
test('AP selection is optional, validated, available to scripts and reversible across JSON saves', () => {
  const api = createSheetAPI()
  api.create({ name: 'Korvosan' })
  const initial = api.calculate().hero
  assert.equal(initial.adventurePath, null)
  assert.ok(!initial.traitOptions.some((t) => t.name === 'Framed'))
  assert.throws(() => api.setRules({ adventurePath: 'unknown' }))
  api.setRules(rules)
  const guide = api.calculate().hero
  assert.equal(guide.adventurePath.feats.length, 5)
  assert.equal(guide.adventurePath.equipment.length, 15)
  assert.deepEqual(
    guide.traitOptions.filter((t) => t.book).map((t) => t.name),
    Object.keys(guide.adventurePath.backgrounds),
  )
  guide.adventurePath.equipment.pop()
  assert.equal(api.calculate().hero.adventurePath.equipment.length, 15)
  api.update({ features: [{ ...trait('Framed', 'Dropout'), budget: 'Traits' }] })
  api.load(JSON.stringify(api.get()))
  const value = () => api.calculate().hero.skills.find((s) => s.name === 'Spellcraft').total
  assert.equal(value(), 2)
  assert.ok(!api.calculate().hero.traitOptions.some((t) => t.list === 'Campaign'))
  api.setRules({})
  assert.equal(value(), 0)
  assert.equal(api.get().hero.features[0].choices.Benefit, 'Dropout')
  api.setRules(rules)
  assert.equal(value(), 2)
})
test('every background applies only its selected benefit, respects budgets and handles missing or invalid choices', () => {
  const { sheet, a } = character()
  const budget = a.budgets.find((b) => b.name === 'Traits')
  add(a, 'skills', { name: 'Perform (sing)', ability: 'CHA' })
  add(a, 'features', { ...trait('Drug Addict', 'Addicted Friend'), budget: budget.id })
  assert.equal(spent(a, budget.id), 1)
  assert.ok(pending(a, []).some((x) => x.label.includes('choose a benefit')))
  const f = a.features[0]
  f.choices.Skill = 'Will'
  assert.equal(backgroundEffect(a, f.name, f.choices), undefined)
  for (const [name, benefit, target, amount, skill] of [
    ['Drug Addict', 'Addicted Friend', 'Skill: Knowledge (Local)', 2, 'Knowledge (local)'],
    ['Drug Addict', 'Addicted Friend', 'Skill: Gather Information', 2, 'Gather Information'],
    ['Drug Addict', 'Personal Addiction', 'Fortitude', 1],
    ['Framed', 'Family Honor', 'Skill: Bluff', 2],
    ['Framed', 'Dropout', 'Skill: Spellcraft', 2],
    ...['Perform', 'Profession', 'Craft', 'Perform (sing)'].map((s) => [
      'Love Lost',
      'Orphaned',
      'Skill: ' + s,
      2,
      s,
    ]),
    ['Love Lost', 'Widowed', 'Skill: Intimidate', 2],
    ['Missing Child', 'Missing Son or Daughter', 'Will', 1],
    ['Unhappy Childhood', 'Tortured', 'Reflex', 1],
    ['Unhappy Childhood', 'Religious', 'Concentration', 2],
  ]) {
    Object.assign(f, trait(name, benefit, skill))
    assert.equal(bonus(a, target), amount, benefit)
    assert.equal(bonus(a, 'Skill: Diplomacy'), 0)
    if (skill === 'Perform (sing)')
      assert.equal(
        skillTotal(
          a,
          a.skills.find((s) => s.name === 'Perform'),
        ),
        0,
      )
    f.archived = true
    assert.equal(bonus(a, target), 0)
    f.archived = false
  }
  Object.assign(f, trait('Missing Child', 'Missing Sibling'))
  assert.equal(bonus(a, 'Concentration'), 0)
  for (const name of ['Gather Information', 'Sense Motive'])
    assert.equal(automaticClassSkill(a, name), true)
  assert.equal(automaticClassSkill(a, 'Diplomacy'), false)
  sheet.optionalRules = {}
  assert.equal(spent(a, budget.id), 0)
  assert.equal(automaticClassSkill(a, 'Sense Motive'), false)
  sheet.optionalRules = { ...rules }
  assert.equal(spent(a, budget.id), 1)
  assert.equal(
    traitOptions(a).some((t) => t.list === 'Campaign'),
    false,
  )
})
test('campaign feats reuse the ranger companion source, avoid global conditional bonuses and pause cleanly', () => {
  const { sheet, a } = character()
  add(a, 'classes', { name: 'Ranger', level: 4, choices: { Bond: 'Animal Companion' } })
  const budget = a.budgets.find((b) => b.name === 'Feats')
  for (const f of adventurePath(a).feats)
    add(a, 'features', { category: 'Feat', name: f.name, choices: pathChoices, budget: budget.id })
  assert.equal(spent(a, budget.id), 5)
  assert.equal(bonus(a, 'Skill: Climb'), 2)
  assert.equal(bonus(a, 'Skill: Jump'), 2)
  for (const key of ['Skill: Acrobatics', 'Skill: Ride', 'Will']) assert.equal(bonus(a, key), 0)
  assert.equal(pools(a).find((p) => p.name === 'Harrowed').max, 1)
  assert.equal(limits(a).animals.length, 1)
  a.classes[0].choices.Bond = ''
  const c = newCard('Beastmastery')
  c.details.Form = 'Hippogriff'
  c.details.Speed = 'Fly 100'
  c.nums.HD = 3
  assert.equal(companionStats(a, c).scale, 1)
  assert.equal(companionStats(a, c).hd, 3)
  assert.equal(companionStats(a, c).speed, 'Fly 100')
  delete sheet.optionalRules.adventurePath
  assert.equal(limits(a).animals.length, 0)
  assert.equal(spent(a, budget.id), 0)
  assert.equal(bonus(a, 'Skill: Climb'), 0)
  assert.ok(!pools(a).some((p) => p.name === 'Harrowed'))
})
test('Korvosa equipment matches the guide tables and the klar is one shield and attack', () => {
  const { sheet, a } = character()
  const goods = adventurePath(a).equipment
  assert.deepEqual(
    goods.map((g) => [g.name, g.value, g.weight]),
    [
      ['Barbarian chew', 15, 1],
      ['Doctor’s mask', 50, 2],
      ['Harrow deck', 100, 0],
      ['Perfume, common', 1, 0],
      ['Perfume, exotic', 10, 0],
      ['Scarf, pocketed', 8, 0.5],
      ['Scarf, reinforced', 10, 1],
      ['Varisian idol', 50, 0],
      ['Starknife', 24, 3],
      ['Klar', 12, 6],
      ['Earth breaker', 40, 14],
      ['Sawtooth sabre', 35, 2],
      ['Scarf, bladed', 12, 2],
      ['Shoanti bola', 15, 2],
      ['Hide shirt', 90, 25],
    ],
  )
  for (const g of goods)
    if (g.category === 'Shield' || g.category === 'Armor') add(a, 'items', { ...g, slot: g.category })
  assert.equal(stat(a, 'Armor class'), 15)
  assert.equal(load(a).carried, 31)
  assert.equal(wealth(a).goods, 102)
  assert.equal(restrictions(a).dex, 4)
  assert.equal(restrictions(a).penalty, 4)
  assert.equal(hands(a).free, 1)
  assert.equal(attacks(a).length, 1)
  assert.match(attacks(a)[0].detail, /1d6/)
  a.items[0].stats['Shield suspended'] = 'yes'
  assert.equal(stat(a, 'Armor class'), 14)
  a.items[0].stats['Shield suspended'] = ''
  sheet.optionalRules = {}
  assert.equal(stat(a, 'Armor class'), 15)
  assert.equal(adventurePath(a), undefined)
})
test('an extra campaign pick leaves regular spending intact and survives rule and AP changes', () => {
  const api = createSheetAPI()
  const normal = ['Criminal', 'Deft Dodger'].map((name) => ({
    category: 'Trait',
    name,
    budget: 'Traits',
    choices: { Catalog: 'yes' },
  }))
  api.create({ name: 'Korvosan', features: normal })
  const result = () => api.calculate().hero
  const balance = () => result().budgets.find((b) => b.name === 'Traits')
  const picks = () => result().traitOptions.filter((t) => t.list !== 'Drawback')
  api.setRules(rules)
  assert.equal(result().campaignTraitSlot, null)
  assert.deepEqual(picks(), [])
  assert.throws(() => api.setRules({ extraCampaignTrait: 1 }))
  api.setRules({ ...rules, extraCampaignTrait: true })
  assert.deepEqual(result().campaignTraitSlot, { id: '', name: '' })
  assert.ok(picks().some((t) => t.name === 'Framed'))
  assert.ok(picks().every((t) => t.list === 'Campaign'))
  api.update({ features: [...normal, { ...trait('Framed', 'Dropout'), budget: 'Traits' }] })
  const saved = api.get()
  const id = saved.hero.features[2].id
  api.load(JSON.stringify(saved))
  assert.deepEqual(result().campaignTraitSlot, { id, name: 'Framed' })
  assert.deepEqual(picks(), [])
  assert.deepEqual(balance(), { name: 'Traits', earned: 2, spent: 2, remaining: 0 })
  const spellcraft = () => result().skills.find((s) => s.name === 'Spellcraft').total
  assert.equal(spellcraft(), 2)
  api.setRules({ extraCampaignTrait: true })
  assert.equal(result().campaignTraitSlot.id, '')
  assert.equal(spellcraft(), 0)
  assert.ok(picks().some((t) => t.name === 'Cryptwood Survivor'))
  assert.ok(!picks().some((t) => t.book))
  api.setRules({ ...rules, extraCampaignTrait: false })
  assert.equal(balance().spent, 3)
  assert.equal(balance().remaining, -1)
  assert.equal(result().campaignTraitSlot, null)
  assert.equal(spellcraft(), 2)
  api.setRules(saved.optionalRules)
  assert.equal(balance().spent, 2)
  assert.deepEqual(api.get().hero.features, saved.hero.features)
})
test('only one campaign pick is free and the trait exchange still needs two ordinary picks', () => {
  const { sheet, a } = character()
  const budget = a.budgets.find((b) => b.name === 'Traits')
  const choose = (name) =>
    add(a, 'features', { name, category: 'Trait', budget: budget.id, choices: { Catalog: 'yes' } })
  sheet.optionalRules = { ...rules, extraCampaignTrait: true, traitExchange: true }
  choose('Cryptwood Survivor')
  assert.equal(spent(a, budget.id), 0)
  assert.ok(!traitOptions(a).some((t) => t.list === 'Campaign'))
  assert.ok(traitOptions(a).some((t) => t.name === 'Criminal'))
  const duplicate = add(a, 'features', { ...trait('Framed', 'Dropout'), budget: budget.id })
  assert.equal(spent(a, budget.id), 1)
  a.features.find((f) => f.id === duplicate).archived = true
  add(a, 'features', {
    name: 'Utility [utility]',
    category: 'Skill talent',
    budget: budget.id,
    cost: 2,
    choices: { Exchange: 'yes' },
  })
  assert.equal(spent(a, budget.id), 2)
  assert.ok(!traitOptions(a).some((t) => t.name === 'Criminal'))
  a.features[0].archived = true
  assert.equal(spent(a, budget.id), 2)
  assert.ok(traitOptions(a).some((t) => t.name === 'Framed'))
  sheet.optionalRules.extraCampaignTrait = false
  assert.ok(!traitOptions(a).some((t) => t.name === 'Framed'))
})
