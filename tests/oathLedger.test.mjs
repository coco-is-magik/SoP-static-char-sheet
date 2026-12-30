import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reactive } from 'vue'
import { actor, stat, add, importSheet, skillTotal, hitPoints, abilityScore } from '../src/model.ts'
import { forbidden, oathList } from '../src/oaths.ts'
import { oathLedger, boonCatalog, allocate, complexityLimit } from '../src/oathLedger.ts'
import { persistentEffects } from '../src/persistentEffects.ts'
import { castingChoices } from '../src/progression.ts'
import { rankBudget } from '../src/rules.ts'
import { advance } from '../src/effects.ts'
import { createSheetAPI } from '../src/api/sheet.ts'
import { report } from '../src/pdf/report.ts'
const harm = 'Oath against Harm',
  silence = 'Oath of Silence',
  loyalty = 'Oath of Loyalty'
const magic = { classes: [{ name: 'Incanter', level: 6 }] }
const focus = {
  name: 'Oathbound Casting [DbH]',
  category: 'Drawback',
  choices: { Oath: forbidden, Severance: 'Cognitive Block' },
}
const vow = { name: forbidden, choices: { Severance: 'Cognitive Block' } }
const spell = {
  name: 'Imbued Spell',
  choice: 'Silver ward',
  complexity: 5,
  funding: { [harm]: 4 },
  modifiers: [{ target: 'Initiative', value: 3, type: 'Insight' }],
}
const make = (fields) => reactive(actor.parse({ ...magic, ...fields }))
test('the oath and casting ledgers are independent, including a shared severance', () => {
  const a = make({ oaths: [vow] })
  assert.equal(oathLedger(a).earned, 4)
  assert.equal(castingChoices(a).boon, 0)
  assert.equal(stat(a, 'Concentration'), -4)
  add(a, 'features', focus)
  assert.equal(castingChoices(a).boon, 4)
  assert.equal(stat(a, 'Concentration'), -4)
  assert.equal(persistentEffects(a).filter((e) => e.status === 'Permanent severance').length, 1)
  a.oaths[0].choices.Severance = 'Fugue'
  assert.equal(castingChoices(a).boon, 2)
  assert.equal(oathLedger(a).earned, 2)
  assert.equal(stat(a, 'Concentration'), 6)
  a.oaths[0].status = 'Broken'
  assert.equal(oathLedger(a).earned, 0)
  assert.equal(persistentEffects(a)[0].status, 'Defiance')
  a.oaths[0].status = 'Kept'
  a.features[0].archived = true
  assert.equal(castingChoices(a).boon, 0)
  assert.equal(persistentEffects(a)[0].name, 'Fugue')
})
test('apparatus complexity, assignments, suppression and recovery survive level changes and time', () => {
  const a = make({ oaths: [{ name: harm }, { name: silence }], oathBoons: [spell] })
  const b = a.oathBoons[0],
    view = () => oathLedger(a)
  assert.equal(view().earned, 6)
  assert.equal(view().committed, 4)
  assert.equal(stat(a, 'Initiative'), 3)
  assert.equal(complexityLimit(1, true), 3)
  a.conditions = advance(a, 100000)
  assert.equal(stat(a, 'Initiative'), 3)
  assert.equal(a.conditions.length, 0)
  assert.equal(persistentEffects(a).find((e) => e.boonId === b.id).toggle, 'Suppress')
  b.suppressed = true
  assert.equal(stat(a, 'Initiative'), 0)
  assert.equal(view().remaining, 2)
  b.suppressed = false
  a.classes[0].level = 5
  assert.match(view().boons[0].issue, /Complexity/)
  assert.equal(stat(a, 'Initiative'), 0)
  a.classes[0].level = 7
  assert.equal(stat(a, 'Initiative'), 3)
  a.oaths[0].status = 'Forsworn'
  assert.equal(view().remaining, 2)
  assert.equal(stat(a, 'Initiative'), 0)
  a.oaths[0].status = 'Kept'
  assert.equal(stat(a, 'Initiative'), 3)
  assert.equal(b.choice, 'Silver ward')
  assert.deepEqual(allocate(a, 2), { [silence]: 2 })
})
test('split funding never moves to a different oath, overspending and repeated effects stay inactive', () => {
  const names = [silence, 'Oath against Mercy', harm, 'Oath of Deliberation']
  const a = make({
    oaths: names.map((name) => ({ name })),
    oathBoons: [
      { ...spell, funding: { [silence]: 2, [names[1]]: 2 } },
      { ...spell, choice: 'Other ward' },
      { ...spell, choice: 'Third', funding: { [names[3]]: 4 } },
    ],
  })
  const ledger = () => oathLedger(a)
  assert.equal(ledger().earned, 12)
  assert.equal(ledger().remaining, 2)
  assert.match(ledger().boons[2].issue, /limit/)
  add(a, 'features', { name: 'Improved Oathkeeping', category: 'Feat' })
  add(a, 'features', { name: 'Improved Oathkeeping', category: 'Feat' })
  assert.equal(ledger().cap, 12)
  assert.equal(ledger().committed, 12)
  a.oathBoons[2].choice = 'Silver ward'
  assert.match(ledger().boons[2].issue, /different/)
  a.oathBoons[2].choice = 'Third'
  a.oaths[0].status = 'Lapsed'
  assert.equal(ledger().boons[0].active, false)
  assert.equal(ledger().boons[1].active, true)
  assert.equal(ledger().oaths[1].remaining, 0)
  assert.equal(ledger().oaths[1].spent, 2)
  assert.equal(ledger().activePoints, 8)
  assert.equal(ledger().committed, 10)
  a.oathBoons[2].funding = { [harm]: 4 }
  assert.match(ledger().boons[2].issue, /Insufficient/)
})
test('all published oaths and boons have reference links, fixed costs and reminders', () => {
  assert.equal(oathList.length, 23)
  assert.equal(boonCatalog.length, 32)
  for (const [name] of oathList) {
    const a = make({ oaths: [{ name, choices: vow.choices }] })
    assert.ok(oathLedger(a).earned > 0)
    assert.equal(castingChoices(a).boon, 0)
  }
  for (const d of boonCatalog) {
    const a = make({
      oaths: [{ name: harm }],
      oathBoons: [
        {
          name: d.name,
          points: d.cost,
          funding: { [harm]: d.cost },
          choice: { 29: 'STR', 47: harm, 58: 'Ride' }[d.toc] || 'Example',
        },
      ],
    })
    const r = oathLedger(a).boons[0]
    assert.equal(r.active, true, d.name + ' ' + r.issue)
    assert.ok(r.description, d.name)
    assert.ok(r.url.endsWith('#toc' + d.toc))
    assert.equal(r.cost, d.cost)
  }
})
test('constant boon bonuses follow existing typing and cease on loss of their own source', () => {
  const a = make({
    oaths: [{ name: harm }, { name: silence }],
    oathBoons: [
      { name: 'Shielded Form', funding: { [harm]: 1 } },
      { name: 'Inhuman Resilience', funding: { [harm]: 1 } },
      { name: 'Skillful', funding: { [harm]: 1 } },
      { name: 'Advanced Ability', choice: 'STR', funding: { [harm]: 1 } },
      { name: 'Drawback', points: 2, funding: { [silence]: 2 } },
    ],
  })
  const riding = a.skills.find((s) => s.name === 'Ride')
  riding.ranks = 1
  const ranks = () => rankBudget(a, 0).normal
  const total = ranks()
  const will = stat(a, 'Will')
  assert.equal(skillTotal(a, riding), 4)
  assert.equal(stat(a, 'Armor class'), 12)
  assert.equal(stat(a, 'Touch'), 11)
  assert.equal(castingChoices(a).boon, 2)
  a.oaths[0].status = 'Broken'
  assert.equal(skillTotal(a, riding), 1)
  assert.equal(ranks(), total - 6)
  assert.equal(stat(a, 'Armor class'), 10)
  assert.equal(stat(a, 'Will'), will - 2)
  assert.equal(castingChoices(a).boon, 2)
  a.oaths[0].status = 'Kept'
  a.classes[0].level = 12
  assert.equal(abilityScore(a, 0), 11)
  assert.equal(stat(a, 'Touch'), 13)
  a.oaths[1].status = 'Broken'
  assert.equal(castingChoices(a).boon, 0)
})
test('independent oath API, PDF, note privacy, old documents and linked ritual HP', () => {
  const api = createSheetAPI()
  api.create({
    ...magic,
    oaths: [vow, { name: harm, notes: 'Secret vow' }],
    oathBoons: [{ ...spell, notes: 'Secret spell' }],
    strain: { abilities: ['INT', 'WIS'], damage: 5 },
  })
  const input = api.get()
  const hero = api.calculate(input).hero
  assert.equal(hero.oathboundCasting, null)
  assert.equal(hero.oathLedger.strain.damage, 5)
  assert.equal(hero.oathLedger.severance.name, 'Cognitive Block')
  assert.ok(hero.persistentEffects.some((e) => e.name === 'Silver ward'))
  assert.equal(hero.stats.Initiative, 3)
  const data = JSON.stringify(report(importSheet(input), { notes: false, companions: false }))
  assert.match(data, /Silver ward/)
  assert.match(data, /Cognitive Block/)
  assert.doesNotMatch(data, /Secret vow|Secret spell/)
  assert.equal(api.validate({ ...input, companions: [input.hero] }).valid, false)
  const old = api.calculate({ version: 1, hero: { name: 'Original' } })
  assert.equal(old.hero.oathLedger.earned, 0)
  const ritual = { name: 'Oath of Ritual', choices: { Sacrifice: 'yes' } }
  const a = make({ oaths: [ritual] })
  const paid = hitPoints(a).max
  add(a, 'features', { ...focus, choices: { Oath: ritual.name, Sacrifice: 'yes' } })
  assert.equal(hitPoints(a).max, paid)
  a.oaths[0].choices.Sacrifice = ''
  assert.equal(hitPoints(a).max, paid + 6)
})

test('Magical Gleaning supplies the initial magic grant once and preserves saved casting choices', () => {
  const api = createSheetAPI()
  const hero = {
    name: 'Rin',
    classes: [{ name: 'Fighter', level: 6 }],
    oaths: [{ name: loyalty }],
    oathBoons: [{ name: 'Magical Gleaning', funding: { [loyalty]: 1 } }],
  }
  const calculate = () => api.calculate({ version: 1, hero }).hero
  const trained = calculate()
  assert.equal(trained.casting.enabled, true)
  assert.equal(trained.casting.msb, 6)
  assert.equal(trained.acquisitions.filter((f) => f.name === 'Advanced Magic Training').length, 1)
  hero.oaths[0].status = 'Forsworn'
  assert.equal(calculate().casting.enabled, false)
})
test('Integral Oath pays for itself and Enhanced Defenses supports a second point per item', () => {
  const a = make({
    oaths: [{ name: harm }, { name: 'Oath of Ritual' }],
    oathBoons: [
      { name: 'Integral Oath', choice: harm },
      { name: 'Integral Oath', choice: 'Oath of Ritual' },
      { name: 'Enhanced Defenses', choice: 'Coat', points: 2, funding: { [harm]: 2 } },
      { name: 'Enhanced Defenses', choice: 'Shield', points: 2, funding: { [harm]: 2 } },
      { name: 'Enhanced Defenses', choice: 'Other', points: 1, funding: { 'Oath of Ritual': 1 } },
    ],
  })
  const view = oathLedger(a)
  assert.equal(view.earned, 6)
  assert.equal(view.committed, 5)
  assert.equal(view.remaining, 1)
  assert.equal(view.oaths[0].spent, 5)
  assert.equal(view.oaths[0].points, 5)
  assert.deepEqual(view.boons[0].funding, { [harm]: 1 })
  assert.match(view.boons[1].issue, /restricts your actions/)
  assert.match(view.boons[2].description, /\+2/)
  assert.equal(view.boons[3].active, true)
  assert.match(view.boons[4].issue, /twice/)
})
test('Absolute Poverty lifts the benefit cap and excludes Offerings only while Poverty holds', () => {
  const poverty = 'Oath of Poverty'
  const a = make({
    oaths: [{ name: poverty }, { name: 'Oath of Offerings' }, { name: loyalty }],
    features: [{ category: 'Feat', name: 'Absolute Poverty' }],
    oathBoons: [{ name: 'Skillful', points: 15, funding: { [poverty]: 15 } }],
  })
  assert.equal(oathLedger(a).earned, 16)
  assert.equal(oathLedger(a).activePoints, 15)
  assert.equal(oathLedger(a).remaining, 1)
  assert.match(oathLedger(a).oaths[1].issue, /Absolute Poverty/)
  a.oaths[0].status = 'Lapsed'
  assert.equal(oathLedger(a).cap, 10)
  assert.equal(oathLedger(a).earned, 8)
  assert.equal(oathLedger(a).activePoints, 0)
})
