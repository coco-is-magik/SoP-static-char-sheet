// https://spheresofpower.wikidot.com/conjuration#toc2
// Distinguish the original selections (still editable on old/imported cards)
// from the compatible archetypes whose benefits can actually apply.
import type { Actor } from './model.ts'
import { derived } from './derived.ts'
import spheres from './spheresData.json' with { type: 'json' }

const martial = 'Martial Companion'
const guile = 'Guileful Companion [LotS]'
const warrior = 'Warrior'
const battle = 'Battle Creature (form)'
const exclusions = [
  ['Beast', 'Mindless', 'Both change Intelligence.'],
  ['Beast', 'Puppet', 'Beast cannot be directed as a Puppet.'],
  ['Mage', 'Mindless', 'Mage explicitly excludes Mindless.'],
  ['Puppet', 'Unwilling [Apoc]', 'Unwilling excludes Puppet.'],
  [
    warrior,
    martial,
    'Both replace Multiattack. For martial progression, use Martial Companion with two Battle Creature picks.',
  ],
  [
    warrior,
    guile,
    'Warrior replaces both the base attacks and Multiattack. Neither exchange is available.',
  ],
]
function baseIssue(name: string, form: string) {
  if (name === warrior && form !== 'Biped')
    return 'Warrior requires Biped' + (form ? ' (' + form + ' is ineligible)' : '') + '.'
  if (name === 'Aquatic') {
    const base = Object.entries(spheres.Conjuration.bases).find(([k]) => k === form)?.[1]
    if (!base || parseInt(base.speed) < 20)
      return (
        'Aquatic requires a base speed of at least 20 ft.' +
        (base ? ' ' + form + ' has ' + parseInt(base.speed) + ' ft.' : ' Choose a base form first.')
      )
  }
  return ''
}
function excludes(active: string[], name: string) {
  for (const [a, b, reason] of exclusions) {
    const other = name === a ? b : name === b ? a : ''
    if (other && active.includes(other)) return name + ' conflicts with ' + other + '. ' + reason
  }
  return ''
}
export function warriorFormIssue(name: string) {
  if (name === battle) return 'Warrior already supplies both Battle Creature picks.'
  if (/^(Bestial|Monstrous Attacks|Magic Attacks|Elemental Creature) \(form\)/.test(name))
    return 'Warrior cannot benefit from ' + name + ' because it grants or modifies natural attacks.'
  return ''
}

export const archetypeState = derived((c) => {
  const d = c.details
  const selected =
    d.Source === 'Conjuration'
      ? [...new Set([d.Archetype, ...(d.ExtraArchetypes || '').split('|')].filter(Boolean))]
      : []
  const active: string[] = []
  const inactive: Record<string, string> = Object.create(null)
  // Prefer the first legal selection in saved order. Never drop the other
  // rows or their choices, even when an imported build needs repair.
  for (const name of selected) {
    const reason = baseIssue(name, d.Form) || excludes(active, name)
    if (reason) inactive[name] = reason
    else active.push(name)
  }
  const has = (name: string) => active.includes(name)
  const mageTrade = has('Mage') && d.Implement === 'yes'
  const battleTrade = has(martial) && d.Battle === 'yes'
  const guileTrade = has(guile) && ['Attacks', 'Both'].includes(d.Exchange)
  const special = has(warrior) ? warrior : has(martial) ? martial : ''
  const attackUsers = [
    has(warrior) && warrior,
    mageTrade && 'Mage (Implement Bearer)',
    battleTrade && 'Martial Companion (Battle Creature)',
    guileTrade && 'Guileful Companion (Trade Expertise)',
  ].filter((s): s is string => !!s)
  const attackConflict = attackUsers.length > 1
  const specialConflict = has(guile) && !!special && d.Exchange !== 'Attacks'
  const problems = [
    attackConflict &&
      'Only one archetype can replace base natural attacks. ' +
        attackUsers.join(' and ') +
        ' use the same attacks. Keep just one exchange.',
    specialConflict &&
      'Guileful Companion and ' +
        special +
        ' both replace Multiattack. Choose Attacks for Guileful Companion or remove one archetype.',
  ].filter((s): s is string => !!s)
  const other = (own: string) => attackUsers.filter((n) => !n.startsWith(own)).join(' and ')
  const attackReason = (own: string) => {
    const owner = other(own)
    return owner ? owner + ' already uses the base natural attacks.' : ''
  }
  const battleReason = attackReason(martial)
  const implementReason = attackReason('Mage')
  const guileReason = attackReason('Guileful Companion')
  const trades = {
    battleReason,
    implementReason,
    guileReason,
    specialReason: special ? special + ' already replaces Multiattack.' : '',
    canBattle: !battleReason,
    canImplement: !implementReason,
    canTradeAttacks: !guileReason,
    canTradeSpecial: !special,
    battle: !attackConflict && battleTrade,
    implement: !attackConflict && mageTrade,
    traded: has(warrior) || (!attackConflict && attackUsers.length === 1),
    guile: has(guile) && !specialConflict && !(guileTrade && attackConflict),
    issue: problems.join(' '),
  }
  const issues = [...Object.values(inactive).map((v) => 'Inactive · ' + v), ...problems]
  return { selected, active, inactive, issues, trades }
})
export const archetypes = (c: Actor) => archetypeState(c).active
export const archetypeTrades = (c: Actor) => archetypeState(c).trades
export function baseFormReason(c: Actor, form: string) {
  return (
    archetypeState(c)
      .selected.map((n) => baseIssue(n, form))
      .find(Boolean) || ''
  )
}
export function archetypeReason(c: Actor, name: string) {
  const { selected, active, inactive, trades } = archetypeState(c)
  if (selected.includes(name)) return inactive[name] || ''
  const blocked = baseIssue(name, c.details.Form) || excludes(selected, name)
  if (blocked) return blocked
  if (name === warrior) {
    if (active.includes('Mage') && c.details.Implement === 'yes')
      return 'Mage already trades base attacks for Implement Bearer. Clear that exchange first.'
    const pick = c.features.find(
      (f) => !f.archived && f.category === 'Companion talent' && warriorFormIssue(f.name),
    )
    if (pick) return warriorFormIssue(pick.name) + ' Remove that pick first.'
  }
  if (name === martial && active.includes(guile) && c.details.Exchange !== 'Attacks')
    return 'Guileful Companion replaces Multiattack. Change its exchange to Attacks first.'
  if (name === guile && active.includes(martial) && !trades.canTradeAttacks)
    return (
      'Martial Companion replaces Multiattack. ' +
      trades.guileReason +
      ' Free the attack exchange first.'
    )
  return ''
}
export const conflict = (c: Actor, name: string) => !!archetypeReason(c, name)
export function toggleArchetype(c: Actor, name: string) {
  const { selected, trades } = archetypeState(c)
  const remove = selected.includes(name)
  if (!remove) {
    if (conflict(c, name)) return
    // Hidden optional exchanges from a previous build cannot double-spend attacks.
    if (name === 'Mage' && !trades.canImplement) c.details.Implement = ''
    if (name === martial && !trades.canBattle) c.details.Battle = ''
    if (name === guile) {
      if (!trades.canTradeSpecial) c.details.Exchange = 'Attacks'
      else if (!trades.canTradeAttacks || !c.details.Exchange) c.details.Exchange = 'Special abilities'
    }
  }
  const list = remove ? selected.filter((n) => n !== name) : [...selected, name]
  c.details.Archetype = list.shift() || ''
  c.details.ExtraArchetypes = list.join('|')
}
