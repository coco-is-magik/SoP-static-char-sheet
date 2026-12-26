import { type Actor, stat, wikiLink } from './model.ts'
import { pools } from './play.ts'
import { scaledPowers } from './classPowers.ts'
import { featureActive } from './progression.ts'
import { companionStats } from './companions.ts'

export function resources(a: Actor) {
  return [
    ...pools(a).map((p) => ({ ...p, current: a.nums[p.key] ?? p.max })),
    ...a.pools.map((p) => ({ name: p.name, current: p.current, key: 'custom/' + p.id, max: p.max })),
  ]
}
export function pins(a: Actor) {
  const pool = resources(a)
  const rows = a.features
    .filter((f) => f.choices?.Pin === 'yes' && featureActive(a, f))
    .map((f) => {
      const v = f.choices!
      return {
        id: f.id,
        name: f.name,
        action: v.Action,
        range: v.Range,
        dc: v.DC,
        duration: v.Duration,
        cost: Number(v.Cost || 0),
        key: v.Resource || '',
        url: wikiLink(f.wiki),
        notes: f.notes,
      }
    })
  for (const p of scaledPowers(a))
    if (a.details['Pin ' + p.id] === 'yes')
      rows.push({
        id: p.id,
        name: [p.name, p.choice, p.dice ? p.dice + 'd' + (p.die || 6) : ''].filter(Boolean).join(' '),
        action: a.details[p.id + ' Action'],
        range: a.details[p.id + ' Range'],
        dc: String(p.dc ?? ''),
        duration: a.details[p.id + ' Duration'],
        cost: p.pool ? (p.cost ?? 1) : 0,
        key: p.pool || '',
        url: p.url || '',
        notes: p.scope,
      })
  return rows.map((r) => {
    const match = pool.find((p) => p.key === r.key)
    const sp = r.key === 'SP',
      remaining = sp ? a.sp + a.tempSp : (match?.current ?? 0)
    return {
      ...r,
      resource: sp ? 'Spell points' : match?.name || r.key,
      remaining,
      canSpend: Number.isSafeInteger(r.cost) && r.cost > 0 && r.cost <= remaining,
    }
  })
}
export type Rest = {
  spellPoints?: boolean
  newDay?: boolean
  dismiss?: boolean
  poolKeys?: string[]
  healing?: Record<string, number>
}
type Field = 'custom' | 'nums' | 'details' | 'sp' | 'tempSp' | 'hp'
type Change = {
  actor: string
  label: string
  field: Field
  key: string
  before?: string | number
  after?: string | number
}
function change(a: Actor, label: string, field: Field, after?: string | number, key = ''): Change {
  const before =
    field === 'custom'
      ? a.pools.find((x) => 'custom/' + x.id === key)?.current
      : field === 'nums' || field === 'details'
        ? a[field][key]
        : a[field]
  return { actor: a.id, label, field, key, before, after }
}
export function spending(a: Actor, id: string) {
  const pin = pins(a).find((x) => x.id === id)
  if (!pin?.canSpend) return []
  const temp = Math.min(Math.max(0, a.tempSp), pin.cost)
  return pin.key === 'SP'
    ? [
        change(a, 'Temporary spell points', 'tempSp', a.tempSp - temp),
        change(a, 'Spell points', 'sp', a.sp - pin.cost + temp),
      ].filter((x) => x.before !== x.after)
    : [
        change(
          a,
          pin.resource,
          pin.key.startsWith('custom/') ? 'custom' : 'nums',
          pin.remaining - pin.cost,
          pin.key,
        ),
      ]
}
export function restPreview(a: Actor, cards: Actor[], r: Rest) {
  const changes: Change[] = []
  if (r.spellPoints) changes.push(change(a, 'Spell points', 'sp', Math.max(0, stat(a, 'Spell points'))))
  for (const p of resources(a))
    if (r.poolKeys?.includes(p.key) && p.current !== p.max)
      changes.push(change(a, p.name, p.key.startsWith('custom/') ? 'custom' : 'nums', p.max, p.key))
  for (const c of cards) {
    if (c.details.Parked || c.details.Source !== 'Conjuration') continue
    const name = (c.name || 'Companion ' + (cards.indexOf(c) + 1)) + ' · '
    if (r.newDay) changes.push(change(c, name + 'defeated', 'details', undefined, 'Defeated'))
    if (r.dismiss && c.details.Summoned)
      changes.push(
        change(c, name + 'summon', 'details', undefined, 'Summoned'),
        change(c, name + 'rounds', 'nums', undefined, 'Rounds'),
      )
    if (r.spellPoints) {
      const ref = companionStats(a, c, cards),
        max = ref.hp,
        heal = r.healing?.[c.id] ?? 0
      if (Number.isSafeInteger(heal) && heal > 0 && c.hp < max)
        changes.push(change(c, name + 'HP', 'hp', Math.min(max, c.hp + heal)))
      for (const p of pools(c))
        if (c.nums[p.key] !== undefined) changes.push(change(c, name + p.name, 'nums', p.max, p.key))
      const sp = ('casting' in ref ? ref.casting?.max : undefined) ?? stat(c, 'Spell points')
      if (sp > 0) changes.push(change(c, name + 'spell points', 'sp', sp))
    }
  }
  return changes.filter((x) => x.before !== x.after)
}
// Undo only touches the fields edited by this action, and only if they still match.
export function applyChanges(a: Actor, cards: Actor[], changes: Change[], undo = false) {
  const actors = [a, ...cards]
  const work = changes.map((x) => ({ x, c: actors.find((c) => c.id === x.actor) }))
  if (
    !work.length ||
    work.some(
      ({ x, c }) =>
        !c || change(c, '', x.field, undefined, x.key).before !== (undo ? x.after : x.before),
    )
  )
    return false
  for (const { x, c } of work) {
    const v = undo ? x.before : x.after
    if (x.field === 'custom') c!.pools.find((p) => 'custom/' + p.id === x.key)!.current = Number(v)
    else if (x.field === 'nums' || x.field === 'details') {
      if (v === undefined) delete c![x.field][x.key]
      else if (x.field === 'nums') c!.nums[x.key] = Number(v)
      else c!.details[x.key] = String(v)
    } else c![x.field] = Number(v)
  }
  return true
}
