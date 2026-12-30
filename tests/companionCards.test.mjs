import {
  archetypeState,
  archetypeReason,
  baseFormReason,
  toggleArchetype,
} from '../src/companionArchetypes.ts'
import { acquisitions } from '../src/acquisitions.ts'
import { archetypeTrades, conflict } from '../src/roster.ts'
import { skillRanks } from '../src/training.ts'
import { skillfulChoices } from '../src/rules.ts'
import { combatActions } from '../src/combatActions.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { add, actor, importSheet, stat, earned, spent } from '../src/model.ts'
import { cardPrerequisite, cardFeatUrl, browseCardFeats } from '../src/companionCatalog.ts'
import { companionTitles, featUrls, requiresFeat } from '../src/featCatalog.ts'
import { trainingActor } from '../src/cardTraining.ts'
import { classSkillBonus, rankBudget, tradeReport } from '../src/rules.ts'
import { component, hitPoints, skillAbility, skillTotal } from '../src/model.ts'
import { createSheetAPI } from '../src/api/sheet.ts'
import { companionStats } from '../src/companions.ts'
import {
  newCard,
  summon,
  summonOptions,
  syncRoster,
  roster,
  addForm,
  cohortJobs,
} from '../src/roster.ts'
import { activeForms } from '../src/companionForms.ts'
import { role } from '../src/retainers.ts'
import { preset } from '../src/presets.ts'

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

test('Dazzler twice uses companion modifiers across all four skills and restores the first pick', () => {
  const { c, stats } = setup('Conjuration')
  Object.assign(c.details, {
    Form: 'Biped',
    Archetype: 'Guileful Companion [LotS]',
    'Trade tradition': 'Custom',
  })
  const view = () => trainingActor(c, stats().training)
  const pick = (label, value) => {
    const slot = tradeReport(view()).choices.find((s) => s.label === label)
    assert.ok(slot.options.includes(value))
    c.details[slot.key] = value
    return slot.key
  }
  const skill = (name) => c.skills.find((s) => s.name === name)
  const ability = (name) => skillAbility(view(), skill(name)).ability
  c.scores[1].mod = 4
  c.scores[3].mod = 1
  c.scores[5].mod = 5
  pick('Trade talent 1', 'Dazzler')
  pick('Dazzler skill', 'Fly')
  assert.equal(ability('Fly'), 'CHA')
  assert.equal(ability('Stealth'), 'DEX')
  const knowledge = 'Knowledge (Nobility)'
  assert.equal(ability(knowledge), 'INT')
  const second = pick('Trade talent 2', 'Dazzler')
  const names = ['Bluff', 'Fly', knowledge, 'Stealth']
  for (const name of names) assert.equal(ability(name), 'CHA')
  c.scores[1].mod = 6
  for (const name of names) assert.equal(ability(name), 'DEX')
  assert.equal(skillTotal(view(), skill(knowledge)), 6)
  assert.equal(skill(knowledge).ability, 'INT')
  assert.equal(ability('Knowledge (Arcana)'), 'INT')
  c.scores[3].mod = 7
  assert.equal(ability(knowledge), 'INT')
  delete c.details[second]
  c.scores[1].mod = 4
  assert.equal(ability('Fly'), 'CHA')
  assert.equal(ability('Stealth'), 'DEX')
})

test('Guileful companion repairs empty legacy skills and keeps paid ranks independent', () => {
  const { a, c, sync, stats } = setup('Conjuration')
  c.details.Form = 'Biped'
  c.skills = []
  sync()
  const view = () => trainingActor(c, stats().training)
  const heal = c.skills.find((s) => s.name === 'Heal')
  assert.ok(heal)
  assert.equal(classSkillBonus(view(), 'Climb'), 3)
  Object.assign(c.details, {
    Archetype: 'Guileful Companion [LotS]',
    'Trade tradition': 'Custom',
  })
  const choose = (label, name) => {
    const slot = tradeReport(view()).choices.find((s) => s.label === label)
    assert.ok(slot.options.includes(name))
    c.details[slot.key] = name
  }
  choose('Trade talent 1', 'Anthropologist')
  choose('Trade talent 2', 'Archaeologist')
  choose('Automatic skill', 'Body Control')
  const swap = tradeReport(view()).swaps[0]
  assert.ok(swap.options.includes('Heal'))
  assert.equal(classSkillBonus(view(), swap.label), 4)
  c.details[swap.key] = 'Heal'
  heal.ranks = 2
  sync()
  assert.equal(skillTotal(view(), heal), 5)
  assert.equal(classSkillBonus(view(), swap.label), 3)
  assert.equal(rankBudget(view(), -2).left, stats().training.hd - 2)
  assert.equal(a.skills.find((s) => s.name === 'Heal').ranks, 0)
  const label = 'Body Control · Control bonus talent'
  choose(label, 'Circle Dodge (clarity, control)')
  const row = () => tradeReport(view()).training.find((r) => r.sphere === 'Body Control')
  assert.equal(row().bonuses[0].name, 'Circle Dodge (clarity, control)')
  const slot = row().choices.find((s) => s.label === label)
  assert.ok(!slot.options.includes('Decrease Mass (control) [utility]'))
  c.details[slot.key] = 'Breath Control [utility]'
  assert.equal(row().bonuses.length, 0)
})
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
test('Leadership profession drives cohort dice, HP and practitioner DC without healing', () => {
  const { c, stats, learn } = setup('Leadership')
  c.hp = 7
  c.details['Practitioner ability'] = 'STR'
  for (const [job, die, hp, ability, mod] of [
    ['Warrior', 10, 26, 'CON', 1],
    ['Student', 6, 18, 'INT', 3],
    ['Thief', 8, 22, 'INT', 0],
    ['Woodsman', 10, 26, 'WIS', 0],
  ]) {
    c.details.Form = job
    const p = stats()
    const view = trainingActor(c, p.training)
    assert.equal(p.hp, hp)
    assert.equal(view.classes[0].hd, 'd' + die)
    assert.equal(hitPoints(view).max, hp)
    assert.equal(p.training.cohort.practitioner, ability)
    assert.equal(component(view, 'Talent save DC', 'PAM'), mod)
    assert.equal(stat(view, 'Talent save DC'), 12 + mod)
  }
  c.details.Form = 'Warrior'
  c.details['Increase 4'] = 'CON'
  assert.equal(stats().hp, 30)
  assert.equal(stat(trainingActor(c, stats().training), 'Talent save DC'), 14)
  c.nums['Cohort HD'] = 3
  assert.equal(stats().hp, 19)
  assert.equal(stat(trainingActor(c, stats().training), 'Talent save DC'), 12)
  learn('Magic Cohort')
  for (const name of ['Mage', 'Acolyte', 'Pact-bound']) {
    c.details.Form = name
    assert.equal(stats().training.cohort.practitioner, '')
    assert.equal(stats().hp, 13)
  }
  assert.equal(c.hp, 7)
  assert.equal(c.details['Practitioner ability'], 'STR')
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

test('the Companion feat list recognizes multiple tags and sourcebook suffixes', () => {
  assert.equal(companionTitles.length, 14)
  assert.ok(companionTitles.includes('Hungry (Combat, Companion)'))
  assert.ok(companionTitles.includes('Spell Channel (Companion) [Apoc]'))
  assert.match(featUrls['Armory (Companion)'], /companion-feats#toc/)
  assert.match(requiresFeat('Variable Size (Companion)'), /Altered Size/)
})

test('Decrease from a Small base, temporary suppression and losing the form recalculate local size and attacks', () => {
  const { c, stats } = setup('Conjuration')
  c.details.Form = 'Biped'
  c.details.Size = 'Small'
  const title = 'Variable Size (Companion)'
  assert.ok(!stats().companionOptions.includes(title))
  addForm(c, 'Altered Size (form)')
  const change = c.features.at(-1)
  change.choices.Option = 'Decrease'
  const tiny = stats()
  assert.deepEqual([tiny.size, ...tiny.scores.slice(0, 2), tiny.touch], ['Tiny', 12, 16, 15])
  assert.match(tiny.attack, /1d2\+1/)
  assert.ok(tiny.companionOptions.includes(title))
  const id = feat(c, title)
  assert.ok(!stats().companionOptions.includes(title))
  c.details.SuppressSize = 'yes'
  assert.equal(stats().size, 'Small')
  assert.match(stats().attack, /1d3\+2/)
  c.details.SuppressSize = ''
  assert.equal(stats().size, 'Tiny')
  change.archived = true
  assert.deepEqual(stats().inactiveFeats, [id])
  assert.equal(stats().size, 'Small')
  change.archived = false
  assert.equal(stats().size, 'Tiny')
})

test('caster-paid Companion feats follow the selected summon through copying without changing the caster', () => {
  const { a, c, cards, learn, stats } = setup('Conjuration')
  learn('Extra Companion')
  c.details.Form = cards[1].details.Form = 'Biped'
  const name = 'Companion Concentration (Companion)'
  const before = stat(a, 'Will')
  add(a, 'features', {
    name,
    category: 'Feat',
    choices: { Companion: c.id },
    modifiers: [{ target: 'Will', value: 3, type: 'Morale' }],
  })
  const duplicate = a.features.at(-1)
  add(a, 'features', { ...duplicate, id: undefined })
  assert.deepEqual(stats().casterFeats, [name])
  assert.deepEqual(stats().feats, [])
  assert.ok(!stats().companionOptions.includes(name))
  assert.ok(stats(1).companionOptions.includes(name))
  assert.equal(stats().saves[2], stats(1).saves[2] + 3)
  assert.equal(stat(a, 'Will'), before)
  const copy = importSheet({ version: 1, hero: a, companions: cards })
  assert.notEqual(copy.companions[0].id, c.id)
  assert.equal(copy.hero.features.at(-1).choices.Companion, copy.companions[0].id)
  assert.deepEqual(companionStats(copy.hero, copy.companions[0], copy.companions).casterFeats, [name])
})

test('Armory scales with caster CL while Variable Armaments requires six companion HD', () => {
  const { a, c, stats } = setup('Conjuration', 6)
  c.details.Form = 'Biped'
  addForm(c, 'Battle Creature (form)')
  const armory = 'Armory (Companion)',
    variable = 'Variable Armaments (Companion)'
  assert.ok(stats().companionOptions.includes(armory))
  assert.ok(!stats().companionOptions.includes(variable))
  feat(c, armory)
  assert.equal(stats().extraWeapons.length, 2)
  a.classes[0].level = 8
  assert.equal(stats().extraWeapons.length, 3)
  assert.ok(stats().companionOptions.includes(variable))
})

function allowance(c, p, name) {
  const projection = trainingActor(c, p.training)
  const b = projection.budgets.find((b) => b.name === name)
  return [earned(projection, b), spent(projection, b.id)]
}
test('repeated talent feats use local budgets and pause when Magical Companion is lost', () => {
  const { a, c, stats, sync } = setup('Conjuration')
  c.details.Form = 'Biped'
  addForm(c, 'Magical Companion (form)')
  const magic = c.features.at(-1)
  const one = feat(c, 'Extra Magic Talent')
  feat(c, 'Extra Combat Talent')
  const two = feat(c, 'Extra Magic Talent')
  sync()
  assert.equal(stats().training.casting, false)
  assert.equal(stats().casting.level, 3)
  assert.deepEqual(allowance(c, stats(), 'Magic talents'), [2, 0])
  assert.deepEqual(allowance(c, stats(), 'Combat talents'), [1, 0])
  assert.deepEqual(allowance(c, stats(), 'Feats'), [3, 3])
  add(c, 'spheres', { name: 'Divination', origin: 'Magic' })
  assert.deepEqual(allowance(c, stats(), 'Magic talents'), [2, 1])
  assert.equal(c.classes.length, 0)
  assert.equal(a.spheres.length, 1)
  assert.equal(a.features.length, 0)
  magic.archived = true
  assert.deepEqual(stats().inactiveFeats, [one, two])
  assert.deepEqual(allowance(c, stats(), 'Magic talents'), [0, 1])
  magic.archived = false
  assert.deepEqual(allowance(c, stats(), 'Magic talents'), [2, 1])
})

test('Basic Magic Training opens a tradition, then Advanced Magic Training uses the card HD', () => {
  const { c, stats } = setup('Conjuration')
  c.details.Form = 'Biped'
  feat(c, 'Basic Magic Training')
  assert.deepEqual(stats().casting, { level: 1, max: 1 })
  assert.equal(stats().training.casting, true)
  assert.equal(stats().training.Magic, 1)
  feat(c, 'Advanced Magic Training')
  feat(c, 'Extra Spell Points')
  assert.deepEqual(stats().casting, { level: 3, max: 3 })
  assert.equal(stats().training.Magic, 1)
})

test('a cohort swaps racial choices, profession training and casting without touching the owner', () => {
  const { a, c, stats, learn } = setup('Leadership')
  c.details.Form = 'Warrior'
  c.details.Race = 'Human'
  assert.match(stats().racialSummary, /Choose/)
  c.details.Racial = 'STR'
  assert.deepEqual(stats().scores, [18, 12, 13, 9, 10, 11])
  const human = stats().featSlots
  c.ancestry = preset('Human', 'STR')
  c.details.Race = 'Dwarf'
  assert.deepEqual(stats().scores, [16, 12, 15, 9, 12, 9])
  assert.equal(stats().featSlots, human - 1)
  delete c.ancestry
  c.details['Martial tradition'] = 'Custom'
  assert.deepEqual(allowance(c, stats(), 'Combat talents'), [6, 0])
  learn('Magic Cohort')
  c.details.Race = ''
  c.details.Form = 'Mage'
  assert.equal(stats().training.ability, 'INT')
  assert.deepEqual(stats().casting, { level: 3, max: 9 })
  c.details['Casting tradition'] = 'Custom'
  add(c, 'features', { name: 'Verbal Casting', source: 'General drawback', category: 'Drawback' })
  assert.equal(stats().casting.max, 11)
  assert.deepEqual(allowance(c, stats(), 'Magic talents'), [5, 0])
  assert.deepEqual(allowance(c, stats(), 'Combat talents'), [0, 0])
  assert.ok(!a.details['Casting tradition'])
})

test('profession scores replace the built-in human bonus once and reinstate it on return to Human', () => {
  const { c, stats } = setup('Faction')
  c.details.Form = 'Courier'
  const human = stats()
  c.details.Race = 'Halfling'
  assert.deepEqual(stats().scores, [8, 12, 10, 12, 13, 14])
  assert.equal(stats().size, 'Small')
  assert.equal(stats().training.trade, true)
  assert.deepEqual(allowance(c, stats(), 'Feats'), [0, 0])
  c.details.Race = 'Human'
  assert.deepEqual(stats().scores, human.scores)
  assert.doesNotMatch(stats().racialSummary, /Choose/)
  c.details.Form = 'Expert'
  c.details.Specialty = 'DEX'
  c.details.Race = 'Halfling'
  assert.equal(stats().scores[1], 15)
})

test('card search covers Pathfinder combat, monster, general and sphere options and filters cohort crafting', () => {
  const find = (q, cohort = false) => browseCardFeats('', q, cohort).flatMap((g) => g.names)
  assert.ok(find('point blank shot').includes('Point-Blank Shot'))
  assert.ok(find('combat patrol').includes('Combat Patrol'))
  assert.ok(find('animal affinity').includes('Animal Affinity'))
  assert.ok(find('craft wand').includes('Craft Wand'))
  assert.ok(!find('craft wand', true).includes('Craft Wand'))
  assert.ok(find('extra magic talent').includes('Extra Magic Talent'))
  assert.ok(find('divination').includes('Tabulated Mind'))
  assert.ok(!find('variable size').includes('Variable Size (Companion)'))
  assert.equal(cardPrerequisite('Precise Shot'), 'Point-Blank Shot')
  assert.equal(
    cardFeatUrl('Flyby Attack'),
    'https://www.aonprd.com/FeatDisplay.aspx?ItemName=Flyby%20Attack',
  )
  assert.equal(browseCardFeats('Monster', '', false)[0].names.length, 27)
  assert.ok(!Object.hasOwn(featUrls, 'Combat Patrol'))
})

test('a drawback bonus can be added to a full card and loses its free slot when unlinked', () => {
  const { c, stats, sync } = setup('Conjuration')
  c.details.Form = 'Biped'
  addForm(c, 'Magical Companion (form)')
  feat(c, 'Extra Magic Talent')
  feat(c, 'Extra Magic Talent')
  feat(c, 'Extra Combat Talent')
  const sphere = add(c, 'spheres', { name: 'Divination', origin: 'Magic' })
  add(c, 'spheres', { name: 'War', origin: 'Magic' })
  const drawbackId = add(c, 'features', {
    name: 'Combat Vision',
    source: 'Sphere drawback',
    category: 'Drawback',
    sphere,
  })
  const bonus = 'Eyes Of Battle (Dual Sphere) [Alienist HB]'
  const id = add(c, 'features', { name: bonus, category: 'Feat', drawbackId })
  sync()
  assert.deepEqual(stats().drawbackFeats, [id])
  assert.ok(stats().feats.includes(bonus))
  assert.deepEqual(allowance(c, stats(), 'Feats'), [3, 3])
  delete c.features.at(-1).drawbackId
  assert.deepEqual(stats().inactiveFeats, [id])
  assert.ok(!stats().feats.includes(bonus))
  assert.deepEqual(allowance(c, stats(), 'Feats'), [3, 4])
})

test('Mage reserves Magical Companion without consuming the Beast form in either order', () => {
  for (const first of ['Magical Companion (form)', 'Altered Size (form)']) {
    const { c, stats, report } = setup('Conjuration')
    Object.assign(c.details, { Form: 'Biped', Archetype: 'Mage', ExtraArchetypes: 'Beast' })
    const other =
      first === 'Magical Companion (form)' ? 'Altered Size (form)' : 'Magical Companion (form)'
    assert.ok(addForm(c, first))
    assert.ok(addForm(c, other))
    const size = c.features.find((f) => f.name === 'Altered Size (form)')
    size.choices.Option = 'Decrease'
    assert.equal(stats().size, 'Small')
    assert.deepEqual(stats().scores.slice(0, 2), [14, 14])
    assert.equal(stats().inactiveForms[size.id], undefined)
    assert.deepEqual(report().warnings[0], [])
    assert.ok(!addForm(c, 'Altered Size (form)'))
    c.details.ExtraArchetypes = ''
    assert.match(stats().inactiveForms[size.id], /Mage reserves/)
    assert.equal(stats().size, 'Medium')
    assert.ok(!stats().sizeSummary)
    c.details.ExtraArchetypes = 'Beast'
    assert.equal(stats().size, 'Small')
    size.choices.Option = 'Increase'
    assert.equal(stats().size, 'Large')
    assert.deepEqual(stats().scores.slice(0, 2), [18, 10])
  }
})

test('changing to Mage keeps a previous size direction when a purchase covers it', () => {
  const { c, stats, learn, report } = setup('Conjuration')
  c.details.Form = 'Biped'
  const id = addForm(c, 'Altered Size (form)')
  c.features[0].choices.Option = 'Decrease'
  c.details.Archetype = 'Mage'
  assert.match(stats().inactiveForms[id], /Mage/)
  assert.ok(addForm(c, 'Magical Companion (form)'))
  assert.equal(stats().size, 'Medium')
  const paid = learn('Altered Size (form)')
  assert.equal(c.features.length, 2)
  assert.equal(c.features[0].choices.Purchase, paid.id)
  assert.equal(stats().size, 'Small')
  assert.deepEqual(report().warnings[0], [])
})

test('archiving, deleting and relearning a purchased size pick preserves the recipient choice', () => {
  const { a, c, cards, stats, learn, report } = setup('Conjuration')
  c.details.Form = 'Biped'
  const f = learn('Altered Size (form)')
  const row = c.features[0]
  assert.match(stats().sizeNotes[row.id], /Increase or Decrease/)
  row.choices.Option = 'Increase'
  assert.equal(stats().size, 'Large')
  f.archived = true
  assert.match(stats().inactiveForms[row.id], /archived/)
  assert.equal(stats().size, 'Medium')
  f.archived = false
  assert.equal(stats().size, 'Large')
  a.features.splice(a.features.indexOf(f), 1)
  assert.match(stats().inactiveForms[row.id], /missing/)
  const replacement = learn('Altered Size (form)')
  assert.equal(row.choices.Purchase, replacement.id)
  assert.equal(c.features.length, 1)
  assert.equal(stats().size, 'Large')
  assert.deepEqual(report().warnings[0], [])
  learn('Extra Companion')
  c.name = 'Pebble'
  const other = cards[1]
  other.details.Form = 'Biped'
  const second = addForm(other, replacement.name, replacement.id)
  other.features[0].choices.Option = 'Decrease'
  assert.match(stats(1).inactiveForms[second], /assigned to Pebble/)
  assert.equal(stats(1).size, 'Medium')
  row.archived = true
  assert.equal(stats(1).size, 'Small')
  assert.equal(stats().size, 'Medium')
})

test('Greater Altered Size explains unmet prerequisites, bounds and temporary suppression', () => {
  const { a, c, stats, learn } = setup('Conjuration', 15)
  c.details.Form = 'Biped'
  const paid = learn('Greater Altered Size (form)')
  const greater = c.features.find((f) => f.choices.Purchase === paid.id)
  assert.match(stats().inactiveForms[greater.id], /active Altered Size/)
  addForm(c, 'Altered Size (form)')
  c.features.at(-1).choices.Option = 'Increase'
  assert.equal(stats().size, 'Large')
  assert.match(stats().sizeNotes[greater.id], /Huge/)
  learn('Altered Size (form)')
  c.features.at(-1).choices.Option = 'Increase'
  assert.equal(stats().size, 'Gargantuan')
  a.classes[0].level = 14
  assert.match(stats().inactiveForms[greater.id], /caster level 15.*14/)
  assert.equal(stats().size, 'Huge')
  a.classes[0].level = 15
  feat(c, 'Variable Size (Companion)')
  c.details.SuppressSize = 'yes'
  assert.equal(stats().size, 'Medium')
  assert.match(stats().sizeNotes[greater.id], /Variable Size/)
  c.details.SuppressSize = ''
  assert.equal(stats().size, 'Gargantuan')
})

test('the static reference names the blocked size pick and Variable Size prerequisite', () => {
  const api = createSheetAPI()
  const party = api.create({
    name: 'Rin',
    classes: [{ name: 'Incanter', level: 6 }],
    spheres: [{ name: 'Conjuration' }],
  })
  const c = party.companions[0]
  Object.assign(c.details, { Form: 'Biped', Archetype: 'Mage' })
  c.features.push(
    { category: 'Companion talent', name: 'Altered Size (form)', choices: { Option: 'Decrease' } },
    { category: 'Feat', name: 'Variable Size (Companion)' },
  )
  const saved = api.load(party)
  const [size, variable] = saved.companions[0].features
  const { reference } = api.calculate().companions[0]
  assert.match(reference.inactiveForms[size.id], /Mage/)
  assert.match(reference.inactiveFeatReasons[variable.id], /active Altered Size/)
  assert.equal(reference.size, 'Medium')
})

test('Small summons can stack decreases, and only Greater Altered Size reaches Fine', () => {
  const { c, learn, stats } = setup('Conjuration', 15)
  Object.assign(c.details, { Form: 'Biped', Size: 'Small' })
  addForm(c, 'Altered Size (form)')
  c.features.at(-1).choices.Option = 'Decrease'
  learn('Altered Size (form)')
  c.features.at(-1).choices.Option = 'Decrease'
  assert.equal(stats().size, 'Diminutive')
  learn('Altered Size (form)')
  const third = c.features.at(-1)
  third.choices.Option = 'Decrease'
  assert.equal(stats().size, 'Diminutive')
  assert.match(stats().sizeNotes[third.id], /stops at Diminutive/)
  learn('Greater Altered Size (form)')
  assert.equal(stats().size, 'Fine')
  assert.deepEqual(stats().scores.slice(0, 2), [8, 20])
})

test('Bound Creature is permanent while independent summons remain available', () => {
  const a = actor.parse({
    classes: [{ name: 'Incanter', level: 6 }],
    details: { 'Casting tradition': 'Wild-Born' },
    sp: 5,
  })
  const cards = []
  syncRoster(a, cards)
  const c = cards[0]
  c.details.Form = 'Biped'
  c.hp = 10
  c.details.Summoned = 'Day'
  c.nums.DayRounds = 50
  syncRoster(a, cards)
  assert.equal(c.details.Bound, 'yes')
  assert.equal(c.details.Summoned, undefined)
  assert.equal(c.nums.DayRounds, undefined)
  assert.deepEqual(summonOptions(a, c), [])
  assert.equal(summon(a, c, 'Concentration'), false)
  assert.equal(a.sp, 5)
  const actions = () => combatActions(a).filter((x) => /^(Summon|Dismiss) companion$/.test(x.name))
  assert.equal(actions().length, 0)
  const sphere = add(a, 'spheres', {
    name: 'Conjuration',
    origin: 'Granted',
    grantSource: 'Bound Creature',
  })
  add(a, 'features', { sphere, name: 'Extra Companion', category: 'Magic talent' })
  syncRoster(a, cards)
  assert.equal(cards.length, 2)
  assert.equal(actions().length, 2)
  assert.deepEqual(summonOptions(a, c), [])
  cards[1].details.Form = 'Biped'
  cards[1].hp = 10
  assert.ok(summon(a, cards[1], 'Concentration'))
  assert.equal(a.sp, 4)
  const other = setup('Conjuration')
  other.a.details['Casting tradition'] = 'Wild-Born'
  other.sync()
  assert.ok(summonOptions(other.a, other.c).length)
  assert.equal(other.cards[1].details.Bound, 'yes')
  other.learn('Extra Companion')
  assert.equal(other.cards[1].details.Bound, 'yes')
  assert.ok(summonOptions(other.a, other.cards[2]).length)
  other.a.details['Casting tradition'] = 'Custom'
  other.sync()
  assert.ok(!other.cards.some((x) => x.details.Bound))
})

test('Martial bound creature uses its own practitioner and bonus Battle Creature pick', () => {
  const a = actor.parse({
    classes: [{ name: 'Incanter', level: 8 }],
    details: { 'Casting tradition': 'Wild-Born' },
  })
  const cards = []
  syncRoster(a, cards)
  const c = cards[0]
  Object.assign(c.details, { Form: 'Biped', Archetype: 'Martial Companion' })
  const stats = () => companionStats(a, c, cards)
  const profile = () => stats().training
  const view = () => trainingActor(c, profile())
  assert.ok(stats().naturalCount > 0)
  assert.equal(profile().Combat, Math.floor(stats().hd / 2))
  assert.ok(!stats().notes.some((n) => /Evasion|Multiattack|Devotion/i.test(n)))
  for (const [i, n] of ['INT', 'WIS', 'CHA'].entries()) {
    c.details.Practitioner = n
    c.scores[i + 3].mod = 3 + i
    assert.equal(component(view(), 'Talent save DC', 'PAM'), 3 + i)
    assert.equal(stat(view(), 'Talent save DC'), 13 + i + Math.floor(profile().bab / 2))
  }
  c.details.Battle = 'yes'
  assert.equal(stats().naturalCount, 0)
  assert.ok(stats().battle)
  assert.equal(stats().bonusForms[0].name, 'Battle Creature (form)')
  assert.equal(activeForms(a, c).filter((f) => f.name === 'Battle Creature (form)').length, 1)
  assert.deepEqual(stats().weapons, ['Dagger'])
  assert.match(stats().attack, /Dagger/)
  assert.ok(stats().companionOptions.includes('Armory (Companion)'))
  c.details.Weapon = ''
  assert.equal(stats().attack, '')
  c.details.Weapon = 'Morningstar'
  assert.match(stats().attack, /Morningstar/)
  assert.equal(c.features.length, 0)
  assert.equal(profile().martial, false)
  assert.ok(addForm(c, 'Battle Creature (form)'))
  assert.equal(profile().martial, true)
  assert.equal(stats().fighterLevel, stats().hd)
  assert.ok(!addForm(c, 'Battle Creature (form)', 'paid'))
  c.details.Battle = ''
  assert.equal(profile().martial, false)
  assert.ok(stats().naturalCount > 0)
})

test('size and disabled feats affect the same skill calculations as the card', () => {
  const { a, c, stats } = setup('Conjuration', 4)
  c.details.Form = 'Biped'
  const view = () => trainingActor(c, stats().training)
  const skill = (n) => c.skills.find((s) => s.name === n)
  const trained = (n) => skillTotal(view(), skill(n))
  const dex = (n) => trained(n) - stats().training.skills.modifiers[1]
  assert.equal(dex('Fly'), 0)
  addForm(c, 'Altered Size (form)')
  c.features[0].choices.Option = 'Decrease'
  assert.equal(dex('Fly'), 2)
  assert.equal(dex('Stealth'), 4)
  add(c, 'conditions', {
    name: 'Shrink',
    active: true,
    modifiers: [{ type: 'Size', target: 'Size', value: -1 }],
  })
  assert.equal(stats().size, 'Tiny')
  assert.equal(dex('Stealth'), 8)
  assert.equal(dex('Fly'), 4)
  add(c, 'features', { category: 'Feat', name: 'Iron Will' })
  const id = add(c, 'features', { category: 'Feat', name: 'Alertness' })
  const perception = () => trained('Perception') - stats().training.skills.modifiers[4]
  assert.equal(perception(), 2)
  a.classes[0].level = 1
  assert.ok(stats().inactiveFeats.includes(id))
  assert.equal(perception(), 0)
  a.classes[0].level = 4
  assert.equal(perception(), 2)
})

test('Camouflaged and Crafting Creature grant free Stealth ranks, a conditional bonus and class skills', () => {
  const { a, c, stats, learn, cards } = setup('Conjuration')
  c.details.Form = 'Biped'
  const view = () => trainingActor(c, stats().training)
  const s = c.skills.find((s) => s.name === 'Stealth')
  assert.ok(addForm(c, 'Camouflaged Companion (form)'))
  const hd = stats().hd
  const total = () => skillTotal(view(), s)
  const base = hd + 3 + stats().training.skills.modifiers[1]
  assert.equal(total(), base + 1 + Math.floor(hd / 2))
  assert.equal(skillRanks(view(), 'Stealth').total, hd)
  assert.equal(rankBudget(view(), 0).spent, 0)
  s.ranks = 1
  assert.equal(skillRanks(view(), 'Stealth').excess, 1)
  c.details.Camouflage = 'off'
  assert.equal(total(), base)
  learn('Crafting Creature (form)')
  for (const n of ['Craft', 'Profession', 'Craft (metal)', 'Profession (farmer)'])
    assert.equal(classSkillBonus(view(), n), 3)
  assert.equal(classSkillBonus(view(), 'Perform (sing)'), 0)
  c.scores[1].mod = 7
  const api = createSheetAPI().calculate({ version: 1, hero: a, companions: cards }).companions[0]
  assert.equal(api.abilities.DEX.mod, 7)
  assert.equal(api.skills.find((s) => s.name === 'Stealth').total, hd + 10)
  c.features[0].archived = true
  assert.equal(skillRanks(view(), 'Stealth').total, 1)
})

test('Skillful choices exclude current class skills and each other and survive form loss', () => {
  const { c, stats } = setup('Conjuration')
  c.details.Form = 'Biped'
  const view = () => trainingActor(c, stats().training)
  const choices = () => skillfulChoices(view())
  assert.ok(addForm(c, 'Skillful Companion (form) [utility]'))
  assert.equal(choices().length, 3)
  assert.ok(!choices()[0].options.includes('Stealth'))
  for (const [i, n] of ['Heal', 'Bluff', 'Acrobatics'].entries()) {
    assert.ok(choices()[i].options.includes(n))
    c.details[choices()[i].key] = n
    assert.equal(classSkillBonus(view(), n), 3)
    assert.ok(!choices()[(i + 1) % 3].options.includes(n))
  }
  c.features[0].archived = true
  assert.equal(choices().length, 0)
  assert.equal(classSkillBonus(view(), 'Heal'), 0)
  c.features[0].archived = false
  assert.equal(classSkillBonus(view(), 'Heal'), 3)
})

test('Martial, Guileful and Mage cannot trade the same abilities twice', () => {
  const { c, stats, report } = setup('Conjuration')
  const guile = 'Guileful Companion [LotS]'
  Object.assign(c.details, { Form: 'Biped', Archetype: 'Martial Companion', Battle: 'yes' })
  assert.ok(conflict(c, guile))
  c.details.Battle = ''
  assert.ok(!conflict(c, guile))
  Object.assign(c.details, { ExtraArchetypes: guile, Exchange: 'Attacks' })
  assert.equal(archetypeTrades(c).canTradeSpecial, false)
  assert.equal(archetypeTrades(c).canBattle, false)
  assert.ok(!archetypeTrades(c).issue)
  c.details.Battle = 'yes'
  assert.match(report().warnings[0].join(' '), /Only one archetype/)
  assert.equal(stats().battle, false)
  Object.assign(c.details, { ExtraArchetypes: 'Mage', Implement: 'yes' })
  assert.equal(stats().battle, false)
  assert.equal(archetypeTrades(c).implement, false)
  c.details.Implement = ''
  assert.equal(stats().battle, true)
  assert.equal(archetypeTrades(c).canImplement, false)
})

test('Warrior is limited to Bipeds and saved invalid archetypes do not grant a martial tradition', () => {
  const { a, c, stats, report } = setup('Conjuration')
  Object.assign(c.details, {
    Form: 'Quadruped',
    Archetype: 'Warrior',
    'Martial tradition': 'Knightly Arts',
  })
  const view = () => trainingActor(c, stats().training)
  assert.match(report().warnings[0].join(' '), /Warrior requires Biped.*Quadruped/)
  assert.equal(stats().battleForms, 0)
  assert.match(stats().attack, /bite/i)
  assert.equal(stats().training.martial, false)
  assert.equal(baseFormReason(c, 'Biped'), '')
  c.hp = 5
  a.sp = 8
  assert.equal(summon(a, c, 'Concentration'), false)
  assert.equal(a.sp, 8)
  c.details.Form = 'Biped'
  assert.equal(stats().battleForms, 2)
  assert.equal(stats().naturalCount, 0)
  assert.equal(stats().training.martial, true)
  assert.equal(stats().fighterLevel, stats().hd)
  assert.match(baseFormReason(c, 'Quadruped'), /Warrior/)
  assert.ok(acquisitions(view()).some((f) => f.name === 'Knightly Training'))
  assert.ok(!acquisitions(a).some((f) => f.name === 'Knightly Training'))
  toggleArchetype(c, 'Warrior')
  assert.ok(!acquisitions(view()).some((f) => f.name === 'Knightly Training'))
  assert.equal(c.details['Martial tradition'], 'Knightly Arts')
})
test('every exclusive archetype pair is explained in both directions, with no stacked benefits', () => {
  const { c, stats, report } = setup('Conjuration')
  const martial = 'Martial Companion',
    guile = 'Guileful Companion [LotS]'
  const pairs = [
    ['Warrior', martial],
    ['Warrior', guile],
    ['Mage', 'Mindless'],
    ['Beast', 'Puppet'],
    ['Beast', 'Mindless'],
    ['Unwilling [Apoc]', 'Puppet'],
  ]
  for (const pair of pairs) {
    for (const [first, second] of [pair, [...pair].reverse()]) {
      Object.assign(c.details, { Form: 'Biped', Archetype: first, ExtraArchetypes: '' })
      const reason = archetypeReason(c, second)
      assert.ok(reason.includes(first) && reason.includes(second), reason)
      toggleArchetype(c, second)
      assert.deepEqual(archetypeState(c).selected, [first])
      const normal = stats()
      c.details.ExtraArchetypes = second
      assert.ok(report().warnings[0].some((s) => s.includes(reason)))
      assert.deepEqual(archetypeState(c).active, [first])
      const saved = stats()
      assert.equal(saved.hd, normal.hd)
      assert.equal(saved.battleForms, normal.battleForms)
      assert.equal(saved.training.Combat, normal.training.Combat)
      assert.equal(saved.training.trade, normal.training.trade)
      assert.equal(saved.featSlots, normal.featSlots)
      toggleArchetype(c, first)
      assert.deepEqual(archetypeState(c).active, [second])
    }
  }
})
test('attack exchanges explain the owners and ignore stale hidden selections when re-enabled', () => {
  const { c, stats, report } = setup('Conjuration')
  Object.assign(c.details, { Form: 'Biped', Archetype: 'Mage', Implement: 'yes', Battle: 'yes' })
  assert.match(archetypeReason(c, 'Warrior'), /Mage.*Implement Bearer/)
  toggleArchetype(c, 'Martial Companion')
  assert.equal(c.details.Battle, '')
  assert.equal(archetypeTrades(c).implement, true)
  c.details.Battle = 'yes'
  const text = report().warnings[0].join(' ')
  assert.match(text, /Mage.*Implement Bearer.*Martial Companion.*Battle Creature/)
  assert.ok(!text.includes('Incompatible archetypes'))
  assert.equal(stats().battleForms, 0)
  assert.ok(stats().naturalCount > 0)
  c.details.Implement = ''
  assert.equal(stats().battleForms, 1)
  assert.equal(archetypeTrades(c).issue, '')
})
test('archetype reasons name only the actual blocker and allow the Mindless bonus feat exception', () => {
  const { c, stats } = setup('Conjuration')
  Object.assign(c.details, { Form: 'Orb', Archetype: 'Aquatic' })
  assert.match(archetypeState(c).issues[0], /Aquatic.*20 ft.*Orb.*5 ft/)
  Object.assign(c.details, { Form: 'Biped', Archetype: 'Mindless', ExtraArchetypes: 'Familiar' })
  assert.ok(addForm(c, 'Capable Companion (form)'))
  assert.equal(stats().featSlots, 1)
  assert.ok(!addForm(c, 'Skillful Companion (form) [utility]'))
  const id = add(c, 'features', { name: 'Sage Companion (form)', category: 'Companion talent' })
  const reason = stats().inactiveForms[id]
  assert.match(reason, /Mindless.*Intelligence/)
  assert.doesNotMatch(reason, /Familiar/)
})

test('the API keeps an invalid saved archetype editable, names its conflict and blocks summons until repaired', () => {
  const api = createSheetAPI()
  const hero = {
    name: 'Caster',
    classes: [{ name: 'Incanter', level: 6 }],
    spheres: [{ name: 'Conjuration' }],
  }
  const details = {
    Source: 'Conjuration',
    Form: 'Biped',
    Archetype: 'Martial Companion',
    ExtraArchetypes: 'Warrior',
    'Martial tradition': 'Custom',
  }
  api.load({ version: 1, hero, companions: [{ name: 'Guard', details }] })
  const read = () => api.calculate().companions[0]
  const invalid = read()
  assert.match(invalid.reference.archetypes.inactive.Warrior, /Martial Companion.*Multiattack/)
  assert.equal(invalid.reference.training.martial, false)
  assert.equal(invalid.reference.battleForms, 0)
  assert.equal(invalid.summonOptions.length, 0)
  const saved = api.get()
  assert.equal(saved.companions[0].details.ExtraArchetypes, 'Warrior')
  saved.companions[0].details.Archetype = ''
  api.load(saved)
  assert.equal(read().reference.battleForms, 2)
  assert.equal(read().reference.training.martial, true)
  assert.ok(read().summonOptions.length)
  assert.equal(api.get().companions[0].details['Martial tradition'], 'Custom')
})
