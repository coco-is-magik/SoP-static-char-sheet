import test from 'node:test'
import assert from 'node:assert/strict'
import { reactive } from 'vue'
import { actor, remove, weight, load, restrictions, characterInput, wealth } from '../src/model.ts'
import { preset } from '../src/presets.ts'
import { advance, maintain } from '../src/effects.ts'
import { createSheetAPI } from '../src/api/sheet.ts'

const small = preset('Ratfolk', 'STR')
const id = '00000000-0000-4000-8000-000000000001'
const bag = '00000000-0000-4000-8000-000000000002'
test('Item weight targets one row, preserves base weight and expires', () => {
  const modifier = { target: 'Item weight', itemId: 'Rope', value: 0.25 }
  const parse = (hero) => characterInput.parse({ version: 1, hero: { name: 'Test', ...hero } }).hero
  const a = reactive(
    parse({
      items: [
        { id, name: 'Rope', weight: 4, qty: 2 },
        { name: 'Cord', weight: 3 },
      ],
      conditions: [{ rounds: 1, modifiers: [modifier] }],
    }),
  )
  assert.equal(a.conditions[0].modifiers[0].itemId, id)
  assert.equal(load(a).carried, 5)
  assert.equal(a.items[0].weight, 4)
  const copy = actor.parse(JSON.parse(JSON.stringify(a)))
  remove(copy, 'items', id)
  assert.equal(copy.conditions[0].modifiers[0].itemId, '')
  a.conditions = advance(a, 1)
  assert.equal(load(a).carried, 11)
  for (const m of [modifier, { ...modifier, itemId: '', value: -1 }])
    assert.throws(() => parse({ conditions: [{ modifiers: [m] }] }))
})
test('Small gear uses only applicable factors, preserves pack overrides and unit inputs', () => {
  const a = reactive(
    actor.parse({
      ancestry: small,
      items: [
        { category: 'Weapon', name: 'Longsword', weight: 4 },
        { category: 'Ammunition', weight: 2 },
        { category: 'Shield', weight: 10 },
        { category: 'Armor', weight: 30, stats: { Material: 'Mithral', Type: 'Medium armor' } },
        ...[
          'Bedroll',
          'Blanket, winter',
          'Belt pouch',
          'Sack (empty)',
          'Rations, trail (per day)',
          'Tent',
          'Waterskin',
          "Climber's kit",
          'Disguise kit',
          'Musical instrument, common',
          "Explorer's outfit",
          'Backpack (empty)',
          'Rope',
          'Spell component pouch',
          "Healer's kit",
        ].map((name) => ({ name, weight: 4 })),
      ],
    }),
  )
  const weights = () => a.items.map((i) => weight(a, i))
  assert.deepEqual(weights(), [2, 1, 5, 7.5, ...Array(12).fill(1), 4, 4, 4])
  a.items[0].stats['Made for'] = 'Medium'
  a.items[15].stats['Pack size'] = 'Small'
  assert.equal(weights()[0], 4)
  a.ancestry = preset('Human', 'STR')
  assert.equal(weights()[15], 1)
  assert.equal(weights()[3], 15)
  assert.equal(a.items[3].weight, 30)
})
test('Lighten table allows weaker choices but never promotes an illegal mode', () => {
  const a = reactive(
    actor.parse({
      items: [{ id, name: 'Rock', weight: 10 }],
      conditions: [{ lighten: { itemId: id, size: 'Small', cl: 1, mode: 'Half' } }],
    }),
  )
  const l = a.conditions[0].lighten
  for (const [cl, limits] of [
    [1, '2100000'],
    [3, '3210000'],
    [5, '3321000'],
    [8, '3332100'],
    [11, '3333210'],
    [15, '3333321'],
    [20, '3333332'],
    [25, '3333333'],
  ]) {
    for (const [i, size] of [
      'Tiny',
      'Small',
      'Medium',
      'Large',
      'Huge',
      'Gargantuan',
      'Colossal',
    ].entries()) {
      for (const [k, mode] of ['Half', 'Weightless', 'Float'].entries()) {
        Object.assign(l, { size, mode, cl })
        assert.equal(
          load(a).carried,
          k < Number(limits[i]) ? (k === 0 ? 5 : 0) : 10,
          `${cl} ${size} ${mode}`,
        )
      }
    }
  }
})
test('Lighten targets IDs, never stacks, composes with size/material/bag, restores after duration', () => {
  const lighten = { itemId: id, cl: 5, size: 'Medium', mode: 'Half' }
  const a = reactive(
    actor.parse({
      name: 'Test',
      sp: 1,
      ancestry: small,
      containers: [{ id: bag, factor: 0.5 }],
      items: [
        {
          id,
          name: 'Sword',
          category: 'Weapon',
          qty: 2,
          container: bag,
          weight: 4,
          stats: { Material: 'Mithral' },
        },
        { name: 'Sword', category: 'Weapon', weight: 4 },
      ],
      conditions: [
        { lighten, concentrating: true, extend: 50 },
        { lighten, rounds: 1 },
      ],
    }),
  )
  assert.equal(load(a).carried, 2.5)
  const value = wealth(a).goods
  a.conditions[1].lighten.mode = 'Weightless'
  assert.equal(load(a).carried, 2)
  Object.assign(a, maintain(a, a.conditions[0].id))
  a.conditions = advance(a, 1)
  assert.equal(load(a).carried, 2.5)
  a.containers[0].stored = true
  assert.equal(load(a).carried, 2)
  a.containers[0].stored = false
  const copy = characterInput.parse(JSON.parse(JSON.stringify({ version: 1, hero: a }))).hero
  assert.equal(load(copy).carried, 2.5)
  a.conditions = advance(a, 49)
  assert.equal(load(a).carried, 3)
  assert.equal(wealth(a).goods, value)
  remove(copy, 'items', id)
  assert.equal(load(copy).carried, 2)
  assert.equal(copy.conditions[0].lighten.itemId, '')
})
test('armor adjustments, validation and API reference resolution', () => {
  const api = createSheetAPI()
  const armor = {
    name: 'Suit',
    weight: 30,
    slot: 'Armor',
    category: 'Armor',
    stats: { 'Max DEX': '3', 'Check penalty': '-4', 'Spell failure': '5%' },
  }
  const lighten = { itemId: 'Suit', size: 'Medium', mode: 'Weightless', cl: 5 }
  api.create({ name: 'Test', items: [armor], conditions: [{ lighten }] })
  const item = api.calculate().hero.equipment[0]
  assert.deepEqual(
    [item.weight, item.stats['Max DEX'], item.stats['Check penalty'], item.stats['Spell failure']],
    [0, '5', '-2', '0%'],
  )
  const a = actor.parse({
    items: [{ ...armor, id }],
    conditions: [{ lighten: { ...lighten, itemId: id, mode: 'Half' } }],
  })
  assert.equal(restrictions(a).gearPenalty, 3)
  assert.equal(restrictions(a).dex, 4)
  assert.equal(a.items[0].stats['Max DEX'], '3')
  for (const invalid of [
    { cl: 0 },
    { cl: 1.5 },
    { mode: 'bogus' },
    { size: 'bogus' },
    { itemId: 'missing' },
  ])
    assert.throws(() =>
      characterInput.parse({
        version: 1,
        hero: { name: 'Test', items: [armor], conditions: [{ lighten: { ...lighten, ...invalid } }] },
      }),
    )
})
