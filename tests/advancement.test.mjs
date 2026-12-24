import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actor, add, earned, spent, stat, skillParts } from '../src/model.ts'
import { allocations, acquired } from '../src/slots.ts'
import { pending } from '../src/advancement.ts'
import { featureActive } from '../src/progression.ts'
import { requirements } from '../src/talents.ts'
import { pins, applyChanges, spending, restPreview } from '../src/playTools.ts'
import { createSheetAPI } from '../src/api/sheet.ts'
import { newCard, roster, formAllowed } from '../src/roster.ts'
import { companionStats } from '../src/companions.ts'
test('bonus selections follow class, level and active specialization without consuming an ordinary choice', () => {
  const a = actor.parse({
    classes: [
      { name: 'Incanter', level: 2 },
      { name: 'Fighter', level: 1 },
    ],
  })
  const [inc, fighter] = a.classes
  a.details['Level 2'] = fighter.id
  a.details['Level 3'] = inc.id
  assert.equal(acquired(a, inc.id, 2), 3)
  const allocation = allocations(a),
    budget = a.budgets.find((b) => b.name === 'Feats'),
    magic = a.budgets.find((b) => b.name === 'Magic talents')
  const initial = earned(a, magic)
  assert.equal(allocation.slots.length, 3)
  const slot = allocation.slots[1]
  add(a, 'features', {
    category: 'Feat',
    name: 'Extra Magic Talent',
    choices: { Slot: slot.id },
    budget: budget.id,
  })
  assert.equal(earned(a, magic), initial + 1)
  assert.equal(allocations(a).used, 0)
  assert.equal(spent(a, budget.id), 1)
  const f = a.features[0]
  inc.level = 1
  assert.equal(featureActive(a, f), false)
  assert.equal(spent(a, budget.id), 0)
  inc.level = 2
  assert.equal(featureActive(a, f), true)
  inc.name = 'Fighter'
  assert.equal(featureActive(a, f), false)
  assert.ok(pending(a, []).some((x) => x.label.includes('Review bonus source')))
})
test('inclusive alternatives, thresholds, nested and cross-sphere requirements separate uncertainty from failure', () => {
  const a = actor.parse({
    classes: [{ name: 'Incanter', level: 5 }],
    spheres: [{ name: 'Alteration' }, { name: 'Barrage' }],
  })
  const check = (s) => requirements(a).check(s, 'Alteration')
  const s = 'Alteration sphere (Aberrant Body (body) or Cosmic Body (body)), caster level 5th'
  assert.equal(check(s), false)
  add(a, 'features', { name: 'Cosmic Body (body)', sphere: a.spheres[0].id })
  assert.equal(check(s), true)
  assert.equal(
    check('at least two of the following: Barrage sphere, Alteration sphere, Fate sphere'),
    true,
  )
  assert.equal(check('Barrage sphere (Cone Of Death)'), false)
  add(a, 'features', { name: 'Cone Of Death', sphere: a.spheres[1].id, category: 'Combat talent' })
  assert.equal(check('Barrage sphere (Cone Of Death)'), true)
  assert.equal(check('Fate sphere or GM permission'), undefined)
  a.classes[0].level = 4
  assert.equal(check(s), false)
})
test('spend and undo use the exact pin balance, honor temporary SP, and guard intervening edits', () => {
  const a = actor.parse({
    sp: 2,
    tempSp: 1,
    pools: [{ name: 'Daily', max: 3, current: 2 }],
    features: [{ name: 'Blast', choices: { Pin: 'yes', Resource: 'SP', Cost: '2' } }],
  })
  const f = a.features[0]
  const changes = spending(a, f.id)
  assert.ok(applyChanges(a, [], changes))
  assert.deepEqual([a.tempSp, a.sp], [0, 1])
  assert.equal(pins(a)[0].canSpend, false)
  assert.ok(applyChanges(a, [], changes, true))
  assert.deepEqual([a.tempSp, a.sp], [1, 2])
  f.choices.Resource = 'custom/' + a.pools[0].id
  const paid = spending(a, f.id)
  assert.ok(applyChanges(a, [], paid))
  assert.equal(a.pools[0].current, 0)
  a.pools[0].current = 1
  assert.ok(!applyChanges(a, [], paid, true))
  const rest = restPreview(a, [], { poolKeys: [f.choices.Resource] })
  assert.ok(applyChanges(a, [], rest))
  assert.equal(a.pools[0].current, 3)
})
test('script creation, preview, spend, selective rest and a JSON round trip preserve the recovery boundary', () => {
  const api = createSheetAPI()
  const c = newCard('Conjuration')
  c.details.Form = 'Biped'
  c.details.Defeated = 'yes'
  const a = api.create({
    classes: [{ name: 'Hedgewitch', level: 6, choices: { 'Path 1': 'Covenant', Energy: 'Positive' } }],
  })
  a.companions.push(c)
  api.load(a)
  const channel = api.calculate().hero.powers.find((p) => p.name === 'Channel Energy')
  api.update({ details: { ['Pin ' + channel.id]: 'yes' } })
  api.spend(channel.id)
  const before = api.get()
  assert.equal(before.hero.nums[channel.pool], 4)
  const opts = { newDay: false, spellPoints: true, poolKeys: [channel.pool], healing: { [c.id]: 1000 } }
  assert.ok(api.previewRest(opts).length >= 3)
  assert.deepEqual(api.get(), before)
  const after = api.rest(opts)
  assert.equal(after.hero.sp, stat(after.hero, 'Spell points'))
  assert.equal(after.companions[0].details.Defeated, 'yes')
  assert.equal(after.companions[0].hp, companionStats(after.hero, c).hp)
  assert.equal(after.hero.nums[channel.pool], 6)
  const restored = api.load(JSON.stringify(api.rest({ newDay: true })))
  assert.equal(restored.companions[0].details.Defeated, undefined)
})
test('single type, repeatable upgrades, Mage spell pool, and effective path skills', () => {
  const a = actor.parse({
    classes: [{ name: 'Hedgewitch', level: 6, choices: { 'Path 1': 'Umbral', 'Path 2': 'Tinker' } }],
    spheres: [{ name: 'Conjuration' }],
  })
  for (const n of ['Stealth', 'Disguise', 'Disable Device'])
    assert.equal(
      skillParts(
        a,
        a.skills.find((s) => s.name === n),
      ).misc,
      3,
    )
  const c = newCard('Conjuration')
  c.details.Form = 'Biped'
  c.details.Archetype = 'Mage'
  assert.ok(!formAllowed(c, 'Constructed (type)', true))
  add(c, 'features', { name: 'Magical Companion (form)', category: 'Companion talent' })
  assert.ok(companionStats(a, c).casting.max > 0)
  add(c, 'features', { name: 'Constructed (type)', category: 'Companion talent' })
  assert.ok(!formAllowed(c, 'Plant Creature (type)', false))
  assert.ok(formAllowed(c, 'Constructed (type)', false))
  add(c, 'features', { name: 'Constructed (type)', category: 'Companion talent' })
  assert.ok(!formAllowed(c, 'Constructed (type)', false))
  assert.ok(!roster(a, [c]).warnings[0].includes('Only one type talent'))
})
import { qualifications } from '../src/qualifications.ts'
test('associated feats qualify without passive grants and combat levels are purpose-specific', () => {
  const a = actor.parse({
    classes: [
      { name: 'Hedgewitch', level: 5, choices: { 'Path 1': 'Combat', 'Path 2': 'Technomancer' } },
      { name: 'Fighter', level: 2 },
    ],
    spheres: [{ name: 'Barrage' }],
  })
  const q = () => qualifications(a)
  assert.equal(q().combatFeatFighterLevels, 4)
  assert.equal(q().channelDice, 0)
  const sf = a.spheres[0]
  assert.ok(q().associated.some((r) => r.name === 'Point-Blank Shot'))
  add(a, 'features', { name: 'Vigilant Sharpshooter', sphere: sf.id, category: 'Combat talent' })
  assert.ok(q().associated.some((r) => r.name === 'Snap Shot'))
  assert.ok(!q().associated.some((r) => r.name === 'Improved Snap Shot'))
  a.features[0].archived = true
  assert.ok(!q().associated.some((r) => r.name === 'Snap Shot'))
})
import { scaledPowers } from '../src/classPowers.ts'
test('domain levels combine only once for an exact shared choice and only where granted', () => {
  const a = actor.parse({
    classes: [
      {
        name: 'Hedgewitch',
        level: 6,
        choices: {
          'Path 1': 'Covenant',
          'Secret 2': 'Divine Portfolio',
          'Secret 2 choice': 'Air',
          'Secret 2 verified': 'Air',
        },
      },
      { name: 'Cleric', level: 2, choices: { Domain: 'Air' } },
      {
        name: 'Incanter',
        level: 4,
        specializations: ['Cleric Domains'],
        choices: { 'Cleric Domains': 'Air' },
      },
    ],
  })
  const levels = () =>
    scaledPowers(a)
      .filter((p) => ['Domain powers', 'Divine Portfolio'].includes(p.name))
      .map((p) => p.level)
  assert.deepEqual(levels(), [12, 12])
  a.classes[2].choices['Cleric Domains'] = 'Fire'
  assert.deepEqual(levels(), [4, 8])
  a.classes[0].level = 1
  assert.deepEqual(levels(), [4])
})
import { limits } from '../src/roster.ts'
test('Beastmastery stacks companion levels with another source and Pet benefits require explicit choices', () => {
  const a = actor.parse({
    classes: [{ name: 'Wizard', level: 7, choices: { Bond: 'Familiar' } }],
    spheres: [{ name: 'Beastmastery' }],
    details: { 'Beastmastery package': 'Handle Animal' },
  })
  const take = (name) => add(a, 'features', { name, sphere: a.spheres[0].id, category: 'Combat talent' })
  take('Animal Companion')
  assert.equal(limits(a).animals[0].level, 4)
  take('Animal Companion')
  assert.equal(limits(a).animals[0].level, 7)
  a.features[1].archived = true
  add(a, 'classes', { name: 'Druid', level: 2, choices: { Bond: 'Animal Companion' } })
  assert.deepEqual(
    limits(a).animals.map((p) => p.level),
    [9],
  )
  take('Pet')
  const pet = newCard('Pet')
  pet.scores[3].base = 2
  assert.equal(companionStats(a, pet).scores[3], 2)
  assert.doesNotMatch(companionStats(a, pet).summary, /share spells/)
  a.details['Combine pet'] = 'yes'
  assert.equal(limits(a).familiar, 9)
  const f = newCard('Familiar')
  assert.doesNotMatch(companionStats(a, f).summary, /share spells/)
  a.details['Pet benefits'] = 'yes'
  assert.match(companionStats(a, f).summary, /share spells/)
})
test('Incanter bonus picker uses live feat eligibility independently of boon credit', () => {
  const a = actor.parse({
    classes: [
      {
        name: 'Incanter',
        level: 5,
        specializations: ['Channel Energy'],
        choices: { 'Channel Energy': 'Positive' },
      },
    ],
    features: [{ name: 'Terrain Casting', source: 'General drawback', category: 'Drawback' }],
  })
  const name = 'Defiler’s Channel'
  const slot = () => allocations(a).slots[0]
  assert.ok(slot().options.some((f) => f.name === name))
  a.classes[0].choices['Bonus feat ' + slot().at] = name
  const total = () => spent(a, a.budgets.find((b) => b.name === 'Feats').id)
  assert.equal(slot().assigned, slot().id)
  assert.equal(total(), 1)
  assert.ok(!allocations(a).slots[1].options.some((f) => f.name === name))
  a.classes[0].level = 4
  assert.ok(!slot().assigned)
  assert.equal(total(), 0)
  a.classes[0].level = 5
  assert.equal(total(), 1)
  a.features[0].archived = true
  assert.ok(!slot().assigned)
})
