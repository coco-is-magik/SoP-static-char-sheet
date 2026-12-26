import test from 'node:test'
import assert from 'node:assert/strict'
import { add, actor, importSheet, stat } from '../src/model.ts'
import { createSheetAPI } from '../src/api/sheet.ts'
import { companionStats } from '../src/companions.ts'
import { newCard, summonOptions, syncRoster, roster, addForm, cohortJobs } from '../src/roster.ts'
import { activeForms } from '../src/companionForms.ts'
import { role } from '../src/retainers.ts'

function setup(sphere, level = 8) {
  const a = actor.parse({
    classes: [{ name: 'Incanter', level }],
    spheres: [{ name: sphere }],
    details: {
      'Leadership package': 'Cohort',
      'Faction package': 'Retainer',
      'Faction associated skill': 'Knowledge (local)',
    },
  })
  const cards = []
  const sync = () => syncRoster(a, cards)
  const learn = (name) => {
    const f = add(a, 'features', {
      name,
      sphere: a.spheres[0].id,
      category:
        sphere === 'Leadership'
          ? 'Combat talent'
          : sphere === 'Faction'
            ? 'Skill talent'
            : 'Magic talent',
    })
    sync()
    return a.features.find((row) => row.id === f)
  }
  sync()
  return {
    a,
    cards,
    c: cards[0],
    sync,
    learn,
    stats: (i = 0) => companionStats(a, cards[i], cards),
    report: () => roster(a, cards),
  }
}
const feat = (c, name, target) =>
  add(c, 'features', { name, category: 'Feat', choices: target ? { Target: target } : {} })
test('source grants reuse manual entries and suspend and restore the right extra card', () => {
  const { a, cards, c, sync, learn } = setup('Conjuration')
  const manual = newCard('Conjuration')
  cards[0] = manual
  sync()
  assert.equal(cards.length, 1)
  assert.notEqual(cards[0].id, c.id)
  const extra = learn('Extra Companion')
  const other = cards[1]
  other.name = 'Fox'
  other.hp = 3
  other.details.Form = 'Quadruped'
  sync()
  assert.equal(other.details.Slot, '2')
  extra.archived = true
  sync()
  assert.equal(other.details.Parked, 'yes')
  assert.ok(!manual.details.Parked)
  extra.archived = false
  sync()
  assert.equal(cards.length, 2)
  assert.equal(cards[1].name, 'Fox')
  assert.equal(cards[1].hp, 3)
  assert.ok(!other.details.Parked)
  a.spheres = []
  sync()
  assert.equal(other.details.Parked, 'yes')
  assert.ok(!manual.details.Parked)
})
test('CL chart, typed armor, paid assignment and feat targets apply once to the correct summon', () => {
  const { c, a, cards, stats, learn, sync } = setup('Conjuration')
  c.details.Form = 'Biped'
  let p = stats()
  assert.deepEqual([p.hd, p.bab, p.hp, p.ac, p.touch, p.flat, p.featSlots], [6, 6, 39, 16, 11, 15, 3])
  assert.deepEqual(p.saves, [6, 3, 5])
  assert.equal(p.attack, '2 slams +9 (1d4+3)')
  addForm(c, 'Quick Companion (form)')
  const armor = learn('Armored Companion (form)')
  const power = learn('Powerful Companion (form)')
  sync()
  assert.equal(c.features.length, 3)
  feat(c, 'Weapon Focus', 'Slams')
  feat(c, 'Improved Natural Attack', 'Slams')
  feat(c, 'Toughness')
  p = stats()
  assert.deepEqual(p.scores, [21, 17, 13, 7, 10, 11])
  assert.deepEqual([p.ac, p.flat, p.touch, p.hp], [22, 19, 13, 45])
  assert.equal(p.attack, '2 slams +12 (1d6+5)')
  learn('Extra Companion')
  cards[1].details.Form = 'Biped'
  addForm(cards[1], power.name, power.id)
  assert.equal(stats(1).scores[0], 16)
  armor.archived = true
  power.archived = true
  assert.equal(stats().ac, 18)
  assert.equal(stats().scores[0], 16)
  assert.equal(activeForms(a, c, cards).length, 1)
  armor.archived = false
  sync()
  assert.equal(stats().ac, 22)
  assert.equal(stats(1).ac, 16)
})
test('form choices, archetype changes and level scaling use the number of natural attacks', () => {
  const { c, stats, learn, a } = setup('Conjuration', 9)
  c.details.Form = 'Biped'
  assert.match(stats().attack, /slams \+10\/\+5/)
  c.details.Archetype = 'Beast'
  addForm(c, 'Bestial (form)')
  c.features.at(-1).choices.Option = 'Bite'
  addForm(c, 'Quick Companion (form)')
  let p = stats()
  assert.equal(p.naturalCount, 3)
  assert.ok(p.notes.includes('Multiattack'))
  assert.equal(p.scores[3], 2)
  assert.equal(p.scores[1], 17)
  delete c.details.Archetype
  assert.equal(stats().scores[1], 12)
  a.classes[0].level = 20
  assert.equal(stats().hd, 15)
  learn('Capable Companion (form)')
  assert.equal(stats().featSlots, 9)
})
test('Leadership separates recruitment pool, profession, enhancement, Squad and local feats', () => {
  const { a, c, cards, learn, stats, report } = setup('Leadership')
  assert.equal(report().cohortHD, 0)
  c.details.Form = 'Warrior'
  assert.equal(stats().hd, 4)
  const before = stat(a, 'Will')
  const squad = learn('Squad (cohort)')
  assert.equal(stats().hd, 6)
  feat(c, 'Iron Will')
  assert.equal(stats().saves[2], 7)
  assert.equal(stat(a, 'Will'), before)
  c.details['Enhancement 0'] = 'STR'
  c.details['Increase 4'] = 'STR'
  assert.equal(stats().scores[0], 19)
  c.details.Squad = 'yes'
  assert.match(stats().attack, /Troop 3d10 magic.*Batter/)
  learn('Greater Recruitment (cohort)')
  assert.deepEqual([cards.length, report().total, report().individual, report().cohortHD], [2, 16, 6, 6])
  cards[1].details.Form = 'Warrior'
  assert.equal(stats(1).saves[2], 5)
  assert.equal(stats(1).squad, false)
  c.nums['Cohort HD'] = 3
  assert.equal(report().cohortHD, 9)
  assert.equal(stats().scores[0], 16)
  squad.archived = true
  assert.doesNotMatch(stats().attack, /Troop/)
  assert.ok(!cohortJobs(a, c).includes('Mage'))
  learn('Magic Cohort')
  assert.ok(cohortJobs(a, c).includes('Mage'))
  const f = learn('Talented (cohort)')
  f.choices = { Cohort: c.id }
  const imported = importSheet({ version: 1, hero: a, companions: cards })
  assert.notEqual(imported.companions[0].id, c.id)
  assert.equal(imported.hero.features.at(-1).choices.Cohort, imported.companions[0].id)
})
test('retainer profession uses per-die HP, associated ranks, reserved skill feats and dabbler progression', () => {
  const { c, stats, learn } = setup('Faction')
  c.details.Form = 'Courier'
  let p = stats()
  assert.deepEqual([p.scale, p.hd, p.bab, p.hp, p.ac, p.featSlots], [5, 4, 3, 20, 12, 0])
  assert.deepEqual(p.saves, [1, 4, 2])
  c.details.Form = 'Expert'
  c.details.Specialty = 'DEX'
  assert.equal(stats().scores[1], 15)
  learn('Dabbler Retainer (retainer) [LotS]')
  c.details.Form = 'Magician'
  c.details.Magic = 'Spheres'
  p = stats()
  assert.deepEqual([p.hd, p.hp, p.featSlots], [6, 24, 1])
  assert.deepEqual(p.casting, { level: 3, max: 3 })
  learn('Dabbler Retainer (retainer) [LotS]')
  c.details.Greater = 'yes'
  assert.deepEqual(stats().casting, { level: 6, max: 3 })
})
test('Retainer Detail lowers only combatant HD, and only while using the last added combatant', () => {
  const { c, cards, report, learn, stats } = setup('Faction')
  learn('Armed Retainer (retainer)')
  c.details.Form = 'Warden'
  c.details.Role = '2'
  assert.equal(role(c, report().jobs).combatant, false)
  learn('Extra Faction Package')
  assert.equal(role(c, report().jobs).combatant, true)
  learn('Retainer Detail (retainer)')
  assert.equal(cards.length, 2)
  cards[1].details.Form = 'Warden'
  assert.equal(stats().hd, 6)
  cards[1].details.Role = '3'
  assert.deepEqual([stats().hd, stats(1).hd, stats().hp], [5, 5, 30])
  assert.equal(report().retainers.authorizations, 5)
  learn('Retainer Detail (retainer)')
  assert.equal(cards.length, 3)
  cards[2].details.Form = 'Courier'
  assert.deepEqual([stats().hd, stats(1).hd, stats(2).hd], [6, 6, 6])
  cards[2].details.Form = 'Warden'
  cards[2].details.Role = '2'
  assert.deepEqual([stats().hd, stats(1).hd, stats(2).hd], [5, 5, 5])
})
test('automation creates all three sources, persists a companion-only feat and expires its effect', () => {
  const api = createSheetAPI()
  const doc = api.create({
    classes: [{ name: 'Incanter', level: 8 }],
    spheres: ['Leadership', 'Faction', 'Conjuration'].map((name) => ({ name })),
    details: {
      'Leadership package': 'Cohort',
      'Faction package': 'Retainer',
      'Faction associated skill': 'Knowledge (local)',
    },
    features: [{ name: 'Extra Companion', sphere: 'Conjuration' }],
  })
  assert.deepEqual(
    doc.companions.map((c) => c.details.Source),
    ['Conjuration', 'Conjuration', 'Leadership', 'Faction'],
  )
  const [c, d] = doc.companions
  c.details.Form = d.details.Form = 'Biped'
  c.features = [{ name: 'Iron Will', category: 'Feat' }]
  c.conditions = [
    {
      name: 'Prayer',
      active: true,
      rounds: 1,
      modifiers: [{ target: 'Will', value: 3, type: 'Morale' }],
    },
  ]
  const before = api.calculate().hero.stats.Will
  api.load(doc)
  const p = api.calculate()
  assert.equal(p.companions[0].reference.saves[2], 10)
  assert.equal(p.companions[0].stats.Will, 10)
  assert.equal(p.companions[0].hitPoints.max, 39)
  assert.equal(p.companions[0].abilities.STR.score, 16)
  assert.equal(p.companions[1].reference.saves[2], 5)
  assert.equal(p.hero.stats.Will, before)
  api.advance(1)
  assert.equal(api.calculate().companions[0].reference.saves[2], 7)
})
test('Strange Bedfellows exchanges a race for a body and limits the free form picks', () => {
  const { c, learn, stats } = setup('Leadership')
  learn('Strange Bedfellows (Cohort) [Apoc]')
  Object.assign(c.details, { Form: 'Warrior', Kind: 'Exotic', Body: 'Quadruped' })
  assert.ok(!addForm(c, 'Battle Creature (form)'))
  addForm(c, 'Quick Companion (form)')
  assert.equal(stats().scores[1], 19)
  assert.match(stats().attack, /bite \+8/)
  assert.ok(!addForm(c, 'Fortified Companion (form)'))
  c.details.TradeFeat = 'yes'
  addForm(c, 'Fortified Companion (form)')
  assert.equal(stats().scores[2], 18)
  assert.equal(stats().featSlots, 2)
  learn('Friends In High Places (Cohort) [Apoc]')
  Object.assign(c.details, {
    Kind: 'Planar',
    Plane: 'Celestial',
    Benefit: 'Damage reduction',
    Second: 'Resistance',
  })
  assert.equal(stats().scores[2], 13)
  assert.equal(stats().featSlots, 3)
  assert.match(stats().notes.join(' '), /Celestial · DR 3\/evil · Acid, cold, electricity resistance 3/)
})
test('loss of feat slots suppresses bonuses until their source returns', () => {
  const { c, stats, a } = setup('Conjuration', 3)
  c.details.Form = 'Avian'
  feat(c, 'Dodge')
  feat(c, 'Iron Will')
  assert.equal(stats().feats.length, 2)
  a.classes[0].level = 1
  assert.equal(stats().feats.length, 1)
  const base = stats().saves[2]
  c.details.Archetype = 'Mindless'
  assert.equal(stats().feats.length, 0)
  const touch = stats().touch
  c.details.Archetype = ''
  assert.equal(stats().touch, touch + 1)
  addForm(c, 'Capable Companion (form)')
  assert.equal(stats().saves[2], base + 2)
  assert.equal(c.features.length, 3)
})

test('removing a purchased limb, healing prerequisite or duration option suspends dependent benefits', () => {
  const { a, c, learn, stats } = setup('Conjuration', 10)
  c.details.Form = 'Biped'
  const limbs = learn('Extra Limbs (form)')
  c.features.at(-1).choices.Option = 'Tail'
  addForm(c, 'Bestial (form)')
  c.features.at(-1).choices.Option = 'Sting'
  const healing = learn('Natural Aspect (form)')
  c.features.at(-1).choices.Option = 'Fast healing'
  learn('Regenerating Companion (form)')
  const lingering = learn('Lingering Companion (form)')
  assert.match(stats().attack, /sting/)
  assert.equal(stats().regenerating, true)
  assert.ok(summonOptions(a, c).some((m) => m.name === 'Extended'))
  for (const f of [limbs, healing, lingering]) f.archived = true
  assert.doesNotMatch(stats().attack, /sting/)
  assert.equal(stats().regenerating, false)
  assert.ok(!summonOptions(a, c).some((m) => m.name === 'Extended'))
  for (const f of [limbs, healing, lingering]) f.archived = false
  assert.match(stats().attack, /sting/)
  assert.equal(stats().regenerating, true)
})
