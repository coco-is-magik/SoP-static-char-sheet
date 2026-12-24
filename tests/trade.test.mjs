import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actor, add, skillTotal, earned, spent, copy, importSheet, withRules } from '../src/model.ts'
import { classSkillBonus, rankBudget, effectiveRanks, tradeReport } from '../src/rules.ts'
import { eligible, featureActive, grantedSpheres } from '../src/progression.ts'
import { tradeTradition, tradeKey, tradeNames, tradeRank, tradeTalents } from '../src/trade.ts'
import { pending } from '../src/advancement.ts'
import { acquisitions } from '../src/acquisitions.ts'
import { talentSearch } from '../src/talents.ts'
import { createSheetAPI } from '../src/api/sheet.ts'
import presets from '../src/tradeTraditions.json' with { type: 'json' }
import trades from '../src/tradeSkills.json' with { type: 'json' }
import traditions from '../src/traditions.json' with { type: 'json' }
import spheres from '../src/spheresData.json' with { type: 'json' }

const make = (name, tradition = 'Thief', level = 1) =>
  actor.parse({ classes: [{ name, level }], details: { 'Trade tradition': tradition } })
const pick = (a, label, value) => {
  const slot = tradeReport(a).choices.find((c) => c.label === label)
  assert.ok(slot?.options.includes(value), label + ' → ' + value)
  a.details[slot.key] = value
}
const skill = (a, name) => a.skills.find((s) => s.name === name)

test('all published traditions offer exactly the initial package and their own adroit options', () => {
  assert.deepEqual(tradeNames, Object.keys(traditions.Skill).sort())
  assert.equal(tradeNames.length, 34)
  const vocations = Object.keys(spheres.Vocation.talents)
    .filter((k) => k.includes('(trade)'))
    .map((k) => k.split(' (trade)')[0])
  assert.deepEqual(tradeTalents, vocations)
  const names = make('Fighter').skills.map((s) => s.name.toLowerCase())
  for (const [n, skills] of Object.entries(trades)) {
    assert.ok(n === 'Dilettante' || skills.length >= 4, n)
    for (const s of skills) assert.ok(names.includes(s.toLowerCase()), n + ' · ' + s)
  }
  for (const name of tradeNames) {
    const a = make('Incanter', name)
    for (const base of presets[name].base) {
      a.details[tradeKey(name, 'Automatic skill')] = base
      const basic = tradeTradition(a)
      assert.equal(basic.grants.length, 3, name)
      assert.deepEqual(basic.trade, presets[name].trade)
      assert.ok(!basic.choices.some((c) => c.label === 'Adroit bonus'))
      assert.ok(basic.spheres.includes('Vocation'))
      a.classes[0].name = 'Agent'
      const values = tradeTradition(a).choices.find((c) => c.label === 'Adroit bonus').options
      assert.ok(values.length, name)
      for (const bonus of values) {
        a.details[tradeKey(name, 'Adroit bonus')] = bonus
        const full = tradeTradition(a)
        assert.equal(full.grants.length, 6, name + ' ' + base + ' ' + bonus)
        assert.deepEqual(full.trade.slice(0, 4), [...presets[name].trade, ...presets[name].adroit])
        for (const g of full.grants) assert.match(g.url, /^https:\/\/spheresofpower.wikidot.com\//)
      }
      a.classes[0].name = 'Incanter'
      assert.deepEqual(tradeTradition(a).grants, basic.grants)
    }
  }
})

test('trade rank depends on usual class ranks, including Bravo and custom classes', () => {
  const a = actor.parse({ details: { 'Trade tradition': 'Artist' } })
  assert.equal(eligible(a, 'Skill'), false)
  assert.equal(tradeTradition(a), undefined)
  add(a, 'classes', { name: 'Rogue', level: 0 })
  add(a, 'classes', { name: 'Fighter', level: 16, ranks: 160 })
  a.scores[3].base = 24
  const c = a.classes[1]
  for (const [name, count] of Object.entries({
    Fighter: 3,
    Wizard: 3,
    Incanter: 3,
    Conscript: 3,
    Dissident: 3,
    Bravo: 6,
    Agent: 6,
    Rogue: 6,
    Hedgewitch: 6,
    Genius: 6,
    Ranger: 6,
  })) {
    c.name = name
    assert.equal(tradeRank(a).count, count, name)
  }
  c.name = 'Custom'
  assert.equal(tradeTradition(a), undefined)
  c.choices = { 'Skill ranks per level': '5' }
  assert.equal(tradeRank(a).count, 6)
  c.choices['Skill ranks per level'] = '4'
  assert.equal(tradeRank(a).count, 3)
  c.level = 0
  assert.equal(tradeTradition(a), undefined)
})

test('exchange preserves paid ranks, manual class skills, trait grants and background rules', () => {
  const a = make('Wizard', '', 4)
  const old = skill(a, 'Spellcraft')
  old.ranks = 2
  skill(a, 'Heal').classSkill = true
  add(a, 'features', { name: 'Dangerously Curious', category: 'Trait', choices: { Catalog: 'yes' } })
  const budget = rankBudget(a, 0)
  assert.equal(skillTotal(a, old), 5)
  a.details['Trade tradition'] = 'Thief'
  assert.equal(skillTotal(a, old), 2)
  assert.equal(skillTotal(a, skill(a, 'Disable Device')), 7)
  assert.equal(classSkillBonus(a, 'Use Magic Device'), 3)
  assert.equal(skill(a, 'Heal').classSkill, true)
  assert.equal(classSkillBonus(a, 'Craft (armor)'), 3)
  assert.equal(classSkillBonus(a, 'Perform (dance)'), 3)
  assert.equal(classSkillBonus(a, 'Perception'), 3)
  assert.equal(classSkillBonus(a, 'Lore (local)'), 0)
  const bg = withRules(a, { optionalRules: { backgroundSkills: true } })
  assert.equal(classSkillBonus(bg, 'Artistry'), 3)
  assert.equal(classSkillBonus(bg, 'Lore (local)'), 3)
  assert.deepEqual(rankBudget(a, 0), budget)
  a.details['Trade tradition'] = ''
  assert.equal(skillTotal(a, old), 5)
  assert.equal(classSkillBonus(a, 'Disable Device'), 0)
  assert.deepEqual(grantedSpheres(a), [])
  const agent = make('Agent', '')
  assert.equal(classSkillBonus(agent, 'Stealth'), 3)
  agent.details['Trade tradition'] = 'Artist'
  assert.equal(classSkillBonus(agent, 'Stealth'), 0)
})

test('one extra Vocation talent per additional class, separate from gaining the higher tier', () => {
  const a = make('Wizard', 'Thief', 2)
  add(a, 'classes', { name: 'Fighter', level: 3 })
  assert.equal(tradeRank(a).count, 3)
  a.classes[1].name = 'Incanter'
  assert.equal(tradeRank(a).count, 6)
  a.details['Level 2'] = a.classes[0].id
  a.details['Level 3'] = a.classes[1].id
  pick(a, 'Incanter · Multiclass trade talent', 'Guard')
  pick(a, 'Adroit bonus', 'Infiltration: Light Touch')
  const report = tradeReport(a)
  assert.equal(report.grants.length, 7)
  assert.deepEqual(
    report.grants.map((g) => g.level),
    [1, 1, 1, 3, 3, 3, 3],
  )
  assert.equal(classSkillBonus(a, 'Spellcraft'), 0)
  assert.equal(classSkillBonus(a, 'Sense Motive'), 3)
  assert.equal(effectiveRanks(a, 'Disable Device'), 5)
  assert.ok(
    !talentSearch(a).some(
      (t) => t.name.startsWith('Light Touch') || t.name.startsWith('Burglar (trade)'),
    ),
  )
  add(a, 'classes', { name: 'Incanter', level: 1 })
  assert.equal(tradeReport(a).multiclass, 1)
  a.classes[1].level = 0
  a.classes[2].level = 0
  assert.equal(tradeReport(a).grants.length, 3)
  assert.equal(classSkillBonus(a, 'Sense Motive'), 0)
  assert.equal(classSkillBonus(a, 'Spellcraft'), 0)
})

test('custom choices respect overlap limits and the class bonus requires ranks', () => {
  const a = make('Fighter', 'Custom')
  pick(a, 'Trade talent 1', 'Anthropologist')
  pick(a, 'Trade talent 2', 'Archaeologist')
  pick(a, 'Automatic skill', 'Body Control')
  assert.equal(tradeReport(a).grants.length, 3)
  const history = skill(a, 'Knowledge (History)')
  assert.equal(skillTotal(a, history), 0)
  history.ranks = 1
  assert.equal(skillTotal(a, history), 5)
  const swap = tradeReport(a).swaps[0]
  assert.ok(swap.options.includes('Heal'))
  a.details[swap.key] = 'Heal'
  assert.equal(skillTotal(a, history), 4)
  assert.equal(classSkillBonus(a, 'Heal'), 3)
  assert.equal(tradeReport(a).used, 1)
  assert.equal(tradeReport(a).limit, 1)
  a.details[swap.key] = 'Craft'
  assert.equal(tradeReport(a).used, 0)
  assert.equal(skillTotal(a, history), 5)
  a.details['Trade tradition'] = ''
  assert.equal(classSkillBonus(a, 'Knowledge (History)'), 0)
})

test('adroit grants and ranks follow saved choices without consuming ordinary talent allowances', () => {
  const a = make('Rogue', 'Thief', 8)
  assert.ok(pending(a, []).some((s) => s.label.includes('Adroit bonus')))
  const budget = a.budgets.find((b) => b.name === 'Skill talents')
  assert.equal(earned(a, budget), 0)
  pick(a, 'Adroit bonus', 'Infiltration: Light Touch')
  assert.equal(effectiveRanks(a, 'Disable Device'), 8)
  assert.equal(spent(a, budget.id), 0)
  assert.equal(acquisitions(a).filter((g) => g.granted).length, 6)
  pick(a, 'Adroit bonus', 'Subterfuge')
  assert.equal(effectiveRanks(a, 'Disable Device'), 5)
  assert.equal(effectiveRanks(a, 'Disguise'), 5)
  const sphere = add(a, 'spheres', { name: 'Subterfuge', origin: 'Granted', grantSource: 'Thief' })
  add(a, 'features', { category: 'Skill talent', sphere, name: 'Example', budget: budget.id })
  assert.equal(spent(a, budget.id), 1)
  assert.equal(effectiveRanks(a, 'Disguise'), 8)
  a.classes[0].name = 'Wizard'
  assert.equal(featureActive(a, a.features[0]), false)
  a.classes[0].name = 'Rogue'
  assert.equal(featureActive(a, a.features[0]), true)
  const saved = importSheet({ version: 1, hero: copy(a) })
  assert.deepEqual(tradeReport(saved.hero), tradeReport(a))
})

test('scripts can discover and complete a trade with the same rules', () => {
  const api = createSheetAPI(() => {})
  api.create({ classes: [{ name: 'Ranger' }], details: { 'Trade tradition': 'Aerialist' } })
  const info = api.calculate().hero.tradeTradition
  assert.equal(info.rank, 'Adroit')
  const choice = info.choices.find((x) => x.label === 'Adroit bonus')
  api.update({ details: { [choice.key]: 'Bluster' } })
  const report = api.calculate().hero
  assert.equal(report.tradeTradition.grants.length, 6)
  assert.ok(report.spheres.includes('Bluster'))
  assert.equal(report.skills.find((s) => s.name === 'Handle Animal').classBonus, 4)
  api.update({ details: { 'Trade tradition': '' } })
  assert.equal(api.calculate().hero.tradeTradition, null)
})

test('a purchased sphere stays paid and offers a same-sphere replacement', () => {
  const a = make('Rogue', 'Thief')
  const budget = a.budgets.find((b) => b.name === 'Skill talents')
  add(a, 'spheres', { name: 'Infiltration', origin: 'Skill' })
  const label = 'Replace Infiltration · Infiltration'
  assert.equal(spent(a, budget.id), 1)
  pick(a, label, 'Light Touch')
  assert.equal(spent(a, budget.id), 1)
  assert.ok(tradeTradition(a).grants.some((g) => g.name.startsWith('Light Touch')))
  a.details['Trade tradition'] = ''
  assert.equal(spent(a, budget.id), 1)
})

test('two associated spheres share a rank cap and apply a single competence bonus', () => {
  const a = make('Rogue', 'Physician', 6)
  pick(a, 'Adroit bonus', 'Investigation (Unorthodox Methods, Assess Physicality)')
  assert.equal(effectiveRanks(a, 'Heal'), 5)
  assert.equal(skillTotal(a, skill(a, 'Heal')), 5 + classSkillBonus(a, 'Heal') + 3)
})
