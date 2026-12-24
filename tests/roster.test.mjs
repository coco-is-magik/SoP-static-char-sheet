import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actor, add, hitPoints } from '../src/model.ts'
import { newCard, roster, summon, tickSummon } from '../src/roster.ts'
import { companionStats } from '../src/companions.ts'
const hero = (n) =>
  actor.parse({ classes: [{ name: 'Incanter', level: 5 }], spheres: [{ name: n }], sp: 5 })
test('cohort package distinguishes individual and aggregate HD and magic progression', () => {
  const a = hero('Leadership'),
    c = newCard('Leadership')
  c.details.Form = 'Mage'
  a.details['Leadership package'] = 'Cohort'
  const r = () => roster(a, [c])
  assert.equal(r().total, 5)
  assert.equal(r().individual, 4)
  assert.ok(r().warnings[0].length)
  for (const name of ['Greater Recruitment (cohort)', 'Magic Cohort'])
    add(a, 'features', { name, sphere: a.spheres[0].id, category: 'Combat talent' })
  assert.equal(r().total, 10)
  assert.equal(r().individual, 4)
  assert.deepEqual(r().warnings[0], [])
  assert.match(companionStats(a, c).summary, /BAB \+2 .*magic talents · CL 2/)
})
test('summon timer, cost, damage and available slots', () => {
  const a = hero('Conjuration'),
    c = newCard('Conjuration')
  c.details.Form = 'Biped'
  c.hp = 12
  assert.ok(summon(a, c, 'Sustained'))
  assert.equal(a.sp, 3)
  assert.equal(c.nums.Rounds, 50)
  tickSummon(c, 50)
  assert.ok(summon(a, c, 'Concentration'))
  assert.equal(c.hp, 12)
  add(a, 'features', { name: 'Extra Companion', sphere: a.spheres[0].id })
  assert.equal(roster(a, [c]).open, 1)
  a.features[0].archived = true
  assert.equal(roster(a, [c]).open, 0)
})
test('animal and familiar levels follow granting classes', () => {
  const a = actor.parse({
    classes: [
      { name: 'Druid', level: 7, choices: { Bond: 'Animal Companion' } },
      { name: 'Wizard', level: 3, choices: { Bond: 'Familiar' } },
    ],
  })
  const c = newCard('Beastmastery')
  c.details.Form = 'Wolf'
  assert.equal(companionStats(a, c).scale, 7)
  const familiar = newCard('Familiar')
  assert.equal(companionStats(a, familiar).hp, Math.floor(hitPoints(a).max / 2))
  assert.equal(companionStats(a, familiar).scale, 3)
})
