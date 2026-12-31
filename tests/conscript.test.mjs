import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reactive } from 'vue'
import { actor, add, earned, importSheet, spent } from '../src/model.ts'
import { allocations, bonusSlots } from '../src/slots.ts'
import { featureActive, grantedSpheres } from '../src/progression.ts'
import { combatActions } from '../src/combatActions.ts'
import { attacks, pools } from '../src/play.ts'
import { associatedFeats } from '../src/qualifications.ts'
import { preset } from '../src/presets.ts'
import { roster, syncRoster, summon, summonOptions, freeFormSlots, addForm } from '../src/roster.ts'
import { activeForms } from '../src/companionForms.ts'
import { sphereTraining } from '../src/training.ts'
import { rewardSource } from '../src/drawbacks.ts'
import { selectionCredit } from '../src/rules.ts'
import { createSheetAPI } from '../src/api/sheet.ts'
import { report } from '../src/pdf/report.ts'

const conscript = (level, ...specializations) =>
  reactive(actor.parse({ classes: [{ name: 'Conscript', level, specializations }] }))
const budget = (a, name) => a.budgets.find((b) => b.name === name)
const actions = (a, name) => combatActions(a).filter((r) => r.name.toLowerCase() === name.toLowerCase())
const times = (a, name) => actions(a, name).map((r) => r.type)
const guardian = (a) => sphereTraining(a).find((s) => s.sphere === 'Guardian')?.packages

test('restricted teamwork and squadron slots increase the total without spending the ordinary feat', () => {
  for (const [spec, name] of [
    ['Coordinated Combatant', 'Shake It Off'],
    ['Squadron Commander', 'Squadron Commander'],
  ]) {
    const a = conscript(1, spec)
    const b = budget(a, 'Feats')
    const [slot] = bonusSlots(a)
    add(a, 'features', {
      category: 'Feat',
      budget: b.id,
      name,
      choices: { Slot: slot.id, Reviewed: slot.id + ' ' + name },
    })
    add(a, 'features', { category: 'Feat', budget: b.id, name: 'Improved Initiative' })
    assert.equal(earned(a, b), 2)
    assert.equal(spent(a, b.id), 2)
    assert.equal(allocations(a).ordinary, 1)
    assert.equal(allocations(a).used, 1)
    a.classes[0].specializations = []
    assert.equal(earned(a, b), 2) // The level 1 general class bonus slot returns.
    assert.equal(spent(a, b.id), 1)
    assert.equal(featureActive(a, a.features[0]), false)
  }
})

test('Conscript Martial Flexibility uses class thresholds and stacks Brawler levels', () => {
  const name = 'Martial Flexibility'
  const a = conscript(1, name)
  const c = a.classes[0]
  assert.deepEqual(times(a, name), [])
  for (const [level, counts] of [
    [2, [1]],
    [6, [1]],
    [7, [1]],
    [8, [2, 1]],
    [15, [2, 1]],
    [16, [3, 2, 1]],
    [20, [3, 2, 1]],
  ]) {
    c.level = level
    assert.deepEqual(times(a, name), ['Move', 'Swift', 'Free'].slice(0, counts.length))
    for (const [index, row] of actions(a, name).entries()) {
      assert.ok(row.note.startsWith('Gain ' + ['', 'one', 'two', 'three'][counts[index]]))
      assert.ok(row.note.includes('Up to ' + counts[0] + ' temporary combat feat'))
      assert.match(row.url, /conscript#toc25$/)
    }
  }
  c.level = 6
  add(a, 'classes', { name: 'Brawler', level: 2 })
  assert.deepEqual(
    actions(a, name)
      .filter((r) => r.source === 'Conscript')
      .map((r) => r.type),
    ['Move', 'Swift'],
  )
  assert.deepEqual(
    actions(a, name)
      .filter((r) => r.source === 'Brawler')
      .map((r) => r.type),
    ['Move', 'Swift'],
  )
  assert.equal(pools(a).find((p) => p.name === name).max, 7)
})

test('Studied Target gains the sneak trigger at 3 and swift study at 10 and respects manual timing', () => {
  const name = 'Studied Target'
  const a = conscript(2, name, 'Sneak Attack')
  assert.deepEqual(times(a, name), ['Move', 'Free'])
  a.classes[0].level = 3
  assert.deepEqual(times(a, name), ['Move', 'Immediate', 'Free'])
  a.classes[0].level = 10
  assert.deepEqual(times(a, name), ['Move', 'Swift', 'Immediate', 'Free'])
  a.classes[0].specializations = [name]
  assert.deepEqual(times(a, name), ['Move', 'Swift', 'Free'])
  a.details[actions(a, name)[0].key] = 'Standard'
  assert.deepEqual(times(a, name), ['Standard'])
})

test('Spell Drain and Inspiration show costs and triggers in play and on the printed sheet', () => {
  const a = conscript(1, 'Spell Drain', 'Inspiration')
  assert.deepEqual(times(a, 'Inspiration'), [])
  assert.deepEqual(times(a, 'Spell Drain'), [])
  a.classes[0].level = 2
  assert.deepEqual(times(a, 'Inspiration'), ['Immediate', 'Free'])
  assert.match(actions(a, 'Inspiration')[0].note, /save.*1d6.*2 uses/)
  assert.deepEqual(times(a, 'Spell Drain'), [])
  a.classes[0].level = 3
  assert.deepEqual(times(a, 'Spell Drain'), ['Immediate'])
  assert.match(actions(a, 'Spell Drain')[0].note, /spellcaster.*attack action.*DC \d+.*focus.*Will/i)
  assert.doesNotMatch(actions(a, 'Spell Drain')[0].note, /taking damage/)
  a.classes[0].level = 9
  const sheet = importSheet({ version: 1, hero: { name: 'Rem', classes: a.classes } })
  const data = report(sheet, { notes: true, companions: false })
  const printed = data.groups.find((g) => g.title === 'Combat actions').rows
  const drain = printed.find((r) => r.label === 'Spell Drain')
  assert.equal(drain.value, 'Immediate')
  assert.match(drain.text, /taking damage/)
  assert.match(drain.url, /conscript#toc30$/)
  assert.deepEqual(
    printed.filter((r) => r.label === 'Inspiration').map((r) => r.value),
    ['Immediate', 'Free'],
  )
})

test('other Conscript activations respect their unlocks', () => {
  for (const [name, level, expected] of [
    ['Resolve', 1, ['Standard', 'Immediate', 'Immediate']],
    ['Vindictive Smite', 10, ['Swift']],
    ['Vindictive Smite', 11, ['Move', 'Swift']],
    ['Bloodhound', 1, ['Swift']],
    ['Dual Identity', 1, ['Longer']],
    ['Blackpowder Training', 2, []],
    ['Blackpowder Training', 3, ['Free']],
  ])
    assert.deepEqual(times(conscript(level, name), name), expected, name)
})

test('Cavalier Training adds Challenge to purchased Patrol without a refund and reverses cleanly', () => {
  const a = conscript(6)
  const b = budget(a, 'Combat talents')
  add(a, 'spheres', { name: 'Guardian', origin: 'Combat' })
  a.details['Guardian package'] = 'Patrol'
  assert.deepEqual(guardian(a), ['Patrol'])
  assert.equal(spent(a, b.id), 1)
  a.classes[0].specializations = ['Cavalier Training']
  assert.deepEqual(guardian(a), ['Challenge', 'Patrol'])
  assert.equal(spent(a, b.id), 1)
  a.classes[0].specializations = []
  assert.deepEqual(guardian(a), ['Patrol'])
  assert.equal(spent(a, b.id), 1)
  const free = conscript(1, 'Cavalier Training')
  assert.deepEqual(guardian(free), ['Challenge'])
  assert.equal(spent(free, budget(free, 'Combat talents').id), 0)
})

test('a previous Challenge purchase credits exactly one active Guardian talent', () => {
  const a = conscript(6, 'Cavalier Training')
  const b = budget(a, 'Combat talents')
  const sphere = add(a, 'spheres', { name: 'Guardian', origin: 'Combat' })
  a.details['Guardian package'] = 'Challenge'
  for (const name of ['Defend Other', 'Durable'])
    add(a, 'features', { category: 'Combat talent', name, sphere, budget: b.id })
  assert.equal(spent(a, b.id), 2)
  assert.deepEqual(
    a.features.map((f) => selectionCredit(a, f)),
    ['Cavalier Training', undefined],
  )
  a.features[0].archived = true
  assert.equal(spent(a, b.id), 1)
  a.features[1].name = 'Final Retribution'
  assert.equal(spent(a, b.id), 2) // Missing required talents and BAB 10.
  a.features[1].name = 'Durable'
  a.classes[0].specializations = []
  assert.equal(spent(a, b.id), 2)
})

test('Barbarian Training spends its grant buying off the conflicting drawback and restores saved links on removal', () => {
  for (const [name, talent] of [
    ['Undying [SA:MD]', 'Deathless'],
    ['Savage Offense [SA:MD2]', 'Savage'],
  ]) {
    const a = conscript(6)
    const b = budget(a, 'Combat talents')
    const sphere = add(a, 'spheres', { name: 'Berserker', origin: 'Combat' })
    const drawbackId = add(a, 'features', {
      name,
      category: 'Drawback',
      source: 'Sphere drawback',
      sphere,
    })
    const pick = { name: talent, sphere, category: 'Combat talent', drawbackId, budget: b.id }
    add(a, 'features', pick)
    const [drawback, reward] = a.features
    assert.equal(spent(a, b.id), 1)
    assert.equal(rewardSource(a, reward)?.id, drawbackId)
    assert.deepEqual(times(a, 'Berserking'), [])
    a.classes[0].specializations = ['Barbarian Training']
    assert.ok(!featureActive(a, drawback))
    assert.equal(rewardSource(a, reward), undefined)
    assert.ok(!grantedSpheres(a).includes('Berserker'))
    assert.equal(spent(a, b.id), 1)
    assert.deepEqual(times(a, 'Berserking'), ['Free'])
    add(a, 'features', pick)
    assert.equal(spent(a, b.id), 2)
    a.classes[0].specializations = []
    assert.equal(rewardSource(a, reward)?.id, drawbackId)
    assert.deepEqual(times(a, 'Berserking'), [])
  }
})

test('a grant-only Berserker record cannot earn a second bonus via an old drawback link', () => {
  const a = conscript(3, 'Barbarian Training')
  const b = budget(a, 'Combat talents')
  const sphere = add(a, 'spheres', {
    name: 'Berserker',
    origin: 'Granted',
    grantSource: 'Class specialization',
  })
  const drawbackId = add(a, 'features', {
    name: 'Undying [SA:MD]',
    category: 'Drawback',
    source: 'Sphere drawback',
    sphere,
  })
  add(a, 'features', { name: 'Deathless', category: 'Combat talent', budget: b.id, sphere, drawbackId })
  assert.deepEqual(times(a, 'Berserking'), ['Free'])
  assert.equal(spent(a, b.id), 1)
})

test('Dragonmaw uses the Finesse Training attack modifier and only unlocked damage picks', () => {
  const a = conscript(3, 'Finesse Training')
  a.ancestry = { ...preset('Kobold', 'STR'), alternate: ['Dragonmaw'] }
  a.scores[1].base = 16
  const c = a.classes[0]
  c.choices = { 'Finesse Training': 'Bite' }
  const bite = () => attacks(a).find((r) => r.name === 'Bite')
  assert.equal(bite().toHit.total, 8)
  assert.match(bite().detail, /1d4-2/)
  assert.ok(associatedFeats(a).some((r) => r.name === 'Weapon Finesse'))
  c.level = 4
  assert.equal(bite().toHit.total, 9)
  assert.deepEqual(
    bite().toHit.parts.map((p) => [p.source, p.value]),
    [
      ['BAB', 4],
      ['Size (Small)', 1],
      ['DEX', 4],
    ],
  )
  assert.match(bite().detail, /1d4\+4/)
  c.choices['Finesse Training'] = 'Dagger, bite'
  assert.match(bite().detail, /1d4-2/)
  c.level = 12
  assert.match(bite().detail, /1d4\+4/)
  c.specializations = []
  assert.equal(bite().toHit.total, 11)
  assert.match(bite().detail, /1d4-2/)
  assert.ok(!associatedFeats(a).some((r) => r.name === 'Weapon Finesse'))
})

test('imported automatic Conjuration slots reserve only the first free form for Draconic Debtor', () => {
  const sheet = importSheet({
    version: 1,
    hero: {
      name: 'Rem',
      classes: [{ name: 'Fighter', level: 7 }],
      ancestry: { ...preset('Kobold', 'STR'), alternate: ['Draconic Debtor'] },
      spheres: [{ name: 'Conjuration', origin: 'Granted' }],
      features: [{ name: 'Extra Companion', category: 'Magic talent', sphere: 'Conjuration' }],
    },
    companions: ['First', 'Second'].map((name, i) => ({
      name,
      details: { Source: 'Conjuration', Form: 'Biped' },
      features: i ? [] : [{ name: 'Draconic Creature (form)', category: 'Companion talent' }],
    })),
  })
  const { hero: a, companions: cards } = sheet
  syncRoster(a, cards)
  assert.equal(cards.length, 2)
  const [first, second] = cards
  const skill = 'Skillful Companion (form) [utility]'
  assert.ok(addForm(second, skill, undefined, a, cards))
  assert.deepEqual(roster(a, cards).warnings, [[], []])
  assert.deepEqual(
    activeForms(a, second, cards).map((f) => f.name),
    [skill],
  )
  assert.ok(
    createSheetAPI()
      .calculate(sheet)
      .companions.every((c) => c.summonOptions.length),
  )
  first.details.Slot = '1'
  cards.reverse()
  syncRoster(a, cards)
  assert.equal(cards.length, 2)
  assert.deepEqual(roster(a, cards).warnings, [[], []])
  assert.equal(freeFormSlots(second, a, cards).missingDragon, false)
  second.hp = 10
  a.sp = 5
  assert.ok(summon(a, second, summonOptions(a, second, cards)[0].name, cards))
  first.features = []
  assert.equal(summonOptions(a, first, cards).length, 0)
  assert.match(roster(a, cards).warnings[1].join(' '), /Draconic Creature/)
})
