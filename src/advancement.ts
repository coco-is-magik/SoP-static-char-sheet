import type { Actor } from './model.ts'
import { validSlot, allocations } from './slots.ts'
import { hedge, hedgeClass, hedgePaths } from './hedge.ts'
import { racialFeats, chosenSkill } from './acquisitions.ts'
import { roster, archetypes } from './roster.ts'
import { tradeKey } from './trade.ts'
import { tradeReport } from './rules.ts'
import { knownSpheres } from './play.ts'

export function pending(a: Actor, cards: Actor[]) {
  const out: { label: string; tab: string; target: string }[] = []
  const need = (label: string, tab: string, target = '') => out.push({ label, tab, target })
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
  for (const g of racialFeats(a))
    if (g.options.length && !g.choice)
      need(g.name + ' · ' + g.source + ' ' + g.level, 'Abilities', g.key)
  for (const f of a.features) {
    if (f.archived) continue
    if (!validSlot(a, f)) need('Review bonus source · ' + f.name, 'Abilities', 'record-' + f.id)
    if (/^skill focus$/i.test(f.name) && !chosenSkill(a, f))
      need('Skill Focus · choose skill', 'Abilities', 'record-' + f.id)
  }
  const known = knownSpheres(a)
  for (const s of ['Beastmastery', 'Leadership'])
    if (known.includes(s) && !a.details[s + ' package'])
      need(s + ' · initial package', 'Companions', 'roster')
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
    const name = c.name || 'Companion ' + (i + 1)
    if (
      c.details.Source === 'Conjuration' &&
      c.features.filter((f) => f.category === 'Companion talent' && !f.archived && !f.choices?.Purchase)
        .length <
        1 + Number(archetypes(c).includes('Beast'))
    )
      need(name + ' · free form or type talent', 'Companions', 'card-' + c.id)
    for (const w of r.warnings[i]) need(name + ' · ' + w, 'Companions', 'card-' + c.id)
  })
  return out
}
