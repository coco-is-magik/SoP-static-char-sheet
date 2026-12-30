import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reactive } from 'vue'
import { energized } from '../src/effects.ts'
import { permanentSeverance } from '../src/strain.ts'
import { forbidden } from '../src/oaths.ts'
import { actor, stat, abilityScore, importSheet, load, add } from '../src/model.ts'
import {
  apparatusPowers,
  apparatusSchema,
  calculateApparatus,
  apparatusExamples,
  exampleUrl,
} from '../src/apparatus.ts'
import { oathLedger } from '../src/oathLedger.ts'
import { persistentEffects } from '../src/persistentEffects.ts'
import { createSheetAPI } from '../src/api/sheet.ts'
import { report } from '../src/pdf/report.ts'

const harm = 'Oath against Harm'
const setup = (apparatus, level = 6) => ({
  classes: [{ name: 'Fighter', level }],
  oaths: [{ name: harm }],
  oathBoons: [{ name: 'Imbued Spell', funding: { [harm]: 4 }, apparatus }],
})
const make = (...args) => reactive(actor.parse(setup(...args)))
const effect = (power, inputs = {}, level = 6) =>
  calculateApparatus(apparatusSchema.parse({ power, ...inputs }), level)

test('each power advertises its actual starting complexity and links to the item and sphere rules', () => {
  assert.equal(new Set(apparatusPowers.map((p) => p.name)).size, apparatusPowers.length)
  for (const p of apparatusPowers) {
    const r = effect(p.name)
    assert.equal(r.complexity, p.initial, p.name)
    assert.match(r.powerUrl, /magical-items#toc\d+$/)
    assert.match(r.effectUrl, /^https:\/\/spheresofpower\.wikidot\.com\//)
    if (p.field) {
      assert.match(r.issue, /Choose/)
      assert.equal(effect(p.name, { choices: [p.options[0], p.options[0]] }).issue, '')
    }
  }
  for (const name of apparatusExamples) assert.match(exampleUrl(name), /apparatuses#toc\d+$/)
  assert.equal(exampleUrl('constructor'), undefined)
  assert.equal(effect('Totem').complexity, 7)
  assert.deepEqual(
    effect('Totem').parts.map((p) => p.value),
    [1, 6],
  )
  assert.equal(effect('Read Magic').complexity, 5)
  assert.equal(effect('Lesser Light').complexity, 4)
  assert.equal(effect('Sense Magic').complexity, 7)
})

test('level, cap, suppression and oath status gate the same typed modifiers', () => {
  const a = make({ power: 'Deflection' })
  const b = a.oathBoons[0]
  assert.equal(stat(a, 'Armor class'), 12)
  assert.equal(stat(a, 'Touch'), 12)
  assert.equal(oathLedger(a).boons[0].complexity, 5)
  b.suppressed = true
  assert.equal(stat(a, 'Armor class'), 10)
  assert.equal(oathLedger(a).committed, 4)
  b.suppressed = false
  a.classes[0].level = 5
  assert.match(oathLedger(a).boons[0].issue, /exceeds 4 by 1/)
  assert.equal(stat(a, 'Armor class'), 10)
  a.classes[0].level = 10
  assert.equal(stat(a, 'Armor class'), 13)
  a.oaths[0].status = 'Broken'
  assert.equal(stat(a, 'Armor class'), 10)
  a.oaths[0].status = 'Kept'
  b.apparatus = apparatusSchema.parse({ power: 'Armored Magic', choices: ['Shield'] })
  assert.equal(stat(a, 'Armor class'), 13)
  assert.equal(stat(a, 'Touch'), 10)
  assert.equal(b.modifiers.length, 0)
})

test('required choices, range and typed enhancement follow the selected power', () => {
  const a = make({ power: 'Physical Enhancement', personal: true }, 10)
  const config = a.oathBoons[0].apparatus
  assert.equal(oathLedger(a).boons[0].active, false)
  config.choices = ['INT']
  assert.equal(abilityScore(a, 3), 10)
  config.choices = ['DEX']
  assert.equal(abilityScore(a, 1), 14)
  assert.equal(stat(a, 'Armor class'), 12)
  config.personal = false
  assert.equal(oathLedger(a).boons[0].complexity, 8)
  assert.equal(abilityScore(a, 1), 10)
  assert.equal(effect('Energy Resistance', { choices: ['Fire'] }).detail, 'Fire resistance 16.')
})

test('continual Life effects, talent costs, limitations and incomplete choices', () => {
  const cure = effect('Continual cure', { increase: 2 })
  assert.equal(cure.complexity, 8)
  assert.equal(cure.detail, 'Fast healing 3.')
  const restore = (choices) => effect('Continual restore', { increase: 1, choices })
  assert.match(restore(['Sickened', 'Sickened']).issue, /different/)
  assert.match(restore(['', 'Sickened']).issue, /Choose/)
  assert.equal(restore(['Dazzled', 'Sickened']).detail, 'Immune to Dazzled, Sickened.')
  assert.equal(restore(['Dazzled', 'Sickened']).complexity, 7)
  assert.match(effect('Deflection', { talents: [{ name: 'Unknown' }] }).issue, /Protection/)
  const talents = [{ name: 'Ablating (aegis)', advanced: true, spellPoints: 2 }]
  const preview = effect('Deflection', { talents })
  assert.equal(preview.complexity, 9)
  assert.match(preview.talents[0].url, /protection#toc30$/)
  assert.match(effect('Deflection', { adjustment: -1 }).issue, /Describe/)
  assert.equal(
    effect('Deflection', { talents, adjustment: -1, reason: 'Agreed limitation' }).complexity,
    8,
  )
})

test('API, export and persistent links use the derived choice while retaining custom inputs', () => {
  const api = createSheetAPI()
  const input = setup({ power: 'Armored Magic', choices: ['Armor'] }, 8)
  Object.assign(input.oathBoons[0], { choice: 'Saved custom', complexity: 4 })
  api.create(input)
  const saved = api.get()
  assert.equal(api.validate(saved).valid, true)
  const hero = api.calculate(saved).hero
  assert.ok(hero.oathLedger.apparatusCatalog.powers.some((p) => p.name === 'Deflection'))
  const row = hero.oathLedger.boons[0]
  assert.equal(row.choice, 'Armored Magic · Armor')
  assert.equal(row.complexity, 6)
  assert.equal(hero.stats['Armor class'], 14)
  const pdf = JSON.stringify(report(importSheet(saved), { notes: false, companions: false }))
  assert.match(pdf, /Armored Magic · Armor/)
  assert.match(pdf, /protection#toc31/)
  assert.doesNotMatch(pdf, /Saved custom/)
  const boons = saved.hero.oathBoons
  delete boons[0].apparatus
  api.update({ oathBoons: boons })
  const custom = api.calculate().hero.oathLedger.boons[0]
  assert.equal(custom.choice, 'Saved custom')
  assert.equal(custom.complexity, 4)
  const a = make({ power: 'Unknown' })
  assert.match(oathLedger(a).boons[0].issue, /Unknown apparatus/)
  delete a.oathBoons[0].apparatus
  a.oathBoons[0].choice = 'Boots of Striding'
  assert.match(oathLedger(a).boons[0].issue, /agreed complexity/)
  assert.match(persistentEffects(a).find((e) => e.boonId).effectUrl, /apparatuses#toc10$/)
})

test('repeated boons compare the selected effects even with no manual names', () => {
  const input = setup({ power: 'Energy Resistance', choices: ['Acid'] }, 8)
  const second = 'Oath of Deliberation'
  input.oaths.push({ name: second })
  input.oathBoons.push({
    name: 'Imbued Spell',
    funding: { [second]: 4 },
    apparatus: { power: 'Energy Resistance', choices: ['Fire'] },
  })
  const a = reactive(actor.parse(input))
  assert.equal(oathLedger(a).activePoints, 8)
  a.oathBoons[1].apparatus.choices[0] = 'Acid'
  assert.match(oathLedger(a).boons[1].issue, /different effect/)
  assert.equal(oathLedger(a).activePoints, 4)
})

test('Energize Body uses item duration, personal range and the optional exhaustion upgrade', () => {
  const power = 'Energize Body'
  const base = effect(power, {}, 12)
  assert.equal(base.complexity, 8)
  assert.deepEqual(
    base.parts.map((p) => p.value),
    [1, 6, 1],
  )
  assert.match(base.effectUrl, /enhancement#toc21$/)
  assert.match(base.powerUrl, /magical-items#toc27$/)
  assert.match(base.detail, /reduce exhaustion to fatigue/)
  assert.match(base.detail, /Add 12 to CON only/)
  assert.equal(effect(power, { personal: true }).complexity, 7)
  const full = effect(power, { personal: true, increase: 1 })
  assert.equal(full.complexity, 8)
  assert.match(full.detail, /Suppress fatigue and exhaustion/)
  assert.match(effect(power, { increase: 2 }).issue, /once/)
  assert.match(
    effect(power, { talents: [{ name: 'Energize Body (enhance)' }] }).issue,
    /already included/,
  )
})

test('imbued Energize Body scales load, respects the cap and never stacks with a timed casting', () => {
  const a = make({ power: 'Energize Body', personal: true }, 10)
  const b = a.oathBoons[0]
  assert.equal(load(a).capacity, 4)
  assert.equal(load(a).overhead, 400)
  assert.equal(abilityScore(a, 2), 10)
  assert.equal(a.conditions.length, 0)
  b.apparatus.increase = 1
  assert.equal(load(a).capacity, 1)
  a.classes[0].level = 12
  assert.equal(load(a).capacity, 4)
  a.classes[0].level = 15
  assert.equal(load(a).capacity, 5)
  add(a, 'conditions', energized(5))
  assert.equal(load(a).capacity, 5)
  b.suppressed = true
  assert.equal(load(a).capacity, 3)
  a.conditions[0].active = false
  assert.equal(load(a).capacity, 1)
  b.suppressed = false
  assert.equal(load(a).capacity, 5)
  a.oaths[0].status = 'Broken'
  assert.equal(load(a).capacity, 1)
})

test('Energize Body suppresses tracked fatigue without clearing Night Terrors or restoring rest', () => {
  const input = setup({ power: 'Energize Body' }, 12)
  input.oaths.push({ name: forbidden, choices: { Severance: 'Night Terrors', Fatigued: 'yes' } })
  const a = reactive(actor.parse(input))
  assert.equal(abilityScore(a, 0), 10)
  assert.equal(abilityScore(a, 1), 10)
  assert.match(permanentSeverance(a).notes, /failed rest/)
  a.oathBoons[0].suppressed = true
  assert.equal(a.oaths[1].choices.Fatigued, 'yes')
  assert.equal(abilityScore(a, 0), 8)
  assert.equal(abilityScore(a, 1), 8)
  assert.match(permanentSeverance(a).notes, /Cannot run/)
})
