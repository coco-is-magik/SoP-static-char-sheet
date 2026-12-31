import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reactive } from 'vue'
import { actor, add, stat, earned, spent, knownLanguages, hitPoints } from '../src/model.ts'
import { preset } from '../src/presets.ts'
import { speed } from '../src/model.ts'
import { combatActions } from '../src/combatActions.ts'
import { racialMap, racialDefenses, senses } from '../src/traits.ts'
import { racialKey } from '../src/ancestry.ts'
import { automaticClassSkill, rankBudget } from '../src/rules.ts'
import { bonus } from '../src/effects.ts'
import { casting, grantedSpheres, startingMagic, featureActive } from '../src/progression.ts'
import { automaticGrants } from '../src/acquisitions.ts'
import { requirements, talentChoices } from '../src/talents.ts'
import { skillRanks } from '../src/training.ts'
import { attacks, pools } from '../src/play.ts'
import { racialConflict } from '../src/drawbacks.ts'
import { limits, syncRoster, freeFormSlots, addForm } from '../src/roster.ts'
import { activeForms } from '../src/companionForms.ts'
import { createSheetAPI } from '../src/api/sheet.ts'

function hero(name, ...alternate) {
  return reactive(
    actor.parse({
      ancestry: { ...preset(name, 'STR'), alternate },
      classes: [{ name: 'Fighter', level: 7 }],
    }),
  )
}
const options = (a) => racialMap(a).options.map((o) => o.name)
const grants = (a) => automaticGrants(a).map((g) => g.name)
const uses = (a) => racialMap(a).uses.map((p) => p.name)
const defenses = (a) => racialDefenses(a).map((d) => d.name)
test('Kobold Draconic Debtor reserves the free form without deleting a previous pick', () => {
  const a = hero('Kobold', 'Draconic Debtor')
  const cards = []
  syncRoster(a, cards)
  const c = cards[0]
  c.details.Form = 'Biped'
  const saved = 'Skillful Companion (form) [utility]'
  assert.ok(addForm(c, saved))
  assert.ok(freeFormSlots(c, a).missingDragon)
  assert.equal(activeForms(a, c).length, 0)
  assert.ok(addForm(c, 'Draconic Creature (form)', undefined, a))
  assert.deepEqual(
    activeForms(a, c).map((f) => f.name),
    ['Draconic Creature (form)'],
  )
  a.ancestry.alternate = []
  assert.equal(activeForms(a, c)[0].name, saved)
})
test('Kobold Armor, Crafty and Day Raider replace independently', () => {
  const a = hero('Kobold')
  a.classes = []
  for (const s of ['Craft (traps)', 'Perception', 'Profession (miner)'])
    assert.equal(bonus(a, 'Skill: ' + s), 2)
  assert.ok(automaticClassSkill(a, 'Stealth'))
  assert.ok(automaticClassSkill(a, 'Craft (traps)'))
  assert.equal(bonus(a, 'Armor class'), 1)
  assert.equal(bonus(a, 'Flat-footed'), 1)
  assert.equal(bonus(a, 'Touch'), 0)
  a.ancestry.alternate = ['Day Raider', 'Beast Bond', 'Prehensile Tail', 'Jester']
  assert.deepEqual(racialMap(a).inactive, ['Jester'])
  assert.match(senses(a), /Low-light/)
  assert.ok(!defenses(a).includes('Light Sensitivity'))
  assert.equal(bonus(a, 'Armor class'), 0)
  assert.equal(bonus(a, 'Skill: Perception'), 0)
  assert.equal(bonus(a, 'Skill: Climb'), 2)
  assert.ok(!automaticClassSkill(a, 'Stealth'))
  assert.ok(automaticClassSkill(a, 'Ride'))
  a.ancestry.alternate.splice(1, 1)
  assert.ok(automaticClassSkill(a, 'Perform (dance)'))
  a.ancestry.alternate = []
  assert.ok(defenses(a).includes('Light Sensitivity'))
  assert.match(senses(a), /Darkvision/)
})
test('Kobold scale choices, daily powers and paired sphere grants', () => {
  const a = hero('Kobold', 'Dragonmaw', 'Echo Whistler')
  a.details[racialKey('Dragonmaw', 'Scale color')] = 'Blue'
  assert.match(attacks(a).find((x) => x.name === 'Bite').detail, /1d4/)
  assert.deepEqual(
    racialMap(a)
      .uses.map((x) => x.max)
      .sort(),
    [1, 3],
  )
  a.ancestry.alternate = ['Dragon-Scaled', 'Dragon’s Breath']
  a.details[racialKey('Dragon-Scaled', 'Scale color')] = 'White'
  assert.ok(grants(a).includes('Frost Blast (blast type, cold)'))
  assert.ok(grants(a).includes('Sculpt Blast (blast shape)'))
  assert.ok(racialConflict(a, 'Destruction', 'Shape Focus'))
  assert.ok(racialConflict(a, 'Destruction', 'Energy Focus'))
  a.ancestry.alternate = ['Instinctual Trapper', 'Avatar of the Dragon']
  a.details[racialKey('Instinctual Trapper', 'Talent')] = 'Temporal Snare (snare)'
  assert.ok(!grants(a).includes('Temporal Snare (snare)'))
  a.details[racialKey('Instinctual Trapper', 'Talent')] = 'Rapid Placement'
  a.details[racialKey('Avatar of the Dragon', 'Feat')] = 'Transformation'
  assert.ok(grants(a).includes('Rapid Placement'))
  assert.equal(skillRanks(a, 'Craft (traps)').sphere, 7)
  assert.ok(grants(a).includes('Transformation (Dragon Transformation)'))
  assert.ok(!grantedSpheres(a).includes('Alteration'))
  a.details[racialKey('Avatar of the Dragon', 'Feat')] = 'Basic Magic Training'
  assert.ok(grants(a).includes('Dragon Transformation (transformation)'))
  assert.ok(grantedSpheres(a).includes('Alteration'))
})
for (const [race, count] of [
  ['Kobold', 19],
  ['Duergar', 22],
  ['Dwarf', 62],
  ['Ratfolk', 14],
  ['Bosavian (Ratfolk)', 13],
  ['Mousegard (Ratfolk)', 14],
]) {
  test(race + ' replacements require every base ability and restore the full menu on removal', () => {
    const a = hero(race)
    a.scores[5].base = 18
    const start = racialMap(a)
    assert.equal(start.options.length, count)
    for (const pick of start.options) {
      assert.ok(pick.description, pick.name)
      assert.ok(pick.replaces.length)
      a.ancestry.alternate.push(pick.name)
      const report = racialMap(a)
      assert.deepEqual(report.active, [pick.name])
      assert.deepEqual(
        report.rows
          .filter((r) => r.replacedBy === pick.name)
          .map((r) => r.name)
          .sort(),
        [...pick.replaces].sort(),
      )
      assert.equal(report.rows.length, start.rows.length)
      const allowed = start.options.filter((o) => o.replaces.every((n) => !pick.replaces.includes(n)))
      assert.deepEqual(
        report.options.map((o) => o.name),
        allowed.map((o) => o.name),
      )
      a.ancestry.alternate.pop()
      assert.deepEqual(racialMap(a).rows, start.rows)
      assert.deepEqual(
        options(a),
        start.options.map((o) => o.name),
      )
    }
  })
}
test('Bosavian trades Bravado but cannot spend missing Slow Speed', () => {
  const a = hero('Bosavian (Ratfolk)')
  assert.equal(a.ancestry.size, 'Medium')
  assert.equal(speed(a), 30)
  assert.deepEqual(
    a.ancestry.modifiers.map((m) => [m.target, m.value]),
    [
      ['STR', 2],
      ['INT', 2],
      ['CHA', -2],
    ],
  )
  const bravado = () => combatActions(a).find((r) => r.name === 'Bravado')
  assert.equal(bravado().type, 'Swift')
  a.ancestry.alternate = ['Surface Sprinter', 'Familial Ties', 'Cheek Pouches']
  assert.deepEqual(racialMap(a).inactive, ['Surface Sprinter', 'Cheek Pouches'])
  assert.equal(bravado(), undefined)
  assert.deepEqual(grantedSpheres(a), ['Leadership'])
  a.details.Source = 'Leadership'
  assert.ok(!options(a).includes('Familial Ties'))
  assert.deepEqual(grantedSpheres(a), [])
  assert.deepEqual(
    combatActions(a)
      .filter((r) => r.name === 'Cheek Pouches')
      .map((r) => r.type)
      .sort(),
    ['Move', 'Swift'],
  )
})
test('Mousegard trades Brave and Jolly Explorers independently, including imported conflicts', () => {
  const a = hero('Mousegard (Ratfolk)')
  assert.deepEqual(
    a.ancestry.modifiers.map((m) => [m.target, m.value]),
    [
      ['STR', -2],
      ['CON', 2],
      ['CHA', 2],
    ],
  )
  assert.equal(bonus(a, 'Skill: Survival'), 2)
  assert.equal(bonus(a, 'Skill: Perception'), 0)
  assert.ok(defenses(a).includes('Brave'))
  a.ancestry.alternate = [
    'Hop and Jump',
    'Scent',
    'Riverside Innovation',
    'Gourmand',
    'Surface Sprinter',
  ]
  assert.deepEqual(racialMap(a).inactive, ['Scent', 'Gourmand'])
  assert.deepEqual(grantedSpheres(a), ['Athletics', 'Tinker'])
  assert.equal(racialMap(a).gifts[0].pack, 'Leap')
  assert.equal(skillRanks(a, 'Acrobatics').sphere, 5)
  assert.equal(bonus(a, 'Skill: Acrobatics'), 0)
  assert.equal(bonus(a, 'Skill: Survival'), 0)
  assert.ok(!defenses(a).includes('Brave'))
  assert.equal(speed(a), 30)
  assert.equal(senses(a), 'Low-light vision')
  a.ancestry.alternate.shift()
  assert.equal(senses(a), 'Low-light vision · Scent')
  a.ancestry.alternate = []
  assert.equal(speed(a), 20)
  assert.equal(bonus(a, 'Skill: Survival'), 2)
})
test('Ratfolk and purchased spheres offer the same eligible talents for each package', () => {
  const granted = hero('Ratfolk', 'Alchemical Dabbler', 'Familial Ties')
  const paid = hero('Ratfolk')
  for (const name of ['Alchemy', 'Leadership']) add(paid, 'spheres', { name, origin: 'Combat' })
  for (const [name, packs] of Object.entries({
    Alchemy: ['Formulae', 'Poison'],
    Leadership: ['Cohort', 'Follower'],
  })) {
    const options = (a) =>
      talentChoices(a)
        .filter((t) => t.sphere === name)
        .map((t) => t.name)
    const initial = options(granted).length
    for (const pack of packs) {
      granted.details[name + ' package'] = paid.details[name + ' package'] = pack
      assert.ok(options(granted).length > initial)
      assert.deepEqual(options(granted), options(paid))
    }
  }
})
test('Ratfolk grants and recipe choices follow active replacements only', () => {
  const a = hero('Ratfolk')
  assert.equal(bonus(a, 'Skill: Perception'), 2)
  a.ancestry.alternate = ['Alchemical Dabbler', 'Familial Ties', 'Gourmand']
  assert.deepEqual(grantedSpheres(a), ['Alchemy', 'Leadership'])
  assert.equal(grants(a).filter((n) => n === 'Extra Combat Talent').length, 2)
  assert.equal(bonus(a, 'Skill: Perception'), 0)
  a.details[racialKey('Gourmand', 'Entree')] = 'Fish'
  a.details[racialKey('Gourmand', 'Flavor')] = 'Bogus'
  const fields = () =>
    racialMap(a)
      .selections.at(-1)
      .fields.map((f) => f.selected)
  assert.deepEqual(fields(), ['Fish', ''])
  add(a, 'features', { name: 'Recipes', category: 'Archetype feature' })
  assert.ok(grants(a).includes('Extra Smithing Insight'))
  assert.deepEqual(fields(), ['Fish', '', ''])
  a.ancestry.alternate = ['Lab Rat']
  assert.deepEqual(uses(a), ['Lab Rat'])
  assert.deepEqual(grants(a), [])
  a.ancestry.alternate = ['Market Dweller']
  assert.equal(bonus(a, 'Skill: Sense Motive'), 2)
})
test('only complete inherited duergar trades are allowed, and conflicting imports stay inactive', () => {
  const a = hero('Duergar')
  const hp = hitPoints(a).max,
    fort = stat(a, 'Fortitude'),
    will = stat(a, 'Will')
  assert.ok(!options(a).includes('Siege Survivor'))
  assert.ok(!options(a).includes('Tightfisted'))
  a.ancestry.alternate = ['Unstoppable', 'Assumed Aberration', 'Iron Citizen', 'Bogus']
  assert.deepEqual(racialMap(a).inactive, ['Assumed Aberration', 'Bogus'])
  assert.deepEqual(grants(a), ['Toughness'])
  assert.equal(hitPoints(a).max, hp + 7)
  assert.equal(stat(a, 'Fortitude'), fort + 1)
  assert.equal(stat(a, 'Will'), will)
  assert.ok(!defenses(a).includes('Duergar Immunities'))
  a.ancestry.alternate.shift()
  assert.deepEqual(grants(a), ['Iron Will'])
  assert.equal(stat(a, 'Will'), will + 2)
  assert.equal(hitPoints(a).max, hp)
  assert.equal(stat(a, 'Fortitude'), fort)
  a.ancestry.alternate = []
  assert.ok(defenses(a).includes('Duergar Immunities'))
  assert.equal(stat(a, 'Will'), will)
})
test('Duergar partial exchanges preserve independent counters and Daysighted replaces two abilities', () => {
  const a = hero('Duergar')
  const key = racialMap(a).uses[1].key
  a.nums[key] = 0
  a.ancestry.alternate = ['Magical Taskmaster', 'Daysighted', 'Ironskinned']
  assert.deepEqual(uses(a), ['Ironskin', 'Charm Person'])
  assert.equal(racialMap(a).uses[1].detail, 'Will DC 14')
  assert.ok(!defenses(a).includes('Light Sensitivity'))
  assert.equal(senses(a), 'Darkvision 60 ft')
  a.ancestry.alternate.shift()
  assert.deepEqual(uses(a), ['Invisibility', 'Ironskin'])
  assert.equal(racialMap(a).uses[0].current, 0)
  assert.ok(!options(a).includes('Deep Magic'))
  a.ancestry.alternate = []
  assert.deepEqual(uses(a), ['Enlarge Person', 'Invisibility'])
  assert.equal(senses(a), 'Darkvision 120 ft')
  assert.ok(defenses(a).includes('Light Sensitivity'))
})
test('dwarf conditional benefits stay scoped and character changes invalidate reactive picks', () => {
  const a = hero('Dwarf', 'Iron Citizen', 'Slag Child', 'Craftsman', 'Minesight', 'Xenophobic')
  assert.equal(senses(a), 'Darkvision 90 ft')
  assert.deepEqual(knownLanguages(a), ['Dwarven'])
  assert.equal(automaticClassSkill(a, 'Diplomacy'), true)
  for (const n of ['Diplomacy', 'Sense Motive', 'Survival', 'Stealth'])
    assert.equal(bonus(a, 'Skill: ' + n), 2, n)
  assert.equal(bonus(a, 'Skill: Perception'), 0)
  const id = add(a, 'skills', { name: 'Craft (armor)', ability: 'INT' })
  assert.equal(bonus(a, 'Skill: Craft (armor)'), 0)
  a.details[racialKey('Craftsman', id)] = 'yes'
  assert.equal(bonus(a, 'Skill: Craft (armor)'), 2)
  a.ancestry.alternate = []
  assert.equal(bonus(a, 'Skill: Craft (armor)'), 0)
  assert.equal(automaticClassSkill(a, 'Diplomacy'), false)
  assert.equal(bonus(a, 'Skill: Diplomacy'), 0)
  assert.equal(senses(a), 'Darkvision 60 ft')
  assert.deepEqual(knownLanguages(a), ['Common', 'Dwarven'])
  assert.ok(!options(a).includes('Voice in the Darkness'))
  a.scores[5].base = 15
  assert.ok(options(a).includes('Voice in the Darkness'))
  a.ancestry.alternate = ['Surface Survivalist', 'Sense Aberration']
  assert.equal(senses(a), '')
  assert.equal(bonus(a, 'Skill: Knowledge (Dungeoneering)'), 2)
  assert.equal(bonus(a, 'Skill: Perception'), 0)
})
test('Breath Weapon, Fey Magic and Iron Within scale and suspend with their source', () => {
  const a = hero('Dwarf', 'Breath Weapon')
  assert.equal(racialMap(a).uses[0].detail, '4d4 · Reflex DC 14')
  a.classes[0].level = 12
  assert.equal(racialMap(a).uses[0].detail, '5d4 · Reflex DC 17')
  a.ancestry.alternate = ['Fey Magic', 'Iron Within']
  a.details[racialKey('Fey Magic', '1st-level spell')] = 'Entangle'
  assert.deepEqual(uses(a), [])
  a.scores[5].base = 16
  assert.deepEqual(uses(a), ['Entangle'])
  assert.equal(racialMap(a).uses[0].detail, 'CL 12 · DC 13')
  assert.equal(pools(a).find((p) => p.name === 'Ki').max, 1)
  a.classes[0].name = 'Monk'
  const ki = pools(a).find((p) => p.name === 'Ki').max
  a.ancestry.alternate = []
  assert.equal(pools(a).find((p) => p.name === 'Ki').max, ki - 1)
  assert.deepEqual(uses(a), [])
})
test('Spheres packages, restricted skills, ranks and free talents follow the granting trait', () => {
  const a = hero('Dwarf', 'Miner')
  a.details['Survivalism package'] = 'Harvest'
  assert.deepEqual(requirements(a).packages.get('Survivalism').packages, ['Dredge'])
  assert.ok(grants(a).includes('Disrupt Terrain (ground)'))
  assert.equal(skillRanks(a, 'Survival').sphere, 5)
  a.ancestry.alternate = ['Minion Builder']
  assert.equal(skillRanks(a, 'Survival').sphere, 0)
  assert.deepEqual(requirements(a).packages.get('Leadership').packages, ['Cohort'])
  assert.equal(limits(a).total, 5)
  assert.equal(skillRanks(a, 'Diplomacy').sphere, 0)
  assert.equal(skillRanks(a, 'Knowledge (Engineering)').sphere, 5)
  assert.deepEqual(grants(a).sort(), ['Construct Controller', 'Constructor (cohort)'])
  assert.equal(requirements(a).check('Diplomacy 5 ranks', 'Leadership'), true)
  a.ancestry.alternate = ['Geomystic']
  assert.deepEqual(grantedSpheres(a), ['Occultism'])
  assert.equal(limits(a).total, 0)
  const key = racialKey('Geomystic', 'Associated skill')
  a.details[key] = 'Knowledge (nature)'
  assert.equal(skillRanks(a, 'Knowledge (Nature)').sphere, 5)
  a.details[key] = 'Sacred Geometry · Knowledge (engineering)'
  assert.equal(skillRanks(a, 'Knowledge (Nature)').sphere, 0)
  assert.equal(skillRanks(a, 'Knowledge (Engineering)').sphere, 5)
  a.ancestry = preset('Duergar', 'STR')
  a.ancestry.alternate = ['Cavern Dweller']
  assert.deepEqual(grants(a), ['Adept Gatherer (specialty)'])
  assert.equal(skillRanks(a, 'Profession (miner)').sphere, 7)
  assert.equal(rankBudget(a, 0).spent, 0)
  a.ancestry.alternate = ['Cruel']
  assert.equal(skillRanks(a, 'Profession (miner)').sphere, 0)
  a.details[racialKey('Cruel', 'Sphere')] = 'Gladiator'
  assert.deepEqual(grantedSpheres(a), ['Gladiator'])
  assert.equal(skillRanks(a, 'Intimidate').sphere, 5)
  assert.equal(bonus(a, 'Skill: Intimidate'), 2)
  assert.ok(a.budgets.every((b) => spent(a, b.id) === 0))
  a.ancestry.alternate = []
  assert.deepEqual(grantedSpheres(a), [])
  assert.equal(bonus(a, 'Skill: Intimidate'), 0)
})
test('prescribed racial magic stays free and losing a grant suspends linked picks only', () => {
  const a = hero('Dwarf', 'Anchoring Magic')
  assert.deepEqual(grantedSpheres(a), ['Warp'])
  assert.deepEqual(grants(a).sort(), ['Basic Magic Training', 'Bender', 'Plane Manipulator (space)'])
  assert.equal(stat(a, 'Spell points'), 1)
  assert.equal(casting(a).cl, 1)
  assert.ok(racialConflict(a, 'Warp', 'Personal Warp'))
  assert.ok(racialConflict(a, 'Warp', 'Bender'))
  assert.equal(startingMagic(a), 0)
  const budget = a.budgets.find((b) => b.name === 'Magic talents')
  assert.equal(earned(a, budget), 0)
  const sphere = add(a, 'spheres', {
    name: 'Warp',
    origin: 'Granted',
    grantSource: 'Dwarf · Anchoring Magic',
  })
  add(a, 'features', { name: 'A linked talent', category: 'Magic talent', sphere })
  assert.ok(featureActive(a, a.features[0]))
  a.classes[0].name = 'Incanter'
  assert.ok(grants(a).includes('Extra Magic Talent'))
  const allowance = earned(a, budget)
  a.ancestry.alternate = []
  assert.equal(earned(a, budget), allowance)
  assert.equal(featureActive(a, a.features[0]), false)
  assert.ok(!grants(a).includes('Bender'))
  assert.equal(racialConflict(a, 'Warp', 'Personal Warp'), false)
  a.ancestry.alternate = ['Anchoring Magic']
  assert.ok(featureActive(a, a.features[0]))
})
test('automation can discover choices, update a sheet, and restore a racial use on rest', () => {
  const api = createSheetAPI()
  const { hero } = api.applyRace('Duergar', 'STR')
  const state = () => api.calculate().hero.racialTraits
  const pick = state().options.find((o) => o.name === 'Mindbender')
  api.update({ ancestry: { ...hero.ancestry, alternate: [pick.name] } })
  const field = state().selections[0].fields[0]
  assert.deepEqual(field.options, ['Illusion', 'Mind'])
  api.update({ details: { [field.key]: 'Mind' } })
  assert.equal(state().gifts[0].sphere, 'Mind')
  const { key } = state().uses[0]
  api.update({ nums: { [key]: 0 } })
  assert.equal(state().uses[0].current, 0)
  api.rest({ poolKeys: [key] })
  assert.equal(state().uses[0].current, 1)
  api.update({ ancestry: hero.ancestry })
  assert.equal(state().gifts.length, 0)
})
test('Duergar Weapon Training gives just the discipline when Equipment was already purchased', () => {
  const a = hero('Duergar', 'Duergar Weapon Training')
  a.details[racialKey('Duergar Weapon Training', 'Training')] = 'Dwarven Weapon Training'
  const b = a.budgets.find((b) => b.name === 'Combat talents')
  assert.deepEqual(grantedSpheres(a), ['Equipment'])
  assert.equal(spent(a, b.id), 0)
  const sphere = add(a, 'spheres', { name: 'Equipment', origin: 'Combat' })
  assert.equal(spent(a, b.id), 0)
  add(a, 'features', { name: 'Armored Defense', category: 'Combat talent', sphere, budget: b.id })
  assert.equal(spent(a, b.id), 1)
  assert.deepEqual(grants(a), ['Dwarven Heritage (discipline)'])
  assert.ok(
    !requirements(a)
      .talents('Leadership')
      .some((t) => t.name.startsWith('Dwarven')),
  )
  a.details[racialKey('Duergar Weapon Training', 'Training')] = 'Deep Weapon Training'
  assert.match(automaticGrants(a)[0].url, /equipment-sphere#/)
  a.ancestry.alternate = []
  assert.deepEqual(grants(a), [])
  assert.equal(spent(a, b.id), 1)
  assert.ok(requirements(a).known.has('Equipment'))
})
