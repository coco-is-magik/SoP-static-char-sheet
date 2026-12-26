import test from 'node:test'
import assert from 'node:assert/strict'
import { createSheetAPI } from '../src/api/sheet.ts'
import { featUrls, requiresFeat, searchFeat } from '../src/featCatalog.ts'

test('PC sphere feat search and repeatable talent purchases work without any companion', () => {
  assert.match(featUrls['Tabulated Mind'], /divination#toc\d+$/)
  assert.equal(requiresFeat('Tabulated Mind'), 'Divination sphere.')
  assert.ok(searchFeat('Tabulated Mind', 'divination mind'))
  assert.match(requiresFeat('Extra Magic Talent'), /Basic Magic Training/)
  assert.match(featUrls['Extra Combat Talent'], /practitioner-feats/)
  assert.match(featUrls['Extra Skill Talent'], /operative-feats/)

  const api = createSheetAPI()
  const doc = api.create({
    name: 'Reader',
    classes: [{ name: 'Incanter', level: 6 }],
    spheres: [{ name: 'Divination', origin: 'Magic' }],
  })
  const before = api.calculate(doc).hero.budgets
  const picks = ['Extra Magic Talent', 'Tabulated Mind', 'Extra Combat Talent', 'Extra Magic Talent']
  const budget = doc.hero.budgets.find((b) => b.name === 'Feats').id
  for (const name of picks) doc.hero.features.push({ name, category: 'Feat', budget })
  api.load(doc)
  const result = api.calculate()
  assert.equal(result.companions.length, 0)
  for (const [name, change] of [
    ['Magic talents', 2],
    ['Combat talents', 1],
  ]) {
    const original = before.find((b) => b.name === name)
    const next = result.hero.budgets.find((b) => b.name === name)
    assert.equal(next.earned, original.earned + change)
    assert.equal(next.spent, original.spent)
  }
  assert.equal(result.hero.budgets.find((b) => b.name === 'Feats').spent, 4)
})
