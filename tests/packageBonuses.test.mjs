import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actor, add, spent, copy, importSheet } from '../src/model.ts'
import { separateTraining, tradeReport, effectiveRanks } from '../src/rules.ts'
import { acquisitions, automaticGrants } from '../src/acquisitions.ts'
import { pending } from '../src/advancement.ts'
import { requirements, talentChoices } from '../src/talents.ts'
import { createSheetAPI } from '../src/api/sheet.ts'
import spheres from '../src/spheresData.json' with { type: 'json' }

const make = (sphere, pack, level = 16) =>
  actor.parse({
    classes: [{ name: 'Rogue', level }],
    spheres: [{ name: sphere, origin: spheres[sphere].kind }],
    details: { [sphere + ' package']: pack },
  })
const budget = (a, kind = 'Skill') => a.budgets.find((b) => b.name === kind + ' talents').id
const choices = (a) => [...(tradeReport(a)?.choices ?? []), ...separateTraining(a).choices]
const field = (a, label) => choices(a).find((c) => c.label === label)
function pick(a, label, value) {
  const c = field(a, label)
  assert.ok(c?.options.includes(value), label + ' → ' + value)
  a.details[c.key] = value
}
function buy(a, name, level = 6) {
  const s = a.spheres[0]
  add(a, 'features', {
    sphere: s.id,
    category: s.origin + ' talent',
    budget: budget(a, s.origin),
    level,
    name,
  })
  return a.features.at(-1)
}
const owned = (a, name) => automaticGrants(a).some((g) => g.name === name)
const offered = (a, name) => talentChoices(a).some((t) => t.name === name)

test('each Artifice package offers only its three ordinary functions', () => {
  const a = make('Artifice', 'Artwork')
  const expected = {
    Artwork: ['Clear Interpretations', 'Embarrassing Satire', 'Expressive Creativity'],
    Fabrication: ['Integrity Shifter', 'Makeshift Tools', 'Mobile Defenses'],
    Gear: ['Chemical Armaments', 'Defensive Equipment', 'Impressive Weaponry'],
  }
  for (const [pack, names] of Object.entries(expected)) {
    pick(a, 'Artifice package', pack)
    const label = 'Artifice · ' + pack + ' bonus talent'
    const c = field(a, label)
    assert.deepEqual(
      c.options.map((n) => n.split(' (')[0]),
      names,
    )
    assert.ok(pending(a, []).some((x) => x.label === label))
    pick(a, label, c.options[0])
    assert.ok(!pending(a, []).some((x) => x.label === label))
    assert.equal(automaticGrants(a).filter((g) => g.skillSphere === 'Artifice').length, 1)
    assert.equal(spent(a, budget(a)), 1)
    assert.ok(requirements(a).check('at least one (function) talent', 'Artifice'))
  }
  assert.ok(offered(a, 'Alchemical Replication (function, gear) [DRS]'))
  pick(a, 'Artifice package', 'Artwork')
  assert.ok(owned(a, 'Clear Interpretations (artwork, function) [DRS]'))
  assert.ok(!owned(a, 'Chemical Armaments (gear, function)'))
})

test('Performance expansion grants one free talent per package, paid ranks and costs stay separate', () => {
  const a = make('Performance', 'Lyric')
  const lyric = 'Performance · Lyric bonus talent',
    instrumental = 'Performance · Instrumental bonus talent'
  const anthem = 'Assuring Anthem (instrumental, lyric)',
    chorus = 'Courageous Chorus (instrumental, lyric)'
  pick(a, 'Performance associated skill', 'Perform (sing)')
  assert.ok(!field(a, lyric).options.some((n) => spheres.Performance.exceptional.includes(n)))
  assert.equal(effectiveRanks(a, 'Perform (sing)'), 5)
  pick(a, lyric, anthem)
  assert.equal(a.features.length, 0)
  assert.equal(spent(a, budget(a)), 1)
  assert.equal(effectiveRanks(a, 'Perform (sing)'), 5)
  assert.equal(offered(a, anthem), false)
  assert.ok(requirements(a).check('Performance sphere (Assuring Anthem)', 'Performance'))
  const expanded = buy(a, 'Expanded Repertoire')
  pick(a, 'Performance package 2', 'Instrumental')
  pick(a, 'Performance · Instrumental associated skill', 'Perform (wind)')
  assert.ok(!field(a, instrumental).options.includes(anthem))
  pick(a, instrumental, chorus)
  assert.ok(!field(a, lyric).options.includes(chorus))
  assert.equal(spent(a, budget(a)), 2)
  for (const name of ['Perform (wind)', 'Perform (sing)']) assert.equal(effectiveRanks(a, name), 10)
  assert.equal(acquisitions(a).find((g) => g.name === chorus).level, 6)
  assert.equal(acquisitions(a).find((g) => g.name === chorus).granted, true)
  expanded.archived = true
  assert.equal(field(a, instrumental), undefined)
  assert.equal(owned(a, chorus), false)
  assert.equal(offered(a, chorus), true)
  assert.equal(effectiveRanks(a, 'Perform (wind)'), 0)
  assert.equal(effectiveRanks(a, 'Perform (sing)'), 5)
  expanded.archived = false
  assert.equal(field(a, instrumental).selected, chorus)
  buy(a, 'Rallying Tune (instrumental, lyric)')
  assert.equal(spent(a, budget(a)), 3)
  assert.equal(effectiveRanks(a, 'Perform (sing)'), 15)
  assert.ok(!field(a, lyric).options.includes('Rallying Tune (instrumental, lyric)'))
  assert.deepEqual(
    separateTraining(importSheet({ version: 1, hero: copy(a) }).hero),
    separateTraining(a),
  )
})

test('trade grants and their package choices are distinct, with no duplicate adroit pick', () => {
  const a = actor.parse({
    classes: [{ name: 'Rogue', level: 15 }],
    details: { 'Trade tradition': 'Charming Actor' },
  })
  pick(a, 'Automatic skill', 'Performance (act)')
  const label = 'Performance · Act bonus talent',
    name = 'A Gilded Tower (act) [utility]'
  assert.ok(pending(a, []).some((c) => c.label.endsWith(label) && c.target === 'trade-tradition'))
  pick(a, label, name)
  assert.ok(!field(a, 'Adroit bonus').options.includes('Performance: A Gilded Tower'))
  assert.ok(!offered(a, name))
  assert.equal(tradeReport(a).grants.length, 5)
  assert.equal(acquisitions(a).filter((g) => g.name === name)[0].level, 1)
  assert.equal(spent(a, budget(a)), 0)
  pick(a, 'Performance associated skill', 'Perform (act)')
  assert.equal(effectiveRanks(a, 'Perform (act)'), 5)
  pick(a, 'Automatic skill', 'Performance (lyric)')
  assert.ok(!owned(a, name))
  pick(a, 'Adroit bonus', 'Performance: Pleasant Serenade')
  const bonus = field(a, 'Performance · Lyric bonus talent')
  assert.ok(!bonus.options.some((n) => n.startsWith('Pleasant Serenade')))
  pick(a, bonus.label, bonus.options[0])
  pick(a, 'Performance associated skill', 'Perform (sing)')
  assert.equal(effectiveRanks(a, 'Perform (sing)'), 10)
  assert.equal(spent(a, budget(a)), 0)
  a.details['Trade tradition'] = ''
  assert.ok(!owned(a, bonus.options[0]))
  assert.equal(effectiveRanks(a, 'Perform (sing)'), 0)
})

test('Formulae uses current qualifications, including normal rank and prerequisite checks', () => {
  const a = make('Alchemy', 'Poison')
  const label = 'Alchemy · Formulae bonus talent'
  assert.equal(choices(a).filter((c) => c.bonus).length, 0)
  const extra = buy(a, 'Master Chemist')
  const ambrosia = 'Ambrosia (formulae) [Warden]'
  const panacea = 'Panacea (formulae)'
  const options = () => field(a, label).options
  assert.ok(options().every((n) => /\(formulae\)/i.test(n)))
  assert.ok(!options().includes(ambrosia))
  assert.ok(!options().some((n) => n.startsWith('Elixir Of Immortality')))
  pick(a, label, panacea)
  assert.ok(offered(a, ambrosia))
  assert.equal(acquisitions(a).find((g) => g.name === panacea).level, extra.level)
  assert.equal(spent(a, budget(a, 'Combat')), 2)
  assert.equal(effectiveRanks(a, 'Craft (alchemy)'), 10)
  extra.archived = true
  assert.equal(owned(a, panacea), false)
  assert.equal(field(a, label), undefined)
  assert.equal(effectiveRanks(a, 'Craft (alchemy)'), 5)
  pick(a, 'Alchemy package', 'Formulae')
  const elixir = 'Elixir Of Life (formulae) [Warden]'
  pick(a, label, elixir)
  a.classes[0].level = 4
  assert.ok(!owned(a, elixir))
  assert.equal(field(a, label).selected, '')
  a.classes[0].level = 5
  assert.ok(owned(a, elixir))
})

test('fixed abilities and preset alternate starts follow their sources without a purchase', () => {
  const a = make('Survivalism', 'Harvest')
  assert.ok(owned(a, 'Talisman (harvest)'))
  buy(a, 'Expanded Survivalism')
  assert.ok(owned(a, 'Disrupt Terrain (ground)'))
  assert.equal(effectiveRanks(a, 'Survival'), 10)
  assert.equal(spent(a, budget(a)), 2)
  const b = make('Navigation', 'Nautical')
  buy(b, 'Expanded Wayfarer')
  pick(b, 'Navigation package 2', 'Urban')
  assert.equal(automaticGrants(b).filter((g) => g.name === 'Clear Shot (pathing)').length, 1)
  const c = actor.parse({
    classes: [{ name: 'Rogue', level: 9 }],
    details: { 'Trade tradition': 'Chef [DRS]' },
  })
  pick(c, 'Automatic skill', 'Survivalism (Hunter, Meat)')
  assert.ok(!owned(c, 'Talisman (harvest)'))
  assert.ok(owned(c, 'Meat (harvest) [utility] [DRS]'))
  assert.equal(effectiveRanks(c, 'Survival'), 5)
  c.details['Trade tradition'] = 'Keeper'
  pick(c, 'Herbalism · Rancher bonus talent', 'Large Batch')
  assert.equal(effectiveRanks(c, 'Handle Animal'), 5)
  assert.ok(owned(c, 'Large Batch'))
  assert.equal(spent(c, budget(c)), 0)
})

test('the static API exposes the same free picks and ignores invalid or stale values', () => {
  const api = createSheetAPI(() => {})
  api.create({
    classes: [{ name: 'Rogue', level: 11 }],
    spheres: [{ name: 'Performance', origin: 'Skill' }],
    details: { 'Performance package': 'Dance' },
  })
  const read = () => api.calculate().hero
  const slot = read().sphereChoices.choices.find((c) => c.bonus)
  assert.equal(slot.label, 'Performance · Dance bonus talent')
  const before = read().budgets
  api.update({ details: { [slot.key]: 'Horizon Strider (dance) [DRS]' } })
  assert.equal(read().sphereChoices.choices.find((c) => c.bonus).selected, '')
  api.update({ details: { [slot.key]: slot.options[0] } })
  const result = read()
  assert.deepEqual(result.budgets, before)
  assert.equal(result.sphereChoices.links[0].ranks, 5)
  assert.ok(result.acquisitions.some((g) => g.name === slot.options[0] && g.granted))
  assert.ok(!result.talents.some((t) => t.name === slot.options[0]))
})

test('the free control talent cannot be selected again with the Adroit pick', () => {
  const a = actor.parse({
    classes: [{ name: 'Rogue', level: 8 }],
    details: { 'Trade tradition': 'Custom', 'Trade: Custom · Automatic skill': 'Body Control' },
  })
  pick(a, 'Body Control · Control bonus talent', 'Controlled Sleepwalking (control) [utility]')
  const options = field(a, 'Adroit bonus').options
  assert.ok(options.includes('Body Control: Stony Demeanor'))
  assert.ok(!options.includes('Body Control: Controlled Sleepwalking'))
})
