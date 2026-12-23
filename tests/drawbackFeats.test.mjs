import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actor, add, spent } from '../src/model.ts'
import { castingChoices } from '../src/progression.ts'
import { acquisitions } from '../src/acquisitions.ts'
import { createSheetAPI } from '../src/api/sheet.ts'

const drawback = (name, choices) => ({ category: 'Drawback', source: 'General drawback', name, choices })
const boon = (Feat) => ({ name: 'Drawback Feat', category: 'Boon', source: 'Boon', choices: { Feat } })
const caster = (...names) =>
  actor.parse({ classes: [{ name: 'Incanter', level: 1 }], features: names.map((n) => drawback(n)) })
const picks = (a, i) =>
  castingChoices(a)
    .featOptions(a.features[i]?.id)
    .map((o) => o.name)
const knows = (a, name) => picks(a).includes(name)
const feat = (a, name) => add(a, 'features', { category: 'Feat', name })

test('Unsettling Casting has seven standalone options, including the inclusive OR', () => {
  const a = caster('Unsettling Casting [Cata. HB]', 'Age of Reason [SUE]')
  assert.deepEqual(picks(a), [
    'Beholden to the Uncanny',
    'Debasing Exultation',
    'Minor Uncanniness Acclimation',
    'Multifarious Strain',
    'No Cost Too Great',
    'Surrender of the Self',
    'Whispers From Beyond',
  ])
  add(a, 'features', drawback('Draining Casting'))
  assert.equal(picks(a).filter((n) => n === 'No Cost Too Great').length, 1)
  assert.ok(knows(a, 'Rerouted Costs'))
  a.features[0].archived = true
  assert.ok(knows(a, 'No Cost Too Great'))
  assert.ok(!knows(a, 'Rerouted Costs'))
  assert.ok(!knows(a, 'Multifarious Strain'))
})
test('count distinct active drawbacks, not their point value, duplicate rows or blocked choices', () => {
  const a = caster('Addictive Casting', 'Addictive Casting')
  assert.equal(castingChoices(a).boon, 2)
  assert.ok(!knows(a, 'Rerouted Costs'))
  add(a, 'features', drawback('Painful Magic'))
  a.details.Immunities = 'sickened'
  assert.ok(!knows(a, 'Rerouted Costs'))
  a.details.Immunities = ''
  assert.ok(knows(a, 'Rerouted Costs'))
  a.features[2].sphere = 'unlinked'
  assert.ok(!knows(a, 'Rerouted Costs'))
  assert.ok(knows(caster('Madness Mantra, Variant [SM—]', 'Unsettling Casting'), 'Rerouted Costs'))
  const b = caster('Consciousness Linked', 'Verbal Casting')
  assert.ok(!knows(b, 'Practiced Concentration'))
  b.features[0].choices = { Times: '2' }
  assert.ok(knows(b, 'Practiced Concentration'))
})
test('Corrupted Form needs the feat and live MSB in addition to either drawback', () => {
  for (const alternative of ['Addictive Casting', 'Unsettling Casting']) {
    const a = caster(alternative, 'Verbal Casting')
    a.classes[0].level = 5
    assert.ok(!knows(a, 'Corrupted Form'))
    feat(a, 'Witchwarped (Drawback) [Apoc]')
    assert.ok(knows(a, 'Corrupted Form'))
    a.classes[0].level = 4
    assert.ok(!knows(a, 'Corrupted Form'))
    a.overrides.MSB = 5
    assert.ok(knows(a, 'Corrupted Form'))
    a.features.at(-1).archived = true
    assert.ok(!knows(a, 'Corrupted Form'))
  }
  const a = caster('Addictive Casting', 'Witchmarked', 'Unsettling Casting')
  a.classes[0].level = 5
  add(a, 'features', boon('Witchwarped'))
  assert.ok(knows(a, 'Corrupted Form'))
  assert.ok(!knows(a, 'Witchwarped'))
  assert.ok(!picks(a, 3).includes('Corrupted Form'))
  assert.ok(picks(a, 3).includes('Witchwarped'))
  a.features[1].archived = true
  assert.equal(castingChoices(a).featGrants.length, 0)
  assert.ok(!knows(a, 'Corrupted Form'))
})
test('caster level, MSB and Witchmarked use separate prerequisites from total levels and Hit Dice', () => {
  const a = caster('Dedicated Wright', 'Witchmarked', 'Unreliable Training')
  add(a, 'classes', { name: 'Fighter', level: 8, hd: 'd10' })
  assert.ok(knows(a, 'Witchwarped'))
  assert.ok(!knows(a, 'Craft Implement Of Power'))
  assert.ok(!knows(a, 'Develop Spellzone'))
  a.classes[0].level = 3
  assert.ok(knows(a, 'Craft Implement Of Power'))
  assert.ok(!knows(a, 'Develop Spellzone'))
  a.classes[0].level = 5
  assert.ok(knows(a, 'Develop Spellzone'))
  feat(a, 'Inspired Learning')
  assert.ok(!knows(a, 'Inspired Learning, Improved'))
  a.classes[0].level = 7
  assert.ok(knows(a, 'Inspired Learning, Improved'))
  a.features[1].archived = true
  assert.ok(!knows(a, 'Witchwarped'))
})
test('sphere and talent prerequisites exclude inactive grants, wrong spheres and non-magic duplicates', () => {
  const a = caster('Unsettling Casting', 'Skilled Casting', 'Verbal Casting', 'Mental Focus')
  const div = add(a, 'spheres', { name: 'Divination' })
  const war = add(a, 'spheres', { name: 'Warleader' })
  add(a, 'spheres', { name: 'Divination' })
  assert.ok(!knows(a, 'Clarity of Fortified Mind'))
  add(a, 'features', { name: 'Divine Future (divine)', category: 'Magic talent', sphere: war })
  assert.ok(!knows(a, 'Pawn of Prophecy'))
  a.features.at(-1).sphere = div
  a.features.at(-1).category = 'Combat talent'
  assert.ok(!knows(a, 'Pawn of Prophecy'))
  a.features.at(-1).category = 'Magic talent'
  assert.ok(knows(a, 'Pawn of Prophecy'))
  a.features.at(-1).archived = true
  assert.ok(!knows(a, 'Pawn of Prophecy'))
  const mana = add(a, 'spheres', { name: 'Mana' })
  add(a, 'features', {
    name: 'Magic Replication (Manipulation, Amp) [SM—]',
    category: 'Magic talent',
    sphere: mana,
  })
  assert.ok(knows(a, 'Refined Amplification'))
  assert.ok(knows(a, 'Clarity of Fortified Mind'))
  add(a, 'features', boon('Clarity of Fortified Mind'))
  assert.ok(!knows(a, 'Clarity of Fortified Mind'))
  add(a, 'spheres', { name: 'Protection', grantSource: 'Removed' })
  assert.ok(!knows(a, 'Augmented Modulation'))
  delete a.spheres.at(-1).grantSource
  assert.ok(knows(a, 'Augmented Modulation'))
  assert.ok(knows(a, 'Clarity of Fortified Mind'))
})
test('nested alternatives require each part of the same group and active class features', () => {
  const a = caster('Bonded Casting', 'Mental Focus')
  add(a, 'spheres', { name: 'War' })
  feat(a, 'Posse Commander')
  assert.ok(!knows(a, 'Perpetual Connection'))
  feat(a, 'Squadron Commander')
  assert.ok(knows(a, 'Perpetual Connection'))
  assert.ok(!knows(a, 'Coordinated Combo'))
  add(a, 'classes', { name: 'Prodigy', level: 1 })
  assert.ok(knows(a, 'Coordinated Combo'))
  a.classes[1].level = 0
  assert.ok(!knows(a, 'Coordinated Combo'))
  feat(a, 'Quicken Spell')
  assert.ok(knows(a, 'Mental Metamagic'))
  const b = caster('Verbal Casting', 'Extended Casting')
  assert.ok(knows(b, 'Wishbound Casting'))
  add(b, 'spheres', { name: 'Enhancement' })
  feat(b, 'Circle Casting')
  assert.ok(!knows(b, 'Mystic Choreography'))
  feat(b, 'Spell Proxy')
  assert.ok(knows(b, 'Mystic Choreography'))
  b.features[0].archived = true
  assert.ok(!knows(b, 'Mystic Choreography'))
  assert.ok(!knows(b, 'Wishbound Casting'))
})
test('a paid boon grants a feat once, resolves chains in either order and suspends invalid dependents', () => {
  const a = caster('Unsettling Casting', 'Draining Casting', 'Extended Casting')
  add(a, 'features', boon('In Too Deep'))
  add(a, 'features', boon('No Cost Too Great'))
  const grants = () =>
    acquisitions(a)
      .filter((g) => g.source === 'Drawback Feat')
      .map((g) => g.name)
  assert.deepEqual(grants(), ['No Cost Too Great', 'In Too Deep'])
  assert.equal(spent(a, a.budgets.find((b) => b.name === 'Feats').id), 0)
  assert.equal(castingChoices(a).boon, 0)
  assert.deepEqual(picks(a), [])
  a.features[4].archived = true
  assert.deepEqual(grants(), [])
  assert.equal(castingChoices(a).boon, 4)
  assert.equal(a.features[3].choices.Feat, 'In Too Deep')
  a.features[4].archived = false
  a.features[0].archived = true
  assert.deepEqual(grants(), ['No Cost Too Great'])
  a.features[0].archived = false
  assert.equal(grants().length, 2)
  a.features[3].choices.Feat = 'No Cost Too Great'
  assert.deepEqual(grants(), ['No Cost Too Great'])
  assert.equal(castingChoices(a).boon, 2)
})
test('preset grants, named feats and character levels contribute to the right prerequisites', () => {
  const a = caster('Verbal Casting')
  a.details['Casting tradition'] = 'Corrupted Apostle [Cata. HB]'
  assert.deepEqual(
    castingChoices(a).featGrants.map((g) => g.name),
    ['Witchwarped'],
  )
  assert.ok(!knows(a, 'Corrupted Form'))
  a.classes[0].level = 5
  assert.ok(knows(a, 'Corrupted Form'))
  const b = caster('Terrain Casting', 'Charged Spells')
  assert.ok(!knows(b, 'Terrain Defiler'))
  b.details.Alignment = 'Neutral Evil'
  assert.ok(knows(b, 'Terrain Defiler'))
  feat(b, 'Terrain Focus')
  assert.ok(!knows(b, 'Terrain Defiler'))
  add(b, 'classes', { name: 'Cleric', level: 4 })
  assert.ok(!knows(b, 'Defiler’s Channel'))
  b.classes[1].level = 5
  assert.ok(knows(b, 'Defiler’s Channel'))
})
test('alternate feat categories enforce their own prerequisites', () => {
  const a = caster('Dedicated Wright')
  assert.ok(knows(a, 'Craft Apparatus'))
  assert.ok(!knows(a, 'Forge Construct'))
  a.classes[0].level = 5
  feat(a, 'Forge Charm')
  assert.ok(!knows(a, 'Forge Construct'))
  feat(a, 'Craft Apparatus (Item Creation)')
  assert.ok(knows(a, 'Forge Construct'))
  const b = caster('Catastrophic Failure', 'Skilled Casting', 'Extended Casting')
  assert.ok(knows(b, 'Lucky Streak'))
  assert.ok(!knows(b, 'Defy Fate'))
  add(b, 'features', boon('Lucky Streak'))
  assert.ok(knows(b, 'Defy Fate'))
})
test('technique, theurge and martial prerequisites use active training and the correct numeric thresholds', () => {
  const a = caster('Technical Caster', 'Mental Focus')
  assert.ok(knows(a, 'Technique Crafting'))
  assert.ok(!knows(a, 'Adept Initiator'))
  assert.ok(!knows(a, 'Arcane Combo'))
  add(a, 'features', { category: 'Special ability', name: 'Technique: Agonizing Draw' })
  assert.ok(knows(a, 'Adept Initiator'))
  assert.ok(!knows(a, 'Technique Prowess'))
  add(a, 'classes', { name: 'Fighter', level: 5 })
  assert.ok(knows(a, 'Technique Prowess'))
  a.features.at(-1).archived = true
  assert.ok(!knows(a, 'Technique Prowess'))
  add(a, 'features', { category: 'Tradition', name: 'Arcane (CL 1)' })
  assert.ok(knows(a, 'Arcane Combo'))
  assert.ok(!knows(a, 'Arcane Fusion'))
  add(a, 'features', { category: 'Special ability', name: 'Shared casting effect' })
  assert.ok(knows(a, 'Arcane Fusion'))
  feat(a, 'Fast Focus')
  assert.ok(!knows(a, 'Unified Focus'))
  feat(a, 'Extra Combat Talent')
  assert.ok(knows(a, 'Unified Focus'))
})
test('API and saves keep only qualified grants, preserving inactive free text', () => {
  const api = createSheetAPI()
  const features = [drawback('Unsettling Casting'), drawback('Verbal Casting'), boon('Legacy pick')]
  api.create({ features, classes: [{ name: 'Incanter', level: 2 }] })
  assert.ok(api.calculate().hero.drawbackFeatOptions.some((p) => p.name === 'No Cost Too Great'))
  assert.equal(api.get().hero.features[2].choices.Feat, 'Legacy pick')
  assert.equal(
    api.calculate().hero.acquisitions.some((g) => g.name === 'Legacy pick'),
    false,
  )
  features[2] = boon('No Cost Too Great (Drawback) [DbH]')
  api.update({ features })
  assert.equal(api.calculate().hero.drawbackFeatOptions.length, 0)
  assert.ok(api.calculate().hero.acquisitions.some((g) => g.name === 'No Cost Too Great' && g.granted))
})
