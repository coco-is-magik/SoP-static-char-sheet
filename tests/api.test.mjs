import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createSheetAPI, SheetError } from '../src/api/sheet.ts'
import { characterInput, importSheet, newSheet } from '../src/model.ts'
import { files } from '../scripts/generate-api.mjs'

const getFile = (name) =>
  JSON.parse(readFileSync(new URL('../public/api/' + name, import.meta.url), 'utf8'))

test('static schema and ID-free template are up to date and examples work without a browser', () => {
  for (const [name, expected] of Object.entries(files())) {
    const actual = getFile(name)
    assert.deepEqual(actual, expected)
    assert.doesNotMatch(
      JSON.stringify(actual),
      /"[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}"/,
    )
  }
  for (const name of ['template.json', 'examples/hero.json', 'examples/party.json']) {
    const data = getFile(name)
    const first = importSheet(data)
    const second = importSheet(data)
    assert.notEqual(first.hero.id, second.hero.id)
    assert.notEqual(first.hero.skills[0].id, second.hero.skills[0].id)
    assert.deepEqual(characterInput.parse(first), first)
  }
})

test('minimal input fills defaults, maps shortcuts and keeps independent actors', () => {
  const doc = {
    version: 1,
    hero: { name: 'Ash', race: 'Elf', alignment: 'Neutral', abilities: { DEX: 14 } },
    companions: [{ name: 'Bird' }],
  }
  const data = importSheet(doc)
  assert.equal(data.hero.details.Race, 'Elf')
  assert.equal(data.hero.details.Alignment, 'Neutral')
  assert.deepEqual(
    data.hero.scores.map((s) => s.base),
    [10, 14, 10, 10, 10, 10],
  )
  assert.equal(data.companions[0].scores[1].base, 10)
  assert.equal(data.hero.skills.length, 35)
  assert.equal(data.hero.budgets.length, 5)
  assert.deepEqual(data.hero.classes, [])
  assert.equal(
    importSheet({ version: 1, hero: { name: 'Blank', classes: [], skills: [] } }).hero.skills.length,
    0,
  )
  assert.deepEqual(characterInput.parse(newSheet()).hero.abilities, undefined)
})

test('the API spends one blended talent for Equipment and its first pick together', () => {
  const api = createSheetAPI()
  api.create({
    classes: [{ name: 'Armorist', level: 4, choices: { Archetype: 'Martial Armorist' } }],
    spheres: [{ name: 'Equipment', origin: 'Combat' }],
    features: [
      {
        name: 'Armored Defense',
        category: 'Combat talent',
        sphere: 'Equipment',
        budget: 'Combat talents',
      },
    ],
  })
  const h = api.calculate().hero
  assert.equal(h.budgets.find((b) => b.name === 'Combat talents').spent, 1)
  assert.equal(h.blended.used['Combat talents'], 1)
  assert.equal(h.blended.left, 1)
})

test('sheet operations preserve existing documents, expose copies, and use shared arithmetic', () => {
  const api = createSheetAPI()
  const current = api.create({ name: 'Rill', nums: { Gold: 21 }, abilities: { STR: 14 } })
  current.hero.hp = 1
  assert.equal(api.get().hero.hp, 0)
  const changed = api.update({ hp: 14, nums: { Silver: 5 }, abilities: { DEX: 16 } })
  assert.equal(changed.hero.id, current.hero.id)
  assert.equal(changed.hero.nums.Gold, 21)
  assert.equal(changed.hero.hp, 14)
  const results = api.calculate().hero
  assert.equal(results.abilities.STR.mod, 2)
  assert.equal(results.stats['Armor class'], 13)
  assert.equal(results.wealth.cash, 21.5)
  assert.equal(results.pointBuy.spent, 15)
  assert.equal(api.calculate(getFile('examples/hero.json')).hero.stats['Armor class'], 16)
  assert.equal(api.get().hero.name, 'Rill')
  const other = createSheetAPI()
  assert.deepEqual(other.load(api.export()), changed)
  other.create()
  assert.notEqual(other.get().hero.id, changed.hero.id)
  assert.equal(api.get().hero.name, 'Rill')
})

test('links stay attached across native save round trips and calculations', () => {
  const api = createSheetAPI()
  const { hero } = api.load(getFile('examples/party.json'))
  assert.equal(hero.features[0].sphere, hero.spheres[0].id)
  assert.equal(hero.features[0].budget, hero.budgets[0].id)
  assert.equal(hero.items[0].container, hero.containers[0].id)
  const calculated = api.calculate()
  assert.equal(calculated.hero.load.carried, 2)
  assert.equal(calculated.hero.budgets[0].remaining, 3)
  assert.equal(calculated.hero.stats['Spell points'], 9)
  assert.equal(calculated.companions[0].name, 'Ash')
  const restored = importSheet(JSON.parse(api.export()))
  assert.deepEqual(api.calculate(restored), calculated)
  assert.notEqual(restored.hero.id, hero.id)
  assert.deepEqual(restored.hero.features, hero.features)
})

test('invalid input returns paths without changing the last valid session', () => {
  const api = createSheetAPI()
  const active = api.create({ name: 'Valid' })
  const bad = [
    ['{', []],
    [{ version: 2, hero: { name: 'Future' } }, ['version']],
    [{ version: 1, hero: { name: 'Bad', hp: 'twelve' } }, ['hero', 'hp']],
    [{ version: 1, hero: { name: 'Bad', items: [{ quantity: 1 }] } }, ['hero', 'items', 0]],
    [{ version: 1, hero: { name: 'Bad', abilities: { DX: 12 } } }, ['hero', 'abilities']],
    [
      { version: 1, hero: { name: 'Bad', items: [{ container: 'Missing' }] } },
      ['hero', 'items', 0, 'container'],
    ],
    [
      {
        version: 1,
        hero: { name: 'Bad' },
        companions: [
          { name: 'C', features: [{ sphere: 'A' }], spheres: [{ name: 'A' }, { name: 'A' }] },
        ],
      },
      ['companions', 0, 'features', 0, 'sphere'],
    ],
    [
      { version: 1, hero: { name: 'Bad', skills: [{ id: active.hero.id }, { id: active.hero.id }] } },
      ['hero', 'skills', 1, 'id'],
    ],
  ]
  for (const [input, path] of bad) {
    const report = api.validate(input)
    assert.equal(report.valid, false)
    assert.deepEqual(report.errors[0].path, path)
    assert.throws(() => api.load(input), SheetError)
    assert.throws(() => api.calculate(input), SheetError)
  }
  assert.throws(() => api.update({ items: [{ qty: -1 }] }), SheetError)
  assert.throws(() => api.create(null), SheetError)
  assert.deepEqual(api.get(), active)
})

test('calculation snapshots are cloneable and never cache companion changes across calls', () => {
  const api = createSheetAPI()
  const input = api.create({
    classes: [{ name: 'Incanter', level: 6 }],
    details: { 'Casting tradition': 'Wild-Born' },
  })
  const c = input.companions[0]
  Object.assign(c.details, { Form: 'Biped', Archetype: 'Martial Companion', Practitioner: 'INT' })
  const first = structuredClone(api.calculate(input)).companions[0]
  assert.equal(first.bound, true)
  assert.deepEqual(first.summonOptions, [])
  assert.equal(first.stats['Talent save DC'], 10)
  c.details.Practitioner = 'WIS'
  assert.equal(api.calculate(input).companions[0].stats['Talent save DC'], 12)
  assert.equal(first.stats['Talent save DC'], 10)
  assert.equal(api.get().companions[0].details.Practitioner, undefined)
})
