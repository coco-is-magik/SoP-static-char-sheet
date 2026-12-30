import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actor, add, skillTotal, skillAbility, copy, importSheet } from '../src/model.ts'
import {
  rankBudget,
  effectiveRanks,
  tradeReport,
  separateTraining,
  classSkillBonus,
} from '../src/rules.ts'
import { definition } from '../src/packages.ts'
import { sphereTraining } from '../src/training.ts'
import { featureActive } from '../src/progression.ts'
import { requirements, talentChoices } from '../src/talents.ts'
import { pending } from '../src/advancement.ts'
import { createSheetAPI } from '../src/api/sheet.ts'
import spheres from '../src/spheresData.json' with { type: 'json' }
import skills from '../src/tradeSkills.json' with { type: 'json' }
import facts from '../src/talentIndex.json' with { type: 'json' }

const hero = (tradition = '', level = 10) =>
  actor.parse({ classes: [{ name: 'Rogue', level }], details: { 'Trade tradition': tradition } })
const skill = (a, n) => a.skills.find((s) => s.name.toLowerCase() === n.toLowerCase())
const row = (a, sphere) => sphereTraining(a).find((t) => t.sphere === sphere)
const choice = (a, label) =>
  [...(tradeReport(a)?.choices ?? []), ...separateTraining(a).choices].find((c) => c.label === label)
function choose(a, label, value) {
  const item = choice(a, label)
  assert.ok(item?.options.includes(value), label + ' → ' + value)
  a.details[item.key] = value
}
function learn(a, sphere, name) {
  const kind = spheres[sphere].kind
  const id =
    a.spheres.find((s) => s.name === sphere)?.id ?? add(a, 'spheres', { name: sphere, origin: kind })
  if (!name) return id
  const full = Object.keys(spheres[sphere].talents).find((t) => t.split(/ \[| \(/)[0] === name)
  assert.ok(full, name)
  add(a, 'features', { name: full, category: kind + ' talent', sphere: id })
  return a.features.at(-1)
}
const offered = (a, sphere, name) =>
  talentChoices(a).some((t) => t.sphere === sphere && t.name.split(/ \[| \(/)[0] === name)

test('Loner, Greenskeeper and Strongarm respect base modifiers, manual totals and retraining', () => {
  const a = hero('Ensouled Muscle [DRS]')
  const heal = skill(a, 'Heal'),
    fly = skill(a, 'Fly')
  a.scores[2].base = 18
  a.scores[0].base = 22
  assert.equal(skillTotal(a, heal), 0)
  choose(a, 'Loner skill', 'Heal')
  choose(a, 'Greenskeeper skill', 'Knowledge (nature)')
  choose(a, 'Strongarm skill', 'Fly')
  assert.equal(skillTotal(a, heal), 4)
  assert.deepEqual(skillAbility(a, fly), { ability: 'STR', mod: 6, source: 'Strongarm' })
  assert.equal(fly.ability, 'DEX')
  assert.equal(skillTotal(a, skill(a, 'Ride')), 0)
  a.scores[4].mod = 7
  assert.equal(skillAbility(a, heal).ability, 'WIS')
  assert.equal(skillTotal(a, skill(a, 'Knowledge (Nature)')), 7)
  a.scores[4].mod = 0
  heal.override = 24
  assert.equal(skillTotal(a, heal), 24)
  heal.override = ''
  a.details['Trade tradition'] = ''
  assert.equal(skillTotal(a, heal), 0)
  a.details['Trade tradition'] = 'Ensouled Muscle [DRS]'
  assert.equal(skillTotal(a, heal), 4)
})

test('every repeatable ability talent switches from one to all and reverts on archive', () => {
  for (const [full, anchor] of Object.entries(spheres.Vocation.talents)) {
    if (!full.includes('(trade)') || !facts.Vocation[anchor]?.[1] || full.startsWith('Dilettante'))
      continue
    const name = full.split(' (')[0]
    const a = hero('Custom')
    choose(a, 'Trade talent 1', name)
    const label = name + ' skill'
    const options = choice(a, label).options
    assert.ok(options.length >= 2 && options.every((n) => skills[name].includes(n)), name)
    choose(a, label, options[0])
    assert.deepEqual(tradeReport(a).adjustments[0].skills, [options[0]])
    const id = add(a, 'spheres', { name: 'Vocation', origin: 'Granted', grantSource: 'Custom' })
    assert.ok(offered(a, 'Vocation', name))
    const second = learn(a, 'Vocation', name)
    assert.equal(second.sphere, id)
    assert.equal(choice(a, label), undefined)
    const effect = tradeReport(a).adjustments[0]
    if (name === 'Dazzler') {
      assert.deepEqual(options, ['Fly', 'Stealth'])
      assert.deepEqual(effect.skills, ['Bluff', 'Fly', 'Knowledge (nobility)', 'Stealth'])
      assert.deepEqual(effect.abilities, ['DEX', 'CHA'])
    } else assert.deepEqual(effect.skills, options)
    assert.ok(!offered(a, 'Vocation', name))
    assert.ok(!choice(a, 'Trade talent 2').options.includes(name))
    second.archived = true
    assert.equal(choice(a, label).selected, options[0])
  }
})

test('paid Vocation talents outside a tradition, distinct choices and conditional checks', () => {
  const a = hero()
  a.scores[5].base = 20
  learn(a, 'Vocation', 'Storyteller')
  learn(a, 'Vocation', 'Entertainer')
  choose(a, 'Storyteller skill 1', 'Knowledge (local)')
  assert.ok(!choice(a, 'Storyteller skill 2').options.includes('Knowledge (local)'))
  choose(a, 'Storyteller skill 2', 'Knowledge (history)')
  assert.equal(skillTotal(a, skill(a, 'Knowledge (Local)')), 5)
  assert.equal(skillTotal(a, skill(a, 'Knowledge (Nobility)')), 0)
  choose(a, 'Entertainer skill', 'Escape Artist')
  const action = separateTraining(a).adjustments.find((x) => x.talent === 'Entertainer')
  assert.equal(skillTotal(a, skill(a, 'Escape Artist')), 0)
  a.details[action.key] = 'yes'
  assert.equal(skillTotal(a, skill(a, 'Escape Artist')), 5)
  assert.ok(classSkillBonus(a, 'Escape Artist') > 0)
  learn(a, 'Vocation', 'Doctor')
  a.scores[3].base = 16
  assert.equal(skillTotal(a, skill(a, 'Heal')), 3)
})

test('Virtuoso offers only specific trained Perform skills, including Performance grants', () => {
  const a = hero('Charming Actor', 4)
  a.scores[1].base = 18
  skill(a, 'Perform').ranks = 3
  add(a, 'skills', { name: 'Perform (dance)', ability: 'CHA' })
  add(a, 'skills', { name: 'Perform (sing)', ability: 'CHA', ranks: 1 })
  assert.deepEqual(choice(a, 'Virtuoso skill').options, ['Perform (sing)'])
  choose(a, 'Automatic skill', 'Performance (act)')
  choose(a, 'Performance associated skill', 'Perform (comedy)')
  assert.deepEqual(choice(a, 'Virtuoso skill').options, ['Perform (comedy)', 'Perform (sing)'])
  choose(a, 'Virtuoso skill', 'Perform (comedy)')
  add(a, 'skills', { name: 'Perform (comedy)', ability: 'CHA' })
  const comedy = skill(a, 'Perform (comedy)')
  assert.equal(skillTotal(a, comedy), 4 + 4 + 3)
  assert.equal(comedy.ranks, 0)
  assert.equal(skillTotal(a, skill(a, 'Perform (sing)')), 4)
  choose(a, 'Performance associated skill', 'Perform (act)')
  assert.equal(choice(a, 'Virtuoso skill').selected, '')
  assert.equal(skillTotal(a, comedy), 0)
  assert.ok(pending(a, []).some((c) => c.label.endsWith('Virtuoso skill')))
  comedy.ranks = 1
  assert.equal(skillTotal(a, comedy), 8)
})

test('Faction from a tradition gates tagged, either-package, both-package and ranked talents', () => {
  const a = hero('Mercenary')
  assert.ok(pending(a, []).some((c) => c.label.endsWith('Faction package')))
  assert.equal(offered(a, 'Faction', 'Armed Retainer'), false)
  choose(a, 'Faction package', 'Retainer')
  add(a, 'skills', { name: 'Profession (soldier)', ability: 'WIS' })
  assert.ok(!choice(a, 'Faction associated skill').options.includes('Appraise'))
  choose(a, 'Faction associated skill', 'Profession (soldier)')
  assert.equal(effectiveRanks(a, 'Profession (soldier)'), 5)
  assert.ok(offered(a, 'Faction', 'Armed Retainer'))
  assert.ok(offered(a, 'Faction', 'Travel Papers'))
  assert.ok(!offered(a, 'Faction', 'Magical Armory'))
  assert.ok(!offered(a, 'Faction', 'Inspector Retainer'))
  skill(a, 'Knowledge (Religion)').ranks = 10
  assert.ok(offered(a, 'Faction', 'Bound Retainer'))
  add(a, 'spheres', { name: 'Faction', origin: 'Granted', grantSource: 'Mercenary' })
  const rogue = learn(a, 'Faction', 'Roguish Retainer')
  assert.ok(!offered(a, 'Faction', 'Inspector Retainer'))
  assert.ok(!offered(a, 'Faction', 'Retainer Detail'))
  learn(a, 'Faction', 'Armed Retainer')
  assert.ok(offered(a, 'Faction', 'Retainer Detail'))
  const extra = learn(a, 'Faction', 'Extra Faction Package')
  assert.ok(offered(a, 'Faction', 'Inspector Retainer'))
  assert.ok(!offered(a, 'Faction', 'Extra Faction Package'))
  assert.equal(effectiveRanks(a, 'Appraise'), 10)
  extra.archived = true
  choose(a, 'Faction package', 'Supply')
  assert.equal(featureActive(a, rogue), false)
  assert.equal(effectiveRanks(a, 'Appraise'), 5)
  assert.equal(effectiveRanks(a, 'Profession (soldier)'), 0)
  assert.ok(!offered(a, 'Faction', 'Bound Retainer'))
  assert.ok(offered(a, 'Faction', 'Magical Armory'))
  assert.ok(offered(a, 'Faction', 'Travel Papers'))
  choose(a, 'Faction package', 'Retainer')
  assert.equal(featureActive(a, rogue), true)
  assert.equal(effectiveRanks(a, 'Profession (soldier)'), 10)
  const saved = importSheet({ version: 1, hero: copy(a) })
  assert.deepEqual(tradeReport(saved.hero), tradeReport(a))
})

test('fixed packages and alternate starts take precedence over a saved package', () => {
  const a = hero('Guild Artist')
  a.details['Faction package'] = 'Retainer'
  assert.deepEqual(row(a, 'Faction').packages, ['Supply'])
  assert.equal(choice(a, 'Faction package'), undefined)
  assert.equal(effectiveRanks(a, 'Appraise'), 5)
  a.details['Trade tradition'] = 'Keeper'
  choose(a, 'Adroit bonus', 'Herbalism: Expanded Herbalist')
  assert.deepEqual(row(a, 'Herbalism').packages, ['Herbal', 'Remedy'])
  assert.equal(effectiveRanks(a, 'Handle Animal'), 10)
  assert.equal(effectiveRanks(a, 'Heal'), 10)
  assert.equal(effectiveRanks(a, 'Profession (herbalist)'), 0)
})

test('all package menus match expansion talents and acquire distinct packages up to capacity', () => {
  let total = 0
  for (const sphere of Object.keys(spheres)) {
    const def = definition(sphere)
    if (!def) continue
    total++
    const a = hero()
    learn(a, sphere)
    const names = Object.keys(def.packages)
    assert.deepEqual(choice(a, sphere + ' package').options, names)
    choose(a, sphere + ' package', names[0])
    const training = () => row(a, sphere)
    for (let i = 1; i < names.length; i += def.count ?? 1) {
      assert.ok(offered(a, sphere, def.expansion), sphere + ' · ' + def.expansion)
      learn(a, sphere, def.expansion)
      for (let j = i; j < Math.min(i + (def.count ?? 1), names.length - 1); j++) {
        const label = sphere + ' package ' + (j + 1)
        assert.deepEqual(choice(a, label).options, names.slice(j))
        choose(a, label, names[j])
      }
    }
    assert.deepEqual(training().packages, names)
    assert.ok(!offered(a, sphere, def.expansion))
    for (const name of names)
      assert.equal(requirements(a).check('(' + name.toLowerCase() + ') package', sphere), true, sphere)
  }
  assert.equal(total, 14)
})

test('independent packages limit skill menus, grant ranks once and share a competence bonus', () => {
  const a = hero('', 8)
  learn(a, 'Navigation')
  choose(a, 'Navigation package', 'Nautical')
  assert.deepEqual(choice(a, 'Navigation associated skill').options, ['Profession (sailor)', 'Swim'])
  choose(a, 'Navigation associated skill', 'Swim')
  skill(a, 'Swim').ranks = 2
  assert.equal(effectiveRanks(a, 'Swim'), 7)
  assert.equal(rankBudget(a, 0).spent, 2)
  learn(a, 'Athletics')
  choose(a, 'Athletics package', 'Swim')
  assert.equal(skillTotal(a, skill(a, 'Swim')), 7 + 4 + classSkillBonus(a, 'Swim'))
  learn(a, 'Navigation', 'Expanded Wayfarer')
  choose(a, 'Navigation package 2', 'Urban')
  choose(a, 'Navigation · Urban associated skill', 'Acrobatics')
  assert.equal(effectiveRanks(a, 'Acrobatics'), 8)
  assert.equal(effectiveRanks(a, 'Swim'), 8)
  assert.equal(skill(a, 'Swim').ranks, 2)
  learn(a, 'Artifice')
  choose(a, 'Artifice package', 'Gear')
  assert.ok(!choice(a, 'Artifice associated skill').options.includes('Artistry (literature)'))
  choose(a, 'Artifice associated skill', 'Craft (traps)')
  assert.ok(
    requirements(a).check('Associated skill 5 ranks, Artifice sphere ((gear) package)', 'Artifice'),
  )
  choose(a, 'Artifice package', 'Artwork')
  assert.equal(effectiveRanks(a, 'Craft (traps)'), 0)
  assert.equal(choice(a, 'Artifice associated skill').selected, '')
})

test('package requirements support cross-sphere, alternate spellings, and explicit AND or OR', () => {
  const a = hero()
  for (const sphere of ['Leadership', 'Nature', 'Athletics', 'Alchemy', 'Pilot']) learn(a, sphere)
  choose(a, 'Leadership package', 'Follower')
  choose(a, 'Nature package', 'Fire')
  choose(a, 'Athletics package', 'Fly')
  choose(a, 'Alchemy package', 'Formulae')
  choose(a, 'Pilot package', 'Stellar')
  const check = (text, sphere = 'Weather') => requirements(a).check(text, sphere)
  assert.equal(check('Leadership sphere, (followers) package', 'Leadership'), true)
  assert.equal(check('Alchemy sphere (formulae) package'), true)
  assert.equal(check('Athletics sphere ((leap) package)', 'Boxing'), false)
  assert.equal(check('Athletics sphere ((fly) package or Ace Pilot)'), true)
  assert.equal(check('Stellar Package', 'Pilot'), true)
  const both = 'Nature sphere ((fire) and (water) package)'
  assert.equal(check(both), false)
  learn(a, 'Nature', 'Expanded Geomancing')
  choose(a, 'Nature package 2', 'Water')
  assert.equal(check(both), true)
  assert.equal(check('Nature sphere ((fire) package, (earth) package)'), false)
})

test('the static API reports base and applied abilities and offers the same skill choices', () => {
  const api = createSheetAPI(() => {})
  const scores = hero().scores
  scores[2].base = 18
  api.create({
    scores,
    classes: [{ name: 'Rogue', level: 6 }],
    spheres: [{ name: 'Faction', origin: 'Skill' }],
    details: { 'Trade tradition': 'Ensouled Muscle [DRS]' },
  })
  const before = api.calculate().hero
  const pick = before.tradeTradition.choices.find((c) => c.label === 'Loner skill')
  const pack = before.sphereChoices.choices.find((c) => c.label === 'Faction package')
  api.update({ details: { [pick.key]: 'Heal', [pack.key]: 'Supply' } })
  const result = api.calculate().hero
  assert.equal(result.skills.find((s) => s.name === 'Appraise').ranks, 5)
  const heal = result.skills.find((s) => s.name === 'Heal')
  assert.equal(heal.baseAbility, 'WIS')
  assert.equal(heal.ability, 'CON')
  assert.equal(heal.abilitySource, 'Loner')
  assert.equal(heal.total, 4)
  assert.ok(
    result.tradeTradition.adjustments.some((r) => r.talent === 'Loner' && r.skills.includes('Heal')),
  )
})

test('Master Of Elements counts for spirit talents only and caps at two copies', () => {
  const a = hero()
  learn(a, 'Nature')
  choose(a, 'Nature package', 'Earth')
  learn(a, 'Nature', 'Master Of Elements')
  choose(a, 'Nature spirit package 1', 'Water')
  assert.ok(!choice(a, 'Nature spirit package 2').options.includes('Water'))
  assert.ok(!choice(a, 'Nature spirit package 2').options.includes('Earth'))
  assert.ok(offered(a, 'Nature', 'Aquatic Adept'))
  assert.ok(!offered(a, 'Nature', 'Water Mastery'))
  assert.equal(requirements(a).check('Nature sphere ((water) package)', 'Weather'), false)
  assert.equal(requirements(a).check('Nature sphere ((water) package)', 'Nature', true), true)
  learn(a, 'Nature', 'Master Of Elements')
  assert.equal(row(a, 'Nature').spirit.length, 5)
  assert.equal(offered(a, 'Nature', 'Master Of Elements'), false)
  assert.equal(offered(a, 'Nature', 'Water Mastery'), false)
})

test('package tags gate adroit picks, and mixed combat and skill ranks never stack', () => {
  const a = hero('Custom', 8)
  choose(a, 'Automatic skill', 'Faction')
  choose(a, 'Faction package', 'Supply')
  assert.ok(!choice(a, 'Adroit bonus').options.includes('Faction: Specialist Liaison'))
  choose(a, 'Faction package', 'Retainer')
  choose(a, 'Adroit bonus', 'Faction: Specialist Liaison')
  choose(a, 'Faction associated skill', 'Knowledge (local)')
  assert.equal(effectiveRanks(a, 'Knowledge (Local)'), 8)
  choose(a, 'Faction package', 'Supply')
  assert.equal(choice(a, 'Adroit bonus').selected, '')
  assert.equal(effectiveRanks(a, 'Knowledge (Local)'), 0)
  choose(a, 'Automatic skill', 'Bluster')
  choose(a, 'Bluster associated skill', 'Bluff')
  learn(a, 'Fencing')
  const bluff = skill(a, 'Bluff')
  assert.equal(skillTotal(a, bluff), 5 + 4 + classSkillBonus(a, 'Bluff'))
})

test('second Performance package grants a separate skill and multiple sources use the best modifier', () => {
  const a = hero('Custom', 8)
  choose(a, 'Trade talent 1', 'Loner')
  choose(a, 'Trade talent 2', 'Doctor')
  choose(a, 'Loner skill', 'Heal')
  a.scores[2].base = 16
  a.scores[3].base = 18
  assert.equal(skillAbility(a, skill(a, 'Heal')).source, 'Doctor')
  learn(a, 'Performance')
  choose(a, 'Performance package', 'Act')
  choose(a, 'Performance associated skill', 'Perform (comedy)')
  assert.ok(offered(a, 'Performance', 'A Gilded Tower'))
  assert.ok(!offered(a, 'Performance', 'Pleasant Serenade'))
  learn(a, 'Performance', 'Expanded Repertoire')
  choose(a, 'Performance package 2', 'Lyric')
  choose(a, 'Performance · Lyric associated skill', 'Perform (sing)')
  assert.equal(effectiveRanks(a, 'Perform (sing)'), 8)
  assert.equal(effectiveRanks(a, 'Perform (comedy)'), 8)
  assert.ok(offered(a, 'Performance', 'Pleasant Serenade'))
})

test('unselected packages block catalog prerequisites while explicit alternatives still qualify', () => {
  const a = actor.parse({ classes: [{ name: 'Incanter', level: 20 }] })
  for (const [name, data] of Object.entries(spheres)) add(a, 'spheres', { name, origin: data.kind })
  for (const s of a.skills) s.ranks = 20
  const { check } = requirements(a)
  let checked = 0
  for (const [sphere, data] of Object.entries(facts)) {
    for (const [raw] of Object.values(data)) {
      if (!/package/i.test(raw)) continue
      assert.equal(check(raw, sphere), false, sphere + ' · ' + raw)
      checked++
    }
  }
  assert.ok(checked >= 80)
  learn(a, 'Athletics', 'Ace Pilot')
  assert.equal(requirements(a).check('Athletics sphere ((fly) package or Ace Pilot)', 'Athletics'), true)
  a.details['Beastmastery package'] = 'Ride'
  const rider = 'Athletics sphere, Beastmastery sphere ((ride) package), Mounted Athlete'
  assert.equal(requirements(a).check(rider, 'Beastmastery'), undefined)
  add(a, 'features', { name: 'Mounted Athlete', category: 'Feat' })
  assert.equal(requirements(a).check(rider, 'Beastmastery'), true)
})

test('all rank-granting base spheres supply ranks without spending ordinary or restricted points', () => {
  // One legal association per sphere, including named specialties absent from a fresh sheet.
  const grants = {
    Alchemy: ['Craft (alchemy)', 'Poison'],
    Artifice: ['Craft (armor)', 'Gear'],
    Athletics: ['Climb', 'Climb'],
    Beastmastery: ['Ride', 'Ride'],
    Bluster: ['Intimidate'],
    'Body Control': ['Escape Artist'],
    Communication: ['Linguistics'],
    Faction: ['Appraise', 'Supply'],
    Fencing: ['Bluff'],
    Gladiator: ['Intimidate'],
    Herbalism: ['Heal', 'Remedy'],
    Infiltration: ['Disable Device'],
    Investigation: ['Sense Motive'],
    Leadership: ['Diplomacy', 'Cohort'],
    Navigation: ['Swim', 'Nautical'],
    Occultism: ['Knowledge (arcana)'],
    Performance: ['Perform (dance)', 'Dance'],
    Pilot: ['Ride', 'Terrestrial'],
    Scoundrel: ['Sleight of Hand'],
    Scout: ['Stealth'],
    Spellhacking: ['Use Magic Device'],
    Study: ['Knowledge (Local)'],
    Subterfuge: ['Disguise'],
    Survivalism: ['Survival', 'Harvest'],
    Tech: ['Craft (mechanical)'],
    Tinker: ['Craft (mechanical)', 'Modification'],
    Trap: ['Craft (traps)'],
    Warleader: ['Diplomacy'],
  }
  for (const [sphere, [name, pack]] of Object.entries(grants)) {
    const a = hero('', 8)
    a.optionalRules = { backgroundSkills: true, jobSkillPoint: true }
    skill(a, 'Heal').ranks = 1
    const before = rankBudget(a, 0)
    learn(a, sphere)
    if (pack) choose(a, sphere + ' package', pack)
    if (!skill(a, name)) add(a, 'skills', { name })
    const label = sphere + ' associated skill'
    if (choice(a, label)) choose(a, label, name)
    assert.equal(effectiveRanks(a, name), name === 'Heal' ? 6 : 5, sphere)
    assert.deepEqual(rankBudget(a, 0), before, sphere)
    a.classes[0].level = 2
    assert.equal(effectiveRanks(a, name), 2, sphere)
    assert.equal(rankBudget(a, 0).spent, 1, sphere)
  }
})

test('an additional paid rank builds on a grant and survives changes to the sphere', () => {
  const a = hero('', 8)
  const dip = skill(a, 'Diplomacy')
  dip.ranks = 1
  const initial = rankBudget(a, 0)
  learn(a, 'Warleader')
  assert.equal(effectiveRanks(a, dip.name), 6)
  assert.ok(requirements(a).check('Diplomacy 6 ranks', 'Warleader'))
  assert.deepEqual(rankBudget(a, 0), initial)
  const talent = learn(a, 'Warleader', 'Breath Support')
  assert.equal(effectiveRanks(a, dip.name), 8)
  assert.deepEqual(rankBudget(a, 0), initial)
  talent.archived = true
  assert.equal(effectiveRanks(a, dip.name), 6)
  a.spheres = []
  assert.equal(effectiveRanks(a, dip.name), 1)
  assert.deepEqual(rankBudget(a, 0), initial)
})

test('the API separates manual allocations from trade and purchased grants at the rank cap', () => {
  const api = createSheetAPI(() => {})
  api.create({
    classes: [{ name: 'Rogue', level: 8 }],
    details: { 'Trade tradition': 'Thief', 'Performance package': 'Dance' },
    spheres: [
      { name: 'Performance', origin: 'Skill' },
      { name: 'Scoundrel', origin: 'Combat' },
    ],
    skills: [
      { name: 'Perform (dance)' },
      { name: 'Sleight of Hand' },
      { name: 'Disable Device', ranks: 4 },
    ],
  })
  api.setRules({ jobSkillPoint: true, backgroundSkills: true })
  const { skills, rankBudget: budget } = api.calculate().hero
  assert.deepEqual(
    skills.map((s) => [s.paidRanks, s.sphereRanks, s.ranks, s.excessPaidRanks]),
    [
      [0, 5, 5, 0],
      [0, 5, 5, 0],
      [4, 5, 8, 1],
    ],
  )
  assert.equal(budget.spent, 4)
  assert.equal(budget.left, budget.normal - 4)
  assert.equal(budget.backgroundUsed, 0)
  assert.equal(budget.jobUsed, 0)
  api.update({ details: { 'Trade tradition': '' } })
  assert.equal(api.calculate().hero.skills[2].ranks, 4)
})

test('secondary skill grants use the sphere rank calculation and can be archived', () => {
  for (const [sphere, talent, skillName] of [
    ['Bluster', 'Skilled Bluster', 'Intimidate'],
    ['Infiltration', 'Skilled Sneak', 'Stealth'],
    ['Navigation', 'Experienced Navigator', 'Knowledge (Geography)'],
    ['Spellhacking', 'Innate Spellhacking', 'Spellcraft'],
  ]) {
    const a = hero('', 12)
    const f = learn(a, sphere, talent)
    if (sphere === 'Bluster') choose(a, 'Bluster associated skill', 'Bluff')
    if (sphere === 'Navigation') choose(a, 'Navigation package', 'Urban')
    assert.equal(effectiveRanks(a, skillName), 10, talent)
    assert.equal(rankBudget(a, 0).spent, 0, talent)
    f.archived = true
    assert.equal(effectiveRanks(a, skillName), 0, talent)
  }
})

test('additional skill choices follow the package and each repeat keeps its own choice', () => {
  const a = hero('', 17)
  learn(a, 'Communication', 'Skilled Communicator')
  choose(a, 'Communication associated skill', 'Linguistics')
  const label = 'Skilled Communicator associated skill'
  assert.deepEqual(choice(a, label).options, ['Bluff', 'Diplomacy'])
  choose(a, label, 'Diplomacy')
  assert.equal(effectiveRanks(a, 'Diplomacy'), 10)
  choose(a, 'Communication associated skill', 'Diplomacy')
  assert.equal(choice(a, label).selected, '')
  const first = learn(a, 'Study', 'Focused Study')
  choose(a, 'Study associated skill', 'Knowledge (Local)')
  choose(a, 'Focused Study associated skill', 'Knowledge (Arcana)')
  assert.ok(offered(a, 'Study', 'Focused Study'))
  learn(a, 'Study', 'Focused Study')
  const second = 'Focused Study 2 associated skill'
  assert.ok(!choice(a, second).options.includes('Knowledge (Arcana)'))
  choose(a, second, 'Knowledge (Nature)')
  assert.equal(effectiveRanks(a, 'Knowledge (nature)'), 15)
  first.archived = true
  assert.equal(effectiveRanks(a, 'Knowledge (nature)'), 10)
  assert.equal(effectiveRanks(a, 'Knowledge (arcana)'), 0)
  learn(a, 'Artifice', 'Fundamental Expertise')
  choose(a, 'Artifice package', 'Gear')
  choose(a, 'Artifice associated skill', 'Craft (armor)')
  choose(a, 'Fundamental Expertise associated skill', 'Craft (bows)')
  assert.equal(effectiveRanks(a, 'Craft (bows)'), 10)
  choose(a, 'Artifice package', 'Artwork')
  assert.equal(effectiveRanks(a, 'Craft (bows)'), 0)
  learn(a, 'Navigation', 'Rudimentary Training')
  choose(a, 'Navigation package', 'Nautical')
  choose(a, 'Navigation associated skill', 'Swim')
  choose(a, 'Rudimentary Training associated skill', 'Profession (sailor)')
  assert.equal(effectiveRanks(a, 'Profession (sailor)'), 10)
  assert.equal(rankBudget(a, 0).spent, 0)
})

test('Vocation specialties and Craftsman grant one rank per Hit Die outside all budgets', () => {
  const a = hero('Chef [DRS]', 12)
  choose(a, 'Automatic skill', 'Vocation: Adept Culinarian')
  const label = 'Adept Culinarian associated skill'
  assert.deepEqual(choice(a, label).options, [
    'Profession (baker)',
    'Profession (brewer)',
    'Profession (cook)',
  ])
  choose(a, label, 'Profession (cook)')
  assert.equal(effectiveRanks(a, 'Profession (cook)'), 12)
  a.classes[0].level = 13
  assert.equal(effectiveRanks(a, 'Profession (cook)'), 13)
  a.details['Trade tradition'] = ''
  assert.equal(effectiveRanks(a, 'Profession (cook)'), 0)
  add(a, 'skills', { name: 'Craft (pipes)' })
  add(a, 'skills', { name: 'Artistry (mosaics)' })
  learn(a, 'Equipment', 'Craftsman')
  choose(a, 'Craftsman associated skill', 'Craft (pipes)')
  learn(a, 'Vocation', 'Working Folk')
  choose(a, 'Working Folk associated skill', 'Artistry (mosaics)')
  const job = learn(a, 'Vocation', 'Adept Adventurer')
  choose(a, 'Adept Adventurer associated skill', 'Profession (soldier)')
  assert.ok(offered(a, 'Vocation', 'Intermediate Daredevil'))
  for (const name of ['Craft (pipes)', 'Artistry (mosaics)', 'Profession (soldier)'])
    assert.equal(effectiveRanks(a, name), 13)
  assert.equal(rankBudget(a, 0).spent, 0)
  job.archived = true
  assert.ok(!offered(a, 'Vocation', 'Intermediate Daredevil'))
})

test('every published specialty lists its professions and grants ranks without a purchase of ranks', () => {
  const entries = Object.entries(spheres.Vocation.talents).filter(([n]) => n.includes('(specialty)'))
  assert.equal(entries.length, 14)
  for (const [name, anchor] of entries) {
    const a = hero('', 11)
    learn(a, 'Vocation', name.split(/ \[| \(/)[0])
    const slot = choice(a, name.split(/ \[| \(/)[0] + ' associated skill')
    const jobs = spheres.Vocation.specialties[anchor]
    assert.ok(slot.options.length, name)
    if (!jobs.includes('any'))
      assert.deepEqual(
        slot.options,
        jobs.map((job) => 'Profession (' + job + ')'),
      )
    for (const skillName of slot.options) {
      a.details[slot.key] = skillName
      assert.equal(effectiveRanks(a, skillName), 11, name)
      assert.equal(rankBudget(a, 0).spent, 0, name)
    }
  }
})

test('Skilled Sneak restores Disable Device when Ghost already gives Stealth', () => {
  const a = hero('Tracer', 8)
  const sphere = add(a, 'spheres', {
    name: 'Infiltration',
    origin: 'Granted',
    grantSource: 'Tracer',
    grantTradition: 'Trade tradition',
  })
  assert.equal(effectiveRanks(a, 'Stealth'), 5)
  assert.equal(effectiveRanks(a, 'Disable Device'), 0)
  add(a, 'features', { name: 'Skilled Sneak [utility]', category: 'Skill talent', sphere })
  assert.equal(effectiveRanks(a, 'Stealth'), 8)
  assert.equal(effectiveRanks(a, 'Disable Device'), 8)
  assert.equal(rankBudget(a, 0).spent, 0)
})
