import { inactivePath } from './adventurePath.ts'
import type { Actor } from './model.ts'
import { featureActive, grants, progression, table } from './progression.ts'
import { castingChoices, replaced } from './progression.ts'
import { selectionCost } from './rules.ts'
export function order(a: Actor) {
  const count = new Map<string, number>()
  let valid = true
  return Array.from(
    { length: a.classes.reduce((n, c) => n + Math.min(20, Math.max(0, Math.floor(c.level))), 0) },
    (_, i) => {
      const id = i === 0 || a.classes.length === 1 ? a.classes[0]?.id : a.details['Level ' + (i + 1)]
      const c = a.classes.find((x) => x.id === id),
        at = (count.get(id) ?? 0) + 1
      if (!c || at > c.level) valid = false
      if (c) count.set(id, at)
      return { level: i + 1, id, name: c?.name, at, valid }
    },
  )
}
export function acquired(a: Actor, id: string, n: number): number | '' {
  if (a.classes.length === 1) return n
  return order(a).find((x) => x.valid && x.id === id && x.at === n)?.level ?? ''
}
export function bonusSlots(a: Actor) {
  return a.classes.flatMap((c) =>
    grants(c).flatMap((g) =>
      g.features.flatMap((name) => {
        const restricted = c.name === 'Conscript' && /^(Teamwork|Squadron) feat$/.test(name)
        if (!restricted && !/^(bonus|technique|combat) feat$/i.test(name)) return []
        const kind =
          c.name === 'Incanter'
            ? 'Casting, drawback, proxy or theurge'
            : c.name === 'Conscript'
              ? 'Combat or teamwork'
              : c.name === 'Fighter' || /^combat/i.test(name)
                ? 'Combat'
                : c.name === 'Wizard'
                  ? 'Metamagic, item creation or Spell Mastery'
                  : 'Check class restrictions'
        const automatic =
          c.name === 'Incanter'
            ? ['Extra Magic Talent']
            : c.name === 'Conscript' || c.name === 'Fighter' || /^combat/i.test(name)
              ? [
                  ...(c.name === 'Conscript' ? ['Extra Combat Talent'] : []),
                  'Improved Initiative',
                  'Combat Reflexes',
                  'Weapon Finesse',
                ]
              : c.name === 'Wizard'
                ? ['Empower Spell', 'Extend Spell', 'Silent Spell', 'Still Spell']
                : []
        return [
          {
            classId: c.id,
            casting: c.name === 'Incanter',
            pick: c.name === 'Incanter' ? c.choices?.['Bonus feat ' + g.level] || '' : '',
            id: c.id + '/' + c.name + '/' + g.level + '/' + name,
            level: acquired(a, c.id, g.level),
            at: g.level,
            source: c.name + ' ' + g.level + ' · ' + name,
            kind: restricted ? name : kind,
            automatic: restricted ? [] : automatic,
            url: table(c)?.url,
          },
        ]
      }),
    ),
  )
}
export function validSlot(a: Actor, f: Actor['features'][number]) {
  const id = f.choices?.Slot
  if (!id) return true
  const slot = bonusSlots(a).find((s) => s.id === id)
  return (
    !!slot &&
    !slot.pick &&
    f.category === 'Feat' &&
    !!f.name &&
    a.features.find((x) => !x.archived && !inactivePath(a, x) && x.choices?.Slot === id)?.id === f.id &&
    (!slot.automatic.includes(f.name) ||
      /^Extra /.test(f.name) ||
      a.features.find((x) => !x.archived && x.category === 'Feat' && x.name === f.name)?.id === f.id) &&
    (slot.automatic.includes(f.name) || f.choices?.Reviewed === id + ' ' + f.name)
  )
}
export function allocations(a: Actor) {
  const available = bonusSlots(a)
  const rules = available.some((s) => s.casting) ? castingChoices(a) : undefined
  const choices = rules?.incanterOptions() ?? []
  const slots = available.map((s) => ({
    ...s,
    options: s.casting ? (s.pick ? rules!.incanterOptions(s.id) : choices) : [],
    automatic: s.automatic.filter(
      (name) =>
        /^Extra /.test(name) ||
        !a.features.some((f) => !f.archived && f.category === 'Feat' && f.name === name),
    ),
    assigned:
      rules?.featGrants.find((g) => g.id === s.id)?.id ??
      a.features.find((f) => f.choices?.Slot === s.id && featureActive(a, f))?.id,
  }))
  const ordinary =
    Number(a.ancestry?.name === 'Human' && !replaced(a, 'Bonus Feat')) +
    Math.ceil(a.classes.reduce((n, c) => n + c.level, 0) / 2)
  const budget = a.budgets.find((b) => b.name === 'Feats')
  const used = budget
    ? a.features
        .filter((f) => !f.archived && f.budget === budget.id && !f.choices?.Slot)
        .reduce((n, f) => n + selectionCost(a, f), 0)
    : 0
  const utility = a.classes.reduce((n, c) => n + progression(c).utility, 0)
  const skills = a.budgets.find((b) => b.name === 'Skill talents')
  const selected = skills ? a.features.filter((f) => !f.archived && f.budget === skills.id) : []
  return {
    ordinary,
    used,
    slots,
    utility,
    otherSkills: selected
      .filter((f) => !/\[utility\]/i.test(f.name))
      .reduce((n, f) => n + selectionCost(a, f), 0),
  }
}
