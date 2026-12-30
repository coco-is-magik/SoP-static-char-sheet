import { test } from 'node:test'
import assert from 'node:assert/strict'
import { importSheet, signed } from '../src/model.ts'
import { createSheetAPI } from '../src/api/sheet.ts'
import { report } from '../src/pdf/report.ts'

const full = { notes: true, companions: true }
const rows = (data, title) => [...data.quick, ...data.groups].find((g) => g.title === title)?.rows ?? []

test('the printable sheet uses live totals, sphere ranks, overrides and effective inventory weights', () => {
  const input = {
    version: 1,
    hero: {
      name: 'Juniper',
      classes: [{ name: 'Incanter', level: 5 }],
      abilities: { DEX: 14, INT: 18 },
      overrides: { Reflex: 9 },
      hp: 12,
      sp: 4,
      conditions: [
        { name: 'Ward', rounds: 2, modifiers: [{ target: 'Armor class', type: 'Armor', value: 4 }] },
        { name: 'Expired', rounds: 0 },
      ],
      spheres: [{ name: 'Leadership' }, { name: 'Destruction' }],
      details: { 'Leadership package': 'Cohort' },
      skills: [
        { name: 'Diplomacy', ability: 'CHA' },
        { name: 'Spellcraft', ability: 'INT', ranks: 2, override: 19 },
      ],
      containers: [{ name: 'Bag', factor: 0.5 }],
      items: [{ name: 'Gold bar', weight: 4, value: 25, qty: 2, container: 'Bag' }],
      nums: { Gold: 10 },
    },
  }
  const data = report(importSheet(input), full)
  const { hero } = createSheetAPI().calculate(input)
  assert.equal(data.level, 5)
  assert.equal(Object.fromEntries(data.vitals)['Hit points'], '12 / ' + hero.hitPoints.max)
  assert.equal(Object.fromEntries(data.defense)['Armor class'], String(hero.stats['Armor class']))
  assert.equal(Object.fromEntries(data.defense).Reflex, '+9')
  assert.equal(Object.fromEntries(data.magic)['Spell points'], '4 / ' + hero.stats['Spell points'])
  assert.equal(data.skills[0].free, 5)
  assert.equal(data.skills[0].total, signed(hero.skills[0].total))
  assert.equal(data.skills[1].total, '+19')
  assert.equal(data.skills[1].manual, true)
  assert.deepEqual(
    rows(data, 'Active effects').map((e) => e.label),
    ['Ward'],
  )
  assert.equal(rows(data, 'Attacks')[0].text, hero.attacks[0].detail)
  assert.match(rows(data, 'Inventory')[0].value, /4 lb\s+\/\s+50 gp/)
  assert.equal(rows(data, 'Wealth & load')[0].value, '60 gp')
})

test('note and companion options also cover derived actions, links, nested rows and images', () => {
  const input = {
    version: 1,
    hero: {
      name: 'Ash',
      notes: [{ name: 'PRIVATE title', notes: 'PRIVATE journal' }],
      history: [{ name: 'Arrival', notes: 'PRIVATE history' }],
      details: { 'Movement notes': 'PRIVATE route' },
      conditions: [{ name: 'Veil', notes: 'PRIVATE effect' }],
      spheres: [{ name: 'Light', notes: 'PRIVATE sphere' }],
      features: [
        {
          name: 'Lantern',
          sphere: 'Light',
          choices: { Action: 'Swift' },
          notes: 'PRIVATE ability',
          wiki: 'https://example.org/light',
        },
        { name: 'Old gift', category: 'Feat', archived: true },
        { name: 'Skill Focus', category: 'Feat', skillId: 'Perception', wiki: 'javascript:alert(1)' },
      ],
      items: [{ name: 'Ring', notes: 'PRIVATE inscription' }],
      attacks: [{ name: 'Bow', notes: 'PRIVATE attack' }],
    },
    companions: [
      {
        name: 'Briar',
        portrait: 'data:image/png;base64,AA==',
        notes: [{ name: 'PRIVATE familiar' }],
        details: { Attack: 'Bite +3' },
      },
      { name: 'Retired', details: { Parked: 'yes' } },
    ],
  }
  const data = report(importSheet(input), full)
  assert.equal(
    rows(data, 'Light sphere').find((r) => r.label === 'Lantern').url,
    'https://example.org/light',
  )
  assert.match(rows(data, 'Feats')[0].label, /Perception/)
  assert.match(rows(data, 'Combat actions').find((r) => r.label === 'Lantern').text, /PRIVATE ability/)
  assert.doesNotMatch(JSON.stringify(data), /javascript:|Old gift|Retired/)
  const withoutNotes = report(importSheet(input), { ...full, notes: false })
  assert.doesNotMatch(JSON.stringify(withoutNotes), /PRIVATE/)
  assert.equal(rows(withoutNotes, 'Briar')[0].portrait, input.companions[0].portrait)
  assert.match(JSON.stringify(withoutNotes), /Bite \+3/)
  assert.doesNotMatch(JSON.stringify(withoutNotes), /CMD 0/)
  const solo = JSON.stringify(report(importSheet(input), { ...full, companions: false }))
  assert.doesNotMatch(solo, /Briar|data:image|Bite/)
  assert.match(solo, /PRIVATE journal/)
})

test('generated companion stats and feats stay on their card and incomplete cards omit placeholder stats', () => {
  const input = {
    version: 1,
    hero: {
      name: 'Lumen',
      classes: [{ name: 'Incanter', level: 8 }],
      spheres: [{ name: 'Conjuration' }],
    },
    companions: [
      {
        name: 'Frost',
        hp: 12,
        details: { Source: 'Conjuration', Form: 'Quadruped' },
        features: [{ category: 'Feat', name: 'Iron Will' }],
      },
      { name: 'Mist', details: { Source: 'Conjuration' } },
    ],
  }
  const data = report(importSheet(input), full)
  const p = createSheetAPI().calculate(input).companions[0].reference
  assert.ok(p.hd > 0)
  assert.ok(
    rows(data, 'Frost').some((r) => r.label === 'HP 12 / ' + p.hp && r.text.includes('AC ' + p.ac)),
  )
  assert.ok(
    rows(data, 'Frost').some(
      (r) => r.label === 'Saves' && r.value.includes('Will ' + signed(p.saves[2])),
    ),
  )
  assert.match(JSON.stringify(rows(data, 'Frost')), /Iron Will/)
  assert.doesNotMatch(JSON.stringify(rows(data, 'Feats')), /Iron Will/)
  assert.equal(rows(data, 'Mist').length, 1)
  assert.equal(rows(data, 'Mist')[0].text, 'Awaiting setup')
})
