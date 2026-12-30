import { drawSheet } from '../src/pdf/layout.ts'
import actionReference from '../src/pdf/actionReference.json' with { type: 'json' }
import actionTimes from '../src/actionTimes.json' with { type: 'json' }
import classActions from '../src/classActions.json' with { type: 'json' }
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

test('every indexed activation has a printable rule for its original timing', () => {
  const rules = Object.entries(actionTimes)
  for (const [name, actions] of Object.entries(classActions))
    for (const [key, [, ...times]] of Object.entries(actions)) rules.push([name + '|' + key, times])
  for (const [key, times] of rules)
    for (const timing of times) {
      const detail = actionReference[key]?.[timing]
      assert.ok(detail?.trim(), key + ' ' + timing)
      assert.doesNotMatch(detail, /Check trigger and cost|Check activation/)
    }
  assert.deepEqual(classActions.Inquisitor.bane, ['', 'swift'])
  assert.deepEqual(classActions.Inquisitor['discern lies'], ['', 'immediate'])
  assert.deepEqual(classActions.Ninja['ki pool'], ['', 'swift'])
})

test('action reminders include actual triggers, costs and effects and keep character-specific details', () => {
  const data = report(
    importSheet({
      version: 1,
      hero: {
        name: 'Talia',
        classes: [{ name: 'Incanter', level: 5 }],
        spheres: [{ name: 'Protection' }, { name: 'Destruction' }],
        features: [
          { name: 'Reflection (succor)', category: 'Magic talent', sphere: 'Protection' },
          { name: 'Gale Blast (blast type, air)', category: 'Magic talent', sphere: 'Destruction' },
          { name: 'Practiced Interruption (combat)', category: 'Feat' },
          {
            name: 'Signal',
            category: 'Custom',
            choices: {
              Action: 'Swift',
              Cost: '2',
              Resource: 'SP',
              Range: '30 ft',
              Duration: '3 rounds',
            },
            notes: 'Flash twice',
          },
        ],
      },
    }),
    full,
  )
  const actions = rows(data, 'Combat actions')
  const find = (name, timing) => actions.find((r) => r.label.startsWith(name) && r.value === timing).text
  assert.match(
    find('Reflection', 'Immediate'),
    /before any attack or save.*1 SP.*sacrifice an aegis.*MSD.*redirect/,
  )
  assert.match(find('Aegis', 'Standard'), /1 SP.*1 hour\/CL.*deflection AC/)
  assert.match(find('Gale Blast', 'Free'), /trip maneuver.*Reflex.*CMB/)
  assert.match(find('Destructive Blast', 'Standard'), /ranged touch.*d6.*1 SP/)
  assert.match(find('Practiced Interruption', 'Move'), /martial focus.*ready an attack/)
  assert.match(find('Practiced Interruption', 'Swift'), /twice.*martial focus.*ready an attack/)
  assert.match(find('Signal', 'Swift'), /30 ft.*3 rounds.*2 SP.*Flash twice/)
  assert.doesNotMatch(JSON.stringify(actions), /Check trigger and cost/)
})

test('custom traditions gather grants, choices and marked purchases without duplicating later talents', () => {
  const sheet = importSheet({
    version: 1,
    hero: {
      name: 'Talia',
      classes: [
        { name: 'Conscript', level: 2 },
        { name: 'Incanter', level: 4 },
      ],
      details: {
        'Casting tradition': 'Custom',
        'Martial tradition': 'Custom',
        'Trade tradition': 'Custom',
        'Trade: Custom · Trade talent 1': 'Anthropologist',
        'Trade: Custom · Automatic skill': 'Body Control',
      },
      spheres: [
        {
          name: 'Barrage',
          origin: 'Tradition',
          grantSource: 'Custom',
          grantTradition: 'Martial tradition',
        },
        { name: 'Enhancement' },
      ],
      features: [
        { category: 'Drawback', name: 'Verbal Casting', source: 'General drawback' },
        { category: 'Drawback', name: 'Somatic Casting', source: 'General drawback' },
        { category: 'Boon', name: 'Easy Focus', source: 'Boon' },
        {
          category: 'Combat talent',
          name: 'Blitz Focus',
          sphere: 'Barrage',
          source: 'Martial tradition',
        },
        { category: 'Combat talent', name: 'Cone Of Death', sphere: 'Barrage', source: 'Level 3' },
        { category: 'Magic talent', name: 'Energize Body (enhance)', sphere: 'Enhancement' },
        { category: 'Magic talent', name: 'Retired', sphere: 'Enhancement', archived: true },
      ],
    },
  })
  const { hero } = sheet
  const key = 'Tradition pick: Magic ' + hero.features[5].id
  hero.details[key] = 'yes'
  const data = report(sheet, full)
  const tradition = (title) => rows(data, title + ' tradition · Custom').map((r) => r.label)
  assert.deepEqual(tradition('Martial'), ['Barrage sphere', 'Barrage · Blitz Focus'])
  assert.deepEqual(
    rows(data, 'Barrage sphere').map((r) => r.label),
    ['Combat', 'Cone Of Death'],
  )
  assert.match(
    tradition('Casting').join(' '),
    /Verbal Casting.*Somatic Casting.*Easy Focus.*Energize Body/,
  )
  assert.doesNotMatch(JSON.stringify(data.groups), /Retired|Tradition pick:/)
  assert.deepEqual(rows(data, 'Boons'), [])
  assert.deepEqual(
    rows(data, 'Enhancement sphere').map((r) => r.label),
    ['Magic'],
  )
  assert.match(tradition('Trade').join(' '), /Class skills.*Anthropologist.*Body Control/)
  assert.deepEqual(rows(data, 'Body Control sphere'), [])
  assert.ok(
    data.groups.filter((g) => g.title.endsWith('tradition · Custom')).every((g) => g.keepTogether),
  )
  delete hero.details[key]
  assert.match(JSON.stringify(rows(report(sheet, full), 'Enhancement sphere')), /Energize Body/)
})

// Exercise the real column packer without the browser's embedded font files.
// Deterministic line breaks make the pagination assertions independent of fonts.
function draw(data) {
  const pages = []
  drawSheet(
    {
      doc: { getPageCount: () => pages.length, getPages: () => pages },
      newPage() {
        this.page = []
        pages.push(this.page)
      },
      measure: () => 10,
      wrap: (s) => s.split('\n'),
      text(s) {
        if (s) this.page.push(s)
      },
      title(x, y, label, aside) {
        this.page.push(label)
        if (aside) this.page.push(aside)
      },
      picture() {},
      star() {},
      rule() {},
      box() {},
      url() {},
    },
    data,
  )
  return pages
}
const lines = (prefix, n) => Array.from({ length: n }, (_, i) => ({ label: prefix + ' ' + i }))

test('overview references follow the final layout, including multiple pages of additional skills', () => {
  const data = report(
    importSheet({
      version: 1,
      hero: {
        name: 'Talia',
        skills: lines('Skill', 100).map((r) => ({ name: r.label, ability: 'DEX' })),
      },
    }),
    full,
  )
  const pages = draw({ ...data, quick: [{ title: 'Attacks', rows: lines('Attack', 35) }] })
  const dest = (name) => pages.findIndex((p) => p.includes(name)) + 1
  assert.equal(dest('More skills'), 2)
  assert.ok(dest('Attack 34') > 2)
  const next = pages.findIndex((p, i) => i > 0 && p.includes('Attacks')) + 1
  assert.ok(pages[0].includes('Additional skills on page 2.'))
  assert.ok(pages[0].includes('Continued on page ' + next + '.'))
  assert.equal(pages[1].filter((s) => s === 'More on page 3').length, 1)
  assert.ok(pages[2].includes('From page 2'))
})

test('cards stay together over column and page breaks even with duplicate names and oversized notes', () => {
  const data = report(
    importSheet({ version: 1, hero: { name: 'Talia' }, companions: [{ name: 'Ember' }] }),
    full,
  )
  assert.equal(data.groups.find((g) => g.title === 'Ember').keepTogether, true)
  const card = (id, size) => ({
    title: 'Ember',
    keepTogether: true,
    rows: [{ label: id + ' HP' }, ...lines(id, size), { label: id + ' feats' }],
  })
  const pages = draw({
    ...data,
    quick: [],
    groups: [
      { title: 'Inventory', rows: lines('Bag', 39) },
      card('A', 28),
      card('B', 42),
      {
        ...card('C', 9),
        rows: [
          ...card('C', 9).rows,
          {
            label: 'Notes',
            text: lines('Story', 150)
              .map((r) => r.label)
              .join('\n'),
          },
        ],
      },
      card('D', 15),
    ],
  })
  for (const id of ['A', 'B', 'C', 'D']) {
    const page = pages.find((p) => p.includes(id + ' HP'))
    assert.ok(page.includes(id + ' feats'), id)
  }
  assert.equal(pages.flat().filter((s) => s.startsWith('Story ')).length, 150)
  assert.ok(pages.flat().includes('Story 149'))
  assert.ok(pages.flat().some((s) => s.startsWith('More on page ')))
})
