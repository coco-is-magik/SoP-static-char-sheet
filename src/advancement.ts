import { oathLedger } from './oathLedger.ts'
import { innateCurse } from './innateCurse.ts'
import { activeAlternates, detailedAncestry, racialFields } from './ancestry.ts'
import { traitFields } from './traitChoices.ts'
import { backgroundEffect, inactivePath } from './adventurePath.ts'
import type { Actor } from './model.ts'
import { validSlot, allocations } from './slots.ts'
import { hedge, hedgeClass, hedgePaths } from './hedge.ts'
import { racialFeats, chosenSkill } from './acquisitions.ts'
import { roster, freeFormSlots } from './roster.ts'
import { tradeKey } from './trade.ts'
import { tradeReport, separateTraining } from './rules.ts'
import { featureActive, sphereActive } from './progression.ts'
import { definition } from './packages.ts'

export function pending(a: Actor, cards: Actor[]) {
  const out: { label: string; tab: string; target: string }[] = []
  const need = (label: string, tab: string, target = '') => out.push({ label, tab, target })
  const ledger = oathLedger(a)
  for (const row of [...ledger.oaths, ...ledger.boons])
    if (row.issue) need(row.name + ' · ' + row.issue, 'Abilities', 'oaths')
  const curse = innateCurse(a)
  if (curse?.issue) need('Innate Curse · ' + curse.issue, 'Spheres', 'innate-curse')
  const trade = tradeReport(a)
  if (
    trade?.name === 'Custom' &&
    a.details[tradeKey('Custom', 'Automatic skill')] === 'Skill feat' &&
    !a.details[tradeKey('Custom', 'Skill feat')]?.trim()
  )
    need('Trade tradition · Skill feat', 'Spheres', 'trade-tradition')
  for (const slot of trade?.choices ?? [])
    if (!slot.selected) need('Trade tradition · ' + slot.label, 'Spheres', 'trade-tradition')
  const h = hedge(a, true),
    c = hedgeClass(a)
  if (c)
    for (const k of hedgePaths(c))
      if (
        !h.full.includes(c.choices?.[k] || '') ||
        (k === 'Path 2' && c.choices?.['Path 1'] === c.choices?.[k])
      )
        need('Hedgewitch · ' + k, 'Overview', 'hedge-' + k)
  for (const s of [...h.slots, ...h.settings])
    if (!s.active)
      need(
        'Hedgewitch · ' +
          (s.key.startsWith('Extra Secret') ? 'Extra Secret' : s.key) +
          (s.choice ? ' · review ' + s.choice : ''),
        'Advancement',
        'hedge-' + s.key,
      )
  for (const s of allocations(a).slots)
    if (!s.assigned) need(s.source + ' · ' + s.kind, 'Abilities', 'bonus-' + s.id)
  if (detailedAncestry(a))
    for (const trait of activeAlternates(a))
      for (const field of racialFields(a, trait))
        if (!field.selected.trim())
          need(trait + ' · choose ' + field.label.toLowerCase(), 'Abilities', 'racial-traits')
  for (const g of racialFeats(a))
    if (g.options.length && !g.choice)
      need(g.name + ' · ' + g.source + ' ' + g.level, 'Abilities', g.key)
  for (const f of a.features) {
    if (f.archived || inactivePath(a, f)) continue
    if (f.category === 'Trait' && f.choices?.AdventurePath && !backgroundEffect(a, f.name, f.choices))
      need(f.name + ' · choose a benefit', 'Overview', 'trait-' + f.id)
    if (f.category === 'Trait' && f.choices?.Catalog === 'yes' && !f.choices.AdventurePath) {
      for (const field of traitFields(a, f.name, f.choices)) {
        const value = f.choices[field.key]
        if (!field.optional && !(field.free ? value?.trim() : field.options.includes(value)))
          need(f.name + ' · choose ' + field.label.toLowerCase(), 'Overview', 'trait-' + f.id)
      }
    }
    if (!validSlot(a, f)) need('Review bonus source · ' + f.name, 'Abilities', 'record-' + f.id)
    if (/^skill focus$/i.test(f.name) && !chosenSkill(a, f))
      need('Skill Focus · choose skill', 'Abilities', 'record-' + f.id)
  }
  for (const choice of separateTraining(a).choices) {
    if (choice.selected) continue
    if (['Beastmastery package', 'Leadership package'].includes(choice.label))
      need(choice.label.split(' ')[0] + ' · initial package', 'Companions', 'roster')
    else need(choice.label, 'Spheres', 'sphere-choices')
  }
  for (const f of a.features) {
    if (f.archived || !f.sphere || !f.category.endsWith(' talent') || featureActive(a, f)) continue
    const sphere = a.spheres.find((s) => s.id === f.sphere)
    if (sphere && definition(sphere.name) && sphereActive(a, sphere))
      need(
        'Check package · ' + f.name,
        'Spheres',
        trade?.training.some((t) => t.sphere === sphere.name) ? 'trade-tradition' : 'sphere-choices',
      )
  }
  const r = roster(a, cards)
  if (r.open) need('Conjuration · ' + r.open + ' open companion slot(s)', 'Companions', 'roster')
  if (r.pet && !r.combined && !cards.some((c) => c.details.Source === 'Pet'))
    need('Pet · attach a card', 'Companions', 'roster')
  if (r.familiar && !cards.some((c) => c.details.Source === 'Familiar'))
    need('Familiar · attach a card', 'Companions', 'roster')
  for (const p of r.animals)
    if (
      !cards.some(
        (c) =>
          c.details.Grant === p.id ||
          (p.name === 'Animal Companion' && r.animalGrants.includes(c.details.Grant)) ||
          (!c.details.Grant && c.details.Source === (p.name === 'Mount' ? 'Mount' : 'Beastmastery')),
      )
    )
      need(p.source + ' · ' + p.name, 'Companions', 'roster')
  for (const f of r.unassigned) need('Assign ' + f.name, 'Companions', 'roster')
  cards.forEach((c, i) => {
    if (c.details.Parked) return
    const name = c.name || 'Companion ' + (i + 1)
    if (
      ['Conjuration', 'Leadership', 'Faction'].includes(c.details.Source) &&
      !c.details.Form &&
      c.details.Kind !== 'Advanced'
    )
      need(
        name + ' · choose ' + (c.details.Source === 'Conjuration' ? 'base form' : 'profession'),
        'Companions',
        'card-' + c.id,
      )
    if (c.details.Source === 'Conjuration' && freeFormSlots(c, a, cards).remaining > 0)
      need(name + ' · free form or type talent', 'Companions', 'card-' + c.id)
    for (const w of r.warnings[i]) need(name + ' · ' + w, 'Companions', 'card-' + c.id)
  })
  return out
}
