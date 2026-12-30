import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actor, stat, skillTotal, movement, hitPoints, importSheet } from '../src/model.ts'
import { castingChoices } from '../src/progression.ts'
import { hands } from '../src/hands.ts'
import { alignment, forbidden, customOath, oathList, severances, permanent } from '../src/oaths.ts'
import { adjustStrain, strainStatus, oathboundCasting } from '../src/strain.ts'
import { report } from '../src/pdf/report.ts'
import { createSheetAPI } from '../src/api/sheet.ts'
const row = (Severance) => ({
  name: 'Oathbound Casting [DbH]',
  category: 'Drawback',
  source: 'General drawback',
  choices: { Oath: forbidden, Severance },
})
const make = (name, fields = {}) => actor.parse({ features: [row(name)], ...fields })
test('all published oaths resolve printed credits including tiers and custom codes', () => {
  const a = make('')
  const c = a.features[0].choices
  const credit = () => [castingChoices(a).boon, castingChoices(a).spell]
  assert.equal(new Set(oathList.map((o) => o[0])).size, 23)
  for (const [name, points] of oathList) {
    c.Oath = name
    assert.deepEqual(credit(), [points, points], name)
  }
  for (c.Oath of ['Oath against Artifice', 'Oath of Ritual']) {
    for (c.Tier of ['1', '2', '3']) assert.deepEqual(credit(), [+c.Tier, +c.Tier])
  }
  a.classes = actor.parse({ classes: [{ name: 'Incanter', level: 5 }] }).classes
  c.Sacrifice = 'yes'
  const hp = hitPoints(a).max
  c.Tier = '1'
  assert.equal(hitPoints(a).max, hp - 5)
  c.Oath = customOath
  assert.deepEqual(credit(), [0, 0])
  c.Code = 'Code'
  c.Points = '3'
  assert.deepEqual(credit(), [3, 3])
})
test('each severance has a published tier, one permanent effect and no duplicate credits', () => {
  const a = make('', { features: [row(''), row('Cognitive Block')] })
  assert.equal([...severances.values()].filter((s) => s.points === 2).length, 21)
  assert.equal([...severances.values()].filter((s) => s.points === 4).length, 8)
  for (const [name, s] of severances) {
    a.features[0].choices.Severance = name
    assert.equal(castingChoices(a).boon, s.points)
    assert.equal(castingChoices(a).spell, s.points)
    assert.equal(oathboundCasting(a).severance.name, name)
    assert.equal(stat(a, 'Concentration'), name === 'Cognitive Block' ? -10 : 0)
  }
  a.features[0].archived = true
  assert.equal(stat(a, 'Concentration'), -10)
  a.features[1].choices.Oath = 'Oath of Secrecy'
  assert.equal(stat(a, 'Concentration'), 0)
  assert.equal(permanent(a), undefined)
})
test('strain uses the chosen live abilities, per-incident thresholds, edge, and lasting insanity', () => {
  const a = make('Cognitive Block', {
    classes: [{ name: 'Incanter', level: 9 }],
    strain: { abilities: ['WIS', 'INT'], abilityDamage: 6 },
  })
  a.scores[4].temp = 6
  assert.deepEqual(strainStatus(a), {
    damage: 0,
    score: 20,
    edge: 10,
    threshold: 4,
    atEdge: false,
    insanity: false,
    rest: 3,
  })
  assert.equal(adjustStrain(a, 3), undefined)
  assert.equal(adjustStrain(a, 4), 'Lesser')
  assert.equal(adjustStrain(a, 3), undefined)
  assert.equal(strainStatus(a).atEdge, true)
  assert.equal(adjustStrain(a, 4), 'Greater')
  adjustStrain(a, 6)
  adjustStrain(a, -30)
  assert.equal(a.strain.damage, 0)
  assert.ok(strainStatus(a).insanity)
  assert.equal(stat(a, 'Concentration'), stat(a, 'MSB') - 10)
  assert.doesNotMatch(oathboundCasting(a).severance.effect, /read/i)
  a.strain.abilityDamage = 14
  assert.equal(strainStatus(a).threshold, 0)
  assert.equal(adjustStrain(a, 1), 'Lesser')
  assert.equal(actor.safeParse({ strain: { abilities: ['WIS', 'WIS'] } }).success, false)
})
test('severance penalties affect the right checks, defenses, movement and gear without altering bases', () => {
  const a = make('Death Wish', {
    nums: { Speed: 30, Fly: 60 },
    details: { Alignment: 'LG' },
    conditions: [
      { name: 'Song', active: true, modifiers: [{ target: 'Will', value: 5, type: 'Morale' }] },
    ],
  })
  const c = a.features[0].choices
  const skill = (name) =>
    skillTotal(
      a,
      a.skills.find((s) => s.name === name),
    )
  assert.deepEqual(
    ['Armor class', 'Flat-footed', 'Touch', 'CMD', 'Reflex', 'Will'].map((k) => stat(a, k)),
    [0, 0, 0, 0, -4, 1],
  )
  c.Severance = 'Dead Senses'
  assert.deepEqual(
    [stat(a, 'Fortitude'), stat(a, 'Reflex'), stat(a, 'Initiative'), skill('Acrobatics')],
    [-2, -2, -2, -2],
  )
  c.Severance = 'Lethargic Surrender'
  assert.deepEqual([stat(a, 'Will'), stat(a, 'Initiative')], [2, -2])
  c.Severance = 'Halted Movements'
  assert.deepEqual(
    ['Speed', 'Armored', 'Fly'].map((k) => movement(a, k)),
    [15, 10, 30],
  )
  c.Severance = 'Paranoia'
  assert.deepEqual(['Bluff', 'Sense Motive', 'Diplomacy', 'Acrobatics'].map(skill), [-2, -2, -2, 0])
  c.Severance = 'Mutterings'
  assert.deepEqual(['Bluff', 'Sense Motive'].map(skill), [-4, 0])
  c.Severance = 'Fractured Concentration'
  assert.deepEqual(['Bluff', 'Sense Motive'].map(skill), [0, -2])
  c.Severance = 'Dissonant Realities'
  assert.deepEqual(['Bluff', 'Sense Motive'].map(skill), [-4, -4])
  c.Severance = 'Fugue'
  assert.deepEqual([stat(a, 'Will'), skill('Bluff')], [3, -2])
  c.Severance = 'Passenger in the Mind'
  assert.deepEqual([stat(a, 'Will'), skill('Sense Motive')], [-1, -6])
  c.Severance = 'Defeatism'
  c.Stacks = '3'
  assert.deepEqual([stat(a, 'Will'), stat(a, 'Spell save DC'), skill('Bluff')], [2, 7, -3])
  c.Severance = 'Perpetual Discomfort'
  assert.equal(stat(a, 'Will'), 5)
  c.HeavyClothing = 'yes'
  assert.equal(stat(a, 'Will'), 3)
  c.Severance = 'Extreme Measures'
  assert.equal(alignment(a), 'LE')
  c.Suppressed = 'yes'
  assert.equal(alignment(a), 'LG')
  a.scores[1].base = 16
  c.Severance = 'Catatonia'
  assert.equal(stat(a, 'Armor class'), 8)
  c.Severance = 'Severed Senses'
  c.Loss = 'Hand'
  assert.equal(hands(a).total, 1)
  c.Loss = 'Blinded'
  assert.equal(stat(a, 'Touch'), 8)
  c.Loss = 'Deafened'
  assert.equal(stat(a, 'Initiative'), -1)
  c.Loss = 'Fly'
  assert.equal(movement(a, 'Fly'), 0)
  a.features[0].archived = true
  assert.equal(movement(a, 'Fly'), 60)
  assert.equal(stat(a, 'Armor class'), 13)
  assert.equal(hands(a).total, 2)
})
test('saved sheets and the static API share strain and permanent restrictions', () => {
  const api = createSheetAPI()
  api.create({ features: [row('Cognitive Block')], strain: { abilities: ['CON', 'INT'] } })
  api.update({ strain: { damage: 7 } })
  const data = api.get()
  const summary = api.calculate(JSON.parse(JSON.stringify(data))).hero
  assert.equal(summary.stats.Concentration, -10)
  assert.equal(summary.oath.strain.damage, 7)
  assert.equal(summary.oath.strain.score, 20)
  assert.match(summary.oath.severance.effect, /Cannot speak or write/)
  assert.equal(api.validate({ ...data, hero: { ...data.hero, strain: { damage: -1 } } }).valid, false)
})

test('triggered effects stay conditional and imposed casting drawbacks do not earn extra credit', () => {
  const a = make('Casting Blockage')
  const c = a.features[0].choices
  c.Detail = 'Focus Casting'
  const rules = castingChoices(a)
  assert.ok(rules.active.has('Focus Casting'))
  assert.deepEqual([rules.boon, rules.spell], [2, 2])
  assert.match(rules.reason('Drawback', 'Galvanized'), /Focus Casting/)
  c.Severance = 'Phobia'
  assert.equal(stat(a, 'Reflex'), 0)
  c.Fear = 'Shaken'
  assert.equal(stat(a, 'Reflex'), -2)
  c.Severance = 'Night Terrors'
  assert.equal(stat(a, 'Reflex'), 0)
  c.Fatigued = 'yes'
  assert.equal(stat(a, 'Reflex'), -1)
  c.Severance = 'Paranoia'
  assert.equal(stat(a, 'Will'), 0)
  assert.match(oathboundCasting(a).severance.notes, /Will \+2/)
  c.Severance = 'Hallucination'
  assert.equal(stat(a, 'Will'), 0)
  assert.match(oathboundCasting(a).severance.notes, /illusions -4/)
  c.Severance = 'Extreme Measures'
  assert.match(oathboundCasting(a).severance.notes, /Bluff to conceal \+10/)
  c.Severance = 'Perpetual Discomfort'
  a.items = actor.parse({ items: [{ category: 'Armor', slot: 'Armor', qty: 1 }] }).items
  assert.equal(stat(a, 'Will'), -2)
  a.items[0].stored = true
  assert.equal(stat(a, 'Will'), 0)
})

test('the casting focus gives drawback credits only and tracks suspended casting independently', () => {
  const api = createSheetAPI()
  const focus = { ...row(''), choices: { Oath: 'Oath of Silence', Suspended: 'yes' } }
  const hero = { name: 'Mira', classes: [{ name: 'Incanter', level: 6 }], features: [focus], sp: 4 }
  const input = { version: 1, hero }
  const summary = api.calculate(input).hero
  const casting = summary.oathboundCasting
  assert.equal(casting.focus, 'Oath of Silence')
  assert.equal(casting.drawbackCredits, 2)
  assert.equal(casting.spellcraftDC, 21)
  assert.equal(casting.suspended, true)
  assert.equal(casting.points, undefined)
  assert.equal(
    summary.acquisitions.some((g) => g.name === casting.focus),
    false,
  )
  assert.equal(
    summary.powers.some((g) => g.name === casting.focus),
    false,
  )
  const data = report(importSheet(input), { notes: false, companions: false })
  assert.ok(!data.groups.some((g) => g.title === 'Oaths'))
  const entry = data.groups
    .find((g) => g.title === 'Casting tradition')
    .rows.find((r) => r.label === 'Oathbound Casting · Oath of Silence')
  assert.equal(entry.value, '2 drawback credits')
  assert.match(entry.text, /Spellcasting suspended.*DC 21/)
  assert.match(entry.url, /casting-traditions#toc42/)
  focus.choices.Suspended = ''
  const restored = api.calculate(input).hero
  assert.equal(restored.oathboundCasting.suspended, false)
  assert.equal(restored.stats['Spell points'], summary.stats['Spell points'])
  assert.equal(restored.casting.msb, summary.casting.msb)
  hero.features = [{ category: 'Oath', name: 'Oath of Silence', choices: { Oath: 'Oath of Silence' } }]
  assert.equal(api.calculate(input).hero.oathboundCasting, null)
  assert.equal(castingChoices(actor.parse(hero)).boon, 0)
})
