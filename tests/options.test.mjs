import test from 'node:test'
import assert from 'node:assert/strict'
import { createSheetAPI } from '../src/api/sheet.ts'
import { importSheet } from '../src/model.ts'
import { preset } from '../src/presets.ts'
import equipment from '../src/equipment.json' with { type: 'json' }
import { report } from '../src/pdf/report.ts'

test('one shared rule set, restricted ranks and manual budgets survive import', () => {
  const api = createSheetAPI()
  const hero = {
    name: 'Mage',
    classes: [{ name: 'Wizard', level: 2, ranks: 4 }],
    skills: [
      { name: 'Profession (cook)', ranks: 1 },
      { name: 'Lore', ranks: 2, ability: 'INT' },
      { name: 'Fly', ranks: 3 },
    ],
    overrides: { Ranks: 2 },
  }
  api.load({ version: 1, hero, companions: [{ name: 'Other' }] })
  assert.deepEqual(api.get().optionalRules, {})
  assert.equal(api.calculate().hero.rankBudget.left, -4)
  api.setRules({ classNotAnAnimal: true, backgroundSkills: true, jobSkillPoint: true })
  const saved = importSheet(JSON.parse(JSON.stringify(api.get())))
  assert.equal(saved.hero.classes[0].ranks, 4)
  assert.equal(saved.companions[0].optionalRules, undefined)
  const result = api.calculate(saved)
  assert.equal(result.companions[0].rankBudget.job, 1)
  assert.deepEqual(result.hero.rankBudget, {
    normal: 8,
    spent: 6,
    job: 1,
    jobUsed: 1,
    background: 4,
    backgroundUsed: 2,
    left: -1,
  })
  assert.equal(result.hero.skills[1].total, 5)
  assert.throws(() => api.setRules({ jobSkillPoint: 'true' }))
})
test('feat waivers and merges are reversible', () => {
  const api = createSheetAPI()
  api.create({
    budgets: [{ name: 'Feats' }],
    features: ['Weapon Finesse', 'Dodge', 'Mobility', 'Toughness'].map((name) => ({
      name,
      category: 'Feat',
      budget: 'Feats',
    })),
  })
  api.setRules({ elephantInTheRoom: true })
  assert.equal(api.calculate().hero.budgets[0].spent, 2)
  api.setRules({})
  assert.equal(api.calculate().hero.budgets[0].spent, 4)
})
test('race replaces legacy physical stats, active effects expire without altering race', () => {
  const api = createSheetAPI()
  const ancestry = { ...preset('Created', 'STR'), creation: { Legs: 2, Fins: 1, Climber: 1 } }
  api.create({
    ancestry,
    details: { Size: 'Huge' },
    nums: { Speed: 95 },
    conditions: [
      {
        rounds: 1,
        modifiers: [
          { target: 'Size', value: 1 },
          { target: 'Body', value: -1 },
          { target: 'Fly', value: 40 },
        ],
      },
    ],
  })
  const before = api.calculate().hero
  assert.equal(before.size, 'Large')
  assert.equal(before.body, 'Biped')
  assert.equal(before.movement.Fly, 40)
  api.advance(1)
  const after = api.calculate().hero
  assert.equal(after.size, 'Medium')
  assert.equal(after.body, 'Quadruped')
  assert.equal(after.speed, 40)
  assert.equal(after.movement.Swim, 20)
  assert.equal(after.movement.Fly, 0)
  assert.equal(api.get().hero.nums.Speed, 95)
  assert.equal(after.movement.Armored, 30)
  assert.throws(() => api.update({ ancestry: { ...ancestry, creation: { Legs: 4, Fins: 1 } } }))
  api.update({ ancestry: preset('Goblin', 'STR') })
  assert.equal(api.calculate().hero.size, 'Small')
  assert.equal(api.calculate().hero.movement.Swim, 0)
})
test('Small size explains the extra +1 on a light pick and changes with active effects', () => {
  const api = createSheetAPI()
  api.create({
    ancestry: preset('Halfling'),
    abilities: { STR: 12, DEX: 16 },
    classes: [{ name: 'Incanter' }],
    features: [{ category: 'Feat', name: 'Weapon Finesse' }],
    items: [{ ...equipment.find((i) => i.name === 'Pick, light'), slot: 'Weapon' }],
    conditions: [{ name: 'Grow', rounds: 1, modifiers: [{ target: 'Size', value: 1 }] }],
  })
  const medium = api.calculate().hero
  assert.equal(medium.size, 'Medium')
  assert.equal(medium.attacks[0].toHit.total, 4)
  assert.ok(Object.values(medium.sizeModifiers.bonuses).every((n) => n === 0))
  api.advance(1)
  const small = api.calculate().hero
  assert.equal(small.abilities.DEX.score, 18)
  assert.equal(small.attacks[0].toHit.total, 5)
  assert.deepEqual(
    small.attacks[0].toHit.parts.filter((p) => p.source.startsWith('Size')),
    [{ source: 'Size (Small)', value: 1 }],
  )
  assert.deepEqual(small.sizeModifiers, {
    source: 'Size (Small)',
    bonuses: { Attack: 1, AC: 1, CMB: -1, CMD: -1, Stealth: 4, Fly: 2 },
  })
  for (const key of ['Armor class', 'Touch', 'Flat-footed', 'CMB', 'CMD'])
    assert.equal(small.stats[key] - medium.stats[key], ['CMB', 'CMD'].includes(key) ? -1 : 1)
  for (const key of ['Stealth', 'Fly']) {
    const total = (h) => h.skills.find((s) => s.name === key).total
    assert.equal(total(small) - total(medium), small.sizeModifiers.bonuses[key])
  }
  const pdf = report(api.get(), { notes: false, companions: false })
  const defenses = pdf.quick.find((g) => g.title === 'Defenses & movement')
  assert.ok(defenses.rows.some((r) => r.text?.includes('Size (Small) · Attack +1 · AC +1')))
})
test('class defaults, override and legacy size fields do not leak into presets', () => {
  const api = createSheetAPI()
  api.create({
    classes: [{ name: 'Fighter' }, { name: 'Shaman', ranks: 4 }, { name: 'Custom', twoPlusInt: true }],
    nums: { 'AC Size': 3, 'Size factor': 3 },
  })
  api.setRules({ classNotAnAnimal: true })
  const previous = api.calculate().hero
  assert.equal(previous.rankBudget.normal, 12)
  assert.equal(previous.stats['Armor class'], 13)
  api.applyRace('Dwarf', 'STR')
  const dwarf = api.calculate().hero
  assert.equal(dwarf.movement.Armored, 20)
  assert.equal(dwarf.stats['Armor class'], 10)
  assert.equal(api.get().hero.nums['Size factor'], 3)
})
