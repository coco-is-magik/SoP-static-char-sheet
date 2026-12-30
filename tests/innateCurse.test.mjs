import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reactive } from 'vue'
import { actor, add, stat, skillTotal, knownLanguages, movement, importSheet } from '../src/model.ts'
import { innateCurse } from '../src/innateCurse.ts'
import { curseNames, spellMilestones } from '../src/curseData.ts'
import { castingChoices } from '../src/progression.ts'
import { combatActions } from '../src/combatActions.ts'
import { attacks } from '../src/play.ts'
import { senses } from '../src/traits.ts'
import { forbidden } from '../src/oaths.ts'
import { createSheetAPI } from '../src/api/sheet.ts'
import { report } from '../src/pdf/report.ts'
const drawback = (curse, options = {}) => ({
  category: 'Drawback',
  name: 'Innate Curse [Apoc]',
  source: 'General drawback',
  choices: { 'Oracle curse': curse, ...options },
})
const mastery = { category: 'Feat', name: 'Curse Mastery (Drawback) [Apoc]' }
function caster(curse, extra = []) {
  return reactive(
    actor.parse({
      name: 'Dawn',
      classes: [{ name: 'Incanter', level: 6 }],
      nums: { Speed: 30 },
      features: [drawback(curse), ...extra],
    }),
  )
}
const skill = (a, n) =>
  skillTotal(
    a,
    a.skills.find((s) => s.name === n),
  )
test('all published oracle curses have independent hindrances, links and gated benefit milestones', () => {
  assert.equal(curseNames.length, 41)
  const a = caster('Haunted', [mastery])
  a.overrides.MSB = 17
  for (const [i, name] of curseNames.entries()) {
    a.features[0].choices['Oracle curse'] = name
    a.features[1].archived = true
    const base = innateCurse(a)
    assert.ok(base.hindrance && !base.hindrance.includes('{'), name)
    assert.ok(base.url.endsWith('_' + i))
    assert.equal(base.spellPoints, 0)
    assert.deepEqual(base.benefits, [])
    a.features[1].archived = false
    const result = innateCurse(a)
    assert.equal(result.mastery, true)
    assert.deepEqual(result.spellLevels, spellMilestones(name))
    assert.ok(!result.benefits.some((b) => b.text.includes('{')), name)
    assert.ok(result.spellPoints || result.benefits.length, name)
    assert.ok(Number.isFinite(stat(a, 'Spell points')), name)
  }
})
test('a drawback feat boon uses MSB and only one spell point per spell-granting level', () => {
  const a = caster('Haunted', [
    { name: 'Verbal Casting', category: 'Drawback' },
    { name: 'Drawback Feat', category: 'Boon', choices: { Feat: 'Curse Mastery' } },
  ])
  const retrieve = () => combatActions(a).find((r) => r.name === 'Retrieve a stored item')
  assert.equal(retrieve().type, 'Standard')
  assert.equal(stat(a, 'Spell points'), 8)
  a.overrides.MSB = 15
  assert.equal(stat(a, 'Spell points'), 10)
  a.features[1].archived = true
  assert.equal(innateCurse(a).mastery, false)
  assert.equal(innateCurse(a).spellPoints, 0)
  a.features[0].archived = true
  assert.equal(innateCurse(a), undefined)
  assert.equal(retrieve().type, 'Move')
  a.features[0].archived = false
  a.features[0].choices['Oracle curse'] = ''
  assert.equal(castingChoices(a).boon, 0)
  assert.match(innateCurse(a).issue, /Choose/)
})
test('penalties, typed modifiers, adjusted skills and class skills change with the selected curse', () => {
  const a = caster('Possessed')
  const set = (name) => (a.features[0].choices['Oracle curse'] = name)
  assert.equal(stat(a, 'Concentration'), 4)
  assert.match(combatActions(a).find((r) => r.name === 'Concentrate').note, /provokes/)
  set('Shattered Psyche')
  assert.equal(skill(a, 'Spellcraft'), -2)
  assert.equal(skill(a, 'Perception'), -2)
  set('Wasting')
  assert.equal(skill(a, 'Bluff'), -4)
  assert.equal(skill(a, 'Intimidate'), 0)
  set('Hive')
  assert.equal(skill(a, 'Ride'), -4)
  assert.equal(stat(a, 'Concentration'), 6)
  set('Demonic')
  const dip = a.skills.find((s) => s.name === 'Diplomacy')
  dip.classSkill = true
  dip.ranks = 1
  assert.equal(skill(a, 'Diplomacy'), 1)
  add(a, 'features', mastery)
  a.features[0].choices['Class skill'] = 'Bluff'
  a.skills.find((s) => s.name === 'Bluff').ranks = 1
  assert.equal(skill(a, 'Bluff'), 6)
  set('Acursed')
  add(a, 'conditions', {
    name: 'Inspire',
    modifiers: [
      { target: 'Initiative', value: 3, type: 'Morale' },
      { target: 'MSB', value: 3, type: 'Morale' },
    ],
  })
  assert.equal(stat(a, 'Initiative'), 0)
  assert.equal(innateCurse(a).msb, 6)
  assert.equal(skill(a, 'Diplomacy'), 4)
  set('Pranked')
  assert.equal(stat(a, 'Initiative'), -1)
  set('Powerless Prophecy')
  assert.equal(stat(a, 'Initiative'), 7)
  set('Infested')
  a.overrides.MSB = 12
  assert.equal(innateCurse(a).spellPoints, 1)
  a.overrides.MSB = 13
  assert.equal(innateCurse(a).spellPoints, 2)
})
test('vision, language, weapon and movement changes restore cleanly on replacement', () => {
  const a = caster('Lame')
  const c = a.features[0].choices
  assert.equal(movement(a, 'Speed'), 20)
  a.nums.Speed = 20
  assert.equal(movement(a, 'Speed'), 15)
  c['Oracle curse'] = 'Deep One'
  assert.equal(movement(a, 'Swim'), 0)
  add(a, 'features', mastery)
  assert.equal(movement(a, 'Swim'), 15)
  assert.equal(stat(a, 'Armor class'), 11)
  assert.equal(stat(a, 'Touch'), 10)
  a.nums.Swim = 30
  assert.equal(movement(a, 'Swim'), 40)
  c['Oracle curse'] = 'Clouded Vision'
  assert.match(senses(a), /60 ft/)
  c['Oracle curse'] = 'Tongues'
  c['Combat language'] = 'Aklo'
  c['Second language'] = 'Infernal'
  assert.deepEqual(knownLanguages(a), ['Aklo', 'Infernal'])
  a.features[1].archived = true
  assert.deepEqual(knownLanguages(a), [])
  assert.equal(innateCurse(a).fields.length, 1)
  add(a, 'items', { name: 'Dagger', slot: 'Weapon', category: 'Weapon', stats: { Damage: '1d4' } })
  add(a, 'spheres', { name: 'Destruction' })
  const normal = attacks(a)
  c['Oracle curse'] = 'Blackened'
  const penalized = attacks(a)
  assert.equal(parseInt(penalized[0].detail), parseInt(normal[0].detail) - 4)
  assert.equal(penalized[1].detail, normal[1].detail)
  a.overrides.MSB = 10
  assert.equal(parseInt(attacks(a)[0].detail), parseInt(normal[0].detail) - 4)
  a.features[1].archived = false
  assert.equal(parseInt(attacks(a)[0].detail), parseInt(normal[0].detail) - 2)
  a.features[1].archived = true
  assert.equal(parseInt(attacks(a)[0].detail), parseInt(normal[0].detail) - 4)
})
test('preset, duplicate Black Magic curses, imposed drawbacks, old free text, API and PDF', () => {
  const hero = {
    name: 'Dawn',
    classes: [{ name: 'Incanter', level: 5 }],
    details: { 'Casting tradition': 'Corrupted Apostle [Cata. HB]', 'Innate Curse': 'Possessed' },
  }
  const input = { version: 1, hero }
  const result = createSheetAPI().calculate(input).hero
  assert.equal(result.innateCurse.name, 'Possessed')
  assert.equal(result.stats.Concentration, 3)
  assert.match(
    JSON.stringify(report(importSheet(input), { notes: false, companions: false })),
    /Maintaining a spell/,
  )
  const a = caster('hAuNted')
  assert.equal(innateCurse(a).name, 'Haunted')
  a.classes[0].name = 'Hedgewitch'
  a.classes[0].choices = { 'Path 1': 'Black Magic', 'Oracle Curse': 'Haunted' }
  assert.equal(innateCurse(a).active, false)
  assert.ok(!innateCurse(a).options.includes('Haunted'))
  a.features[0].choices['Oracle curse'] = 'custom'
  assert.match(innateCurse(a).issue, /Review/)
  assert.equal(a.features[0].choices['Oracle curse'], 'custom')
  const b = caster('Pranked')
  add(b, 'features', {
    category: 'Drawback',
    name: 'Oathbound Casting [DbH]',
    choices: { Oath: forbidden, Severance: 'Casting Blockage', Detail: 'Innate Curse [Apoc]' },
  })
  b.details['Innate Curse'] = 'Possessed'
  assert.equal(innateCurse(b).origin, 'Casting Blockage')
  assert.equal(stat(b, 'Concentration'), 4)
  assert.equal(stat(b, 'Initiative'), 0)
})
test('Wrecker affects held weapons and shields without rewriting inventory, while granted bites use size and MSB', () => {
  const a = caster('Wrecker')
  add(a, 'items', {
    name: 'Longsword',
    category: 'Weapon',
    slot: 'Weapon',
    stats: { Type: 'One-Handed', Damage: '1d8', Critical: '19-20/×2' },
  })
  add(a, 'items', { name: 'Heavy steel shield', category: 'Shield', slot: 'Shield', stats: { AC: '2' } })
  const gear = JSON.stringify(a.items)
  assert.match(attacks(a)[0].detail, /1d8-2 · 20\/×2 · Broken/)
  assert.equal(stat(a, 'Armor class'), 11)
  a.features[0].choices['Oracle curse'] = 'Wolfscarred Face'
  assert.equal(stat(a, 'Armor class'), 12)
  assert.match(attacks(a)[0].detail, /1d8 · 19-20\/×2/)
  assert.equal(attacks(a).length, 1)
  add(a, 'features', mastery)
  const bite = () => attacks(a).find((x) => x.name === 'Bite').detail
  assert.match(bite(), /1d6/)
  a.overrides.MSB = 15
  assert.match(bite(), /2d6/)
  a.details.Size = 'Small'
  assert.match(bite(), /1d8/)
  a.features[0].choices['Oracle curse'] = 'Hunger'
  assert.match(bite(), /1d6.*Secondary.*Grab.*Blood drain/)
  assert.equal(JSON.stringify(a.items), gear)
})
test('a casting companion uses its own curse and spell points, independently of the hero', () => {
  const api = createSheetAPI()
  const input = {
    version: 1,
    hero: {
      name: 'Caster',
      classes: [{ name: 'Incanter', level: 8 }],
      spheres: [{ name: 'Conjuration' }],
    },
    companions: [
      {
        name: 'Ash',
        details: { Source: 'Conjuration', Form: 'Biped', Archetype: 'Mage' },
        features: [drawback('Haunted'), mastery],
      },
    ],
  }
  const result = api.calculate(input)
  assert.equal(result.hero.innateCurse, null)
  const card = result.companions[0]
  assert.equal(card.innateCurse.msb, card.reference.hd)
  assert.equal(card.innateCurse.spellPoints, 2)
  input.companions[0].features.pop()
  assert.equal(card.reference.casting.max - api.calculate(input).companions[0].reference.casting.max, 2)
})

test('Innate Curse applies the hindrance at high MSB without borrowing class progression', () => {
  const a = caster('Deaf')
  a.overrides.MSB = 15
  assert.equal(stat(a, 'Initiative'), -4)
  assert.equal(innateCurse(a).mode, 'Hindrance only')
  assert.deepEqual(innateCurse(a).senses, ['Deafened'])
  assert.match(innateCurse(a).hindrance, /20%/)
  a.features[0].choices['Oracle curse'] = 'Lycanthropy'
  assert.deepEqual(innateCurse(a).fields, [])
  add(a, 'features', mastery)
  assert.equal(innateCurse(a).fields[0].key, 'Animal')
  a.features[0].choices['Oracle curse'] = 'Deaf'
  assert.equal(innateCurse(a).mode, 'Curse Mastery')
  assert.equal(stat(a, 'Initiative'), 0)
  assert.doesNotMatch(innateCurse(a).hindrance, /20%/)
  a.overrides.MSB = 5
  assert.equal(stat(a, 'Initiative'), -2)
  a.features[1].archived = true
  assert.equal(stat(a, 'Initiative'), -4)
})

test('a Black Magic class curse, drawback and the feat remain three separate choices', () => {
  const sheet = createSheetAPI()
  const hero = {
    name: 'Vera',
    classes: [
      {
        name: 'Hedgewitch',
        level: 10,
        choices: { 'Path 1': 'Black Magic', 'Path 2': 'Combat', 'Oracle Curse': 'Haunted' },
      },
    ],
    overrides: { MSB: 15 },
    features: [drawback('Blackened')],
  }
  const calculate = () => sheet.calculate({ version: 1, hero }).hero
  const base = calculate()
  assert.equal(base.hedgewitch.curse, 'Haunted')
  assert.equal(base.hedgewitch.sp, 3)
  assert.equal(base.innateCurse.name, 'Blackened')
  assert.equal(base.innateCurse.spellPoints, 0)
  assert.equal(base.innateCurse.weaponPenalty, -4)
  assert.equal(
    base.acquisitions.some((x) => x.name === 'Blackened'),
    false,
  )
  hero.features.push(mastery)
  const mastered = calculate()
  assert.equal(mastered.hedgewitch.sp, 3)
  assert.equal(mastered.innateCurse.spellPoints, 4)
  assert.equal(mastered.stats['Spell points'], base.stats['Spell points'] + 4)
  hero.features.shift()
  const regular = calculate()
  assert.equal(regular.innateCurse, null)
  assert.equal(regular.hedgewitch.sp, 3)
})

test('a preset must have its own eligible hindrance for Curse Mastery', () => {
  const a = caster('Haunted')
  a.details['Casting tradition'] = 'Corrupted Apostle [Cata. HB]'
  const eligible = () =>
    castingChoices(a)
      .featOptions()
      .some((f) => f.name === 'Curse Mastery')
  assert.equal(innateCurse(a).active, false)
  assert.equal(eligible(), false)
  a.details['Innate Curse'] = 'Deaf'
  assert.equal(eligible(), true)
  assert.equal(innateCurse(a).name, 'Deaf')
  add(a, 'features', { category: 'Oracle curse', name: 'Deaf' })
  assert.equal(innateCurse(a).active, false)
  assert.equal(eligible(), false)
})
