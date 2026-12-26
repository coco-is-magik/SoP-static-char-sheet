import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reactive } from 'vue'
import { actor, add, remove } from '../src/model.ts'
import { combatActions } from '../src/combatActions.ts'
import { createSheetAPI } from '../src/api/sheet.ts'

const times = (a, name) =>
  combatActions(a)
    .filter((x) => x.name === name)
    .map((x) => x.type)
const drawback = (name, choices) => ({ name, category: 'Drawback', source: 'General drawback', choices })
const mage = (...names) =>
  reactive(
    actor.parse({ classes: [{ name: 'Incanter', level: 6 }], spheres: names.map((name) => ({ name })) }),
  )
function focus(a) {
  add(a, 'features', drawback('Verbal Casting'))
  add(a, 'features', drawback('Somatic Casting'))
  return add(a, 'features', { category: 'Boon', name: 'Easy Focus', source: 'Boon' })
}

test('only an active Easy Focus speeds up standard concentration and never the initial cast', () => {
  const a = mage('Destruction', 'Divination')
  assert.deepEqual(times(a, 'Concentrate'), ['Standard'])
  const id = focus(a)
  assert.deepEqual(times(a, 'Concentrate'), ['Move'])
  assert.deepEqual(times(a, 'Destructive Blast'), ['Standard'])
  assert.deepEqual(times(a, 'Concentrate on Divine'), ['Full-round'])
  add(a, 'features', { category: 'Feat', name: 'Tabulated Mind' })
  assert.deepEqual(times(a, 'Concentrate on Divine'), ['Standard', 'Move'])
  add(a, 'features', drawback('Extended Casting', { Times: '1' }))
  assert.deepEqual(times(a, 'Destructive Blast'), ['Full-round'])
  assert.deepEqual(times(a, 'Concentrate'), ['Move'])
  a.features.at(-1).choices.Times = '2'
  assert.deepEqual(times(a, 'Destructive Blast'), ['Longer'])
  remove(a, 'features', id)
  assert.deepEqual(times(a, 'Concentrate on Divine'), ['Standard', 'Full-round'])
  assert.deepEqual(times(a, 'Concentrate'), ['Standard'])
  const b = mage('Warp')
  add(b, 'features', { category: 'Boon', name: 'Easy Focus', source: 'Boon' })
  assert.deepEqual(times(b, 'Concentrate'), ['Standard'])
})

test('talents, packages and drawbacks change the available actions in place', () => {
  const a = mage('Warp', 'Guardian', 'Scout', 'Shield', 'Barrage')
  a.details['Guardian package'] = 'Challenge'
  assert.deepEqual(times(a, 'Challenge'), ['Move', 'Swift'])
  assert.deepEqual(times(a, 'Patrol'), [])
  a.details['Guardian package'] = 'Patrol'
  assert.deepEqual(times(a, 'Challenge'), [])
  assert.deepEqual(times(a, 'Patrol'), ['Full-round'])
  assert.deepEqual(times(a, 'Scout'), ['Swift'])
  assert.deepEqual(times(a, 'Active Defense'), ['Attack of opportunity'])
  add(a, 'features', {
    category: 'Drawback',
    name: 'Passive Blocker',
    source: 'Sphere drawback',
    sphere: a.spheres[3].id,
  })
  assert.deepEqual(times(a, 'Active Defense'), [])
  add(a, 'features', { category: 'Combat talent', name: 'Blitz Focus', sphere: a.spheres[4].id })
  assert.deepEqual(times(a, 'Blitz Focus'), ['Immediate'])
  assert.deepEqual(times(a, 'Barrage'), ['Standard'])
  add(a, 'features', { category: 'Magic talent', name: 'Quick Teleport', sphere: a.spheres[0].id })
  assert.deepEqual(times(a, 'Teleport'), ['Standard', 'Move'])
  a.features.at(-1).archived = true
  assert.deepEqual(times(a, 'Teleport'), ['Standard'])
})

test('class progression changes activation, leaving distinct maintenance and self choices', () => {
  const a = actor.parse({ classes: [{ name: 'Bard', level: 1 }] })
  for (const [level, timing] of [
    [1, 'Standard'],
    [7, 'Move'],
    [13, 'Swift'],
  ]) {
    a.classes[0].level = level
    assert.deepEqual(times(a, 'Bardic performance'), [timing, 'Free'])
  }
  const b = actor.parse({ classes: [{ name: 'Paladin', level: 1 }] })
  assert.deepEqual(times(b, 'Lay on Hands'), [])
  b.classes[0].level = 2
  assert.deepEqual(times(b, 'Lay on Hands'), ['Standard', 'Swift'])
  assert.deepEqual(times(b, 'Smite evil'), ['Swift'])
})

test('a manual time overrides a feature without changing the original rules or other actors', () => {
  const a = mage('Destruction')
  add(a, 'features', {
    name: 'Fire Blast (blast type, fire)',
    category: 'Magic talent',
    sphere: a.spheres[0].id,
  })
  const f = a.features.at(-1)
  assert.deepEqual(times(a, f.name), ['Standard'])
  f.choices = { Action: 'Immediate action on hit', Range: '30 ft' }
  assert.deepEqual(times(a, f.name), ['Immediate'])
  assert.match(combatActions(a).find((x) => x.name === f.name).note, /30 ft/)
  delete f.choices.Action
  assert.deepEqual(times(a, f.name), ['Standard'])
  const api = createSheetAPI()
  api.create({
    features: [
      { name: 'Signal', category: 'Special ability', choices: { Action: 'Swift' } },
      { name: 'Watch', category: 'Special ability' },
      { name: 'Iron Will', category: 'Feat' },
    ],
  })
  const rows = api.calculate().hero.combatActions
  assert.equal(rows.find((r) => r.name === 'Signal').type, 'Swift')
  assert.equal(rows.find((r) => r.name === 'Watch').type, 'Check timing')
  assert.ok(!rows.some((r) => r.name === 'Iron Will' || r.name === 'Concentrate'))
  assert.deepEqual(times(a, 'Signal'), [])
})

test('core actions, feat replacements and custom attacks', () => {
  const a = actor.parse({ attacks: [{ name: 'Thorn', damage: '1d6', type: 'Swift' }] })
  assert.deepEqual(times(a, 'Thorn'), ['Swift'])
  assert.deepEqual(times(a, 'Feint'), ['Standard'])
  assert.deepEqual(times(a, 'Draw a weapon'), ['Move'])
  add(a, 'features', { name: 'Quick Draw', category: 'Feat' })
  add(a, 'features', { name: 'Improved Feint', category: 'Feat' })
  assert.deepEqual(times(a, 'Feint'), ['Move'])
  assert.deepEqual(times(a, 'Draw a weapon'), ['Free'])
  assert.deepEqual(times(a, 'Draw a hidden weapon'), ['Move'])
  assert.deepEqual(times(a, '5-foot step'), ['No action'])
})

test('Swift Guardian and Quick Force grant only the relevant alternate actions', () => {
  const a = mage('Guardian', 'Brute')
  a.details['Guardian package'] = 'Challenge'
  add(a, 'features', { category: 'Combat talent', name: 'Swift Guardian', sphere: a.spheres[0].id })
  assert.deepEqual(times(a, 'Challenge'), ['Swift', 'Free'])
  assert.deepEqual(times(a, 'Swift Guardian'), [])
  a.details['Guardian package'] = 'Patrol'
  assert.deepEqual(times(a, 'Patrol'), ['Standard', 'Move'])
  assert.deepEqual(times(a, 'Challenge'), [])
  add(a, 'features', { category: 'Combat talent', name: 'Quick Force', sphere: a.spheres[1].id })
  assert.deepEqual(times(a, 'Reposition'), ['Standard', 'Move', 'Swift'])
  assert.deepEqual(times(a, 'Overrun'), ['Standard'])
})

test('equipped weapons retain individual actions despite matching names or stats', () => {
  const a = mage()
  const dagger = { name: 'Dagger', category: 'Weapon', slot: 'Weapon' }
  for (const Damage of ['1d4', '1d8', '1d4']) add(a, 'items', { ...dagger, stats: { Damage } })
  const rows = () => combatActions(a).filter((r) => r.name === 'Dagger')
  assert.equal(rows().length, 3)
  assert.match(rows()[1].note, /1d8/)
  a.details[rows()[1].key] = 'Swift'
  assert.deepEqual(times(a, 'Dagger').sort(), ['Standard', 'Standard', 'Swift'])
  a.items[1].stored = true
  assert.deepEqual(times(a, 'Dagger'), ['Standard', 'Standard'])
})
test('manual timing cannot reactivate an ineligible casting choice', () => {
  const a = mage()
  add(a, 'features', {
    category: 'Boon',
    name: 'Overcharge',
    source: 'Boon',
    choices: { Action: 'Swift' },
  })
  assert.deepEqual(times(a, 'Overcharge'), [])
  add(a, 'features', drawback('Addictive Casting'))
  assert.deepEqual(times(a, 'Overcharge'), ['Swift'])
  a.features[1].archived = true
  assert.deepEqual(times(a, 'Overcharge'), [])
  a.features[1].archived = false
  assert.deepEqual(times(a, 'Overcharge'), ['Swift'])
})
test('a carried potion and equipped weapon follow inventory changes without charging uses', () => {
  const a = reactive(
    actor.parse({
      items: [
        { name: 'Potion of cure light wounds', category: 'Consumable', qty: 2 },
        { name: 'Longsword', category: 'Weapon', slot: 'Weapon' },
      ],
    }),
  )
  assert.deepEqual(times(a, 'Longsword'), ['Standard'])
  assert.deepEqual(times(a, 'Potion of cure light wounds'), ['Standard'])
  assert.equal(a.items[0].qty, 2)
  a.items[1].slot = ''
  a.items[0].stored = true
  assert.deepEqual(times(a, 'Longsword'), [])
  assert.deepEqual(times(a, 'Potion of cure light wounds'), [])
})

test('offline talent times use the correct rules link, and passive overrides are recoverable', () => {
  const a = mage('Scout', 'Shield', 'Barrage')
  add(a, 'features', { name: 'Target Weakness', sphere: a.spheres[0].id, category: 'Combat talent' })
  const f = a.features.at(-1)
  assert.deepEqual(times(a, f.name), ['Move', 'Free'])
  assert.match(combatActions(a).find((r) => r.name === f.name).url, /scout#toc/)
  f.choices = { Action: 'Passive' }
  assert.deepEqual(times(a, f.name), ['Check timing'])
  delete f.choices.Action
  assert.deepEqual(times(a, f.name), ['Move', 'Free'])
  add(a, 'features', {
    name: 'Catch Blade (deflect)',
    sphere: a.spheres[1].id,
    category: 'Combat talent',
  })
  assert.deepEqual(times(a, 'Catch Blade (deflect)'), ['Part of another action'])
  add(a, 'features', { name: 'Cone Of Death', sphere: a.spheres[2].id, category: 'Combat talent' })
  assert.deepEqual(times(a, 'Cone Of Death'), ['Full-round'])
})

test('fixed class spheres work without buying a duplicate and track level changes', () => {
  const a = reactive(actor.parse({ classes: [{ name: 'Shifter (Spheres)', level: 1 }] }))
  assert.deepEqual(times(a, 'Shapeshift self'), ['Move'])
  a.classes[0].choices = { Archetype: 'Martial Shifter' }
  assert.deepEqual(times(a, 'Shapeshift self'), [])
  a.classes[0].level = 2
  assert.deepEqual(times(a, 'Shapeshift self'), ['Move'])
  add(a, 'spheres', { name: 'Alteration' })
  assert.deepEqual(times(a, 'Shapeshift'), ['Standard'])
  const b = actor.parse({ classes: [{ name: 'Sentinel', level: 1 }] })
  assert.deepEqual(times(b, 'Challenge'), ['Move', 'Swift'])
  assert.deepEqual(times(b, 'Patrol'), [])
  const c = actor.parse({ classes: [{ name: 'Brawler', level: 12 }] })
  assert.deepEqual(times(c, 'Martial flexibility'), ['Swift', 'Immediate', 'Free'])
})
