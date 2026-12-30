// https://spheresofpower.wikidot.com/oaths#toc27
// Keep the ledger upstream of stats. Its only inputs are the character's
// level, feat records, oaths and allocations. No casting choices earn points.
import { calculateApparatus, exampleUrl, apparatusLinks } from './apparatus.ts'
import { derived } from './derived.ts'
import type { Actor } from './model.ts'
import type { Adjustment } from './effects.ts'
import { castingFocus, forbidden, oathTerms, type Sworn } from './oaths.ts'

export const oathLink = (toc: number) => 'https://spheresofpower.wikidot.com/oaths#toc' + toc
type Boon = Actor['oathBoons'][number]
type Definition = {
  name: string
  toc: number
  cost: number
  max?: number
  field?: string
  repeat?: boolean
  triggered?: boolean
}
export const boonCatalog: Definition[] = [
  { name: 'Accelerated Recovery', toc: 28, cost: 3 },
  { name: 'Advanced Ability', toc: 29, cost: 1, field: 'Ability', repeat: true },
  { name: 'Avenger From Beyond', toc: 30, cost: 2, field: 'Outsider', triggered: true },
  { name: 'Bonus Feats', toc: 31, cost: 1, max: 4, field: 'Feats' },
  { name: 'Bonus Talents', toc: 32, cost: 1, max: 3, field: 'Talents' },
  { name: 'Cataclysmic End', toc: 33, cost: 1, triggered: true },
  { name: 'Damage Reduction', toc: 34, cost: 2 },
  { name: 'Devotee’s Guidance', toc: 35, cost: 1, field: 'Favored weapon and feat' },
  { name: 'Drawback', toc: 36, cost: 1, max: Infinity },
  { name: 'Enhanced Abilities', toc: 37, cost: 2, field: 'Enhancements' },
  { name: 'Energy Resistance', toc: 38, cost: 1, max: 6, field: 'Energy types' },
  { name: 'Enhanced Armaments', toc: 39, cost: 2, max: 3, field: 'Weapon or implement', repeat: true },
  { name: 'Enhanced Defenses', toc: 40, cost: 1, max: 2, field: 'Armor or shield', repeat: true },
  { name: 'Esteemed Leader', toc: 41, cost: 1 },
  { name: 'Imbued Spell', toc: 42, cost: 4, field: 'Apparatus effect', repeat: true },
  { name: 'Immortality', toc: 43, cost: 2 },
  { name: 'Improved Aristeia', toc: 44, cost: 1, max: 3, field: 'Aristeia feats' },
  { name: 'Incredible Specialization', toc: 45, cost: 2, max: 4, field: 'Specializations' },
  { name: 'Inhuman Resilience', toc: 46, cost: 1 },
  { name: 'Integral Oath', toc: 47, cost: 1, field: 'Sworn oath', repeat: true },
  { name: 'Magical Gleaning', toc: 48, cost: 1 },
  { name: 'Maneuver Expert', toc: 49, cost: 1, field: 'Combat maneuver', repeat: true },
  {
    name: 'Momentary Spell',
    toc: 50,
    cost: 2,
    max: Infinity,
    field: 'Marvelous item effect',
    repeat: true,
    triggered: true,
  },
  { name: 'On Pain of Death', toc: 51, cost: 0, triggered: true },
  { name: 'Renewal', toc: 52, cost: 2, triggered: true },
  { name: 'Renown', toc: 53, cost: 1, field: 'Identity' },
  { name: 'Secret Tongue', toc: 54, cost: 1, field: 'Spheres and language', repeat: true },
  { name: 'Shielded Form', toc: 55, cost: 1 },
  { name: 'Spell Resistance', toc: 56, cost: 3 },
  { name: 'Skillful', toc: 57, cost: 1, max: Infinity },
  { name: 'Skill Superiority', toc: 58, cost: 1, max: Infinity, field: 'Skills (comma-separated)' },
  { name: 'Whisperer to the Lost', toc: 59, cost: 1 },
]
const byName = new Map(boonCatalog.map((d) => [d.name, d]))
export const availableBoon = (a: Actor, d: Definition) => {
  const taken = a.oathBoons.filter((b) => b.name === d.name).length
  return !taken || (d.repeat && (d.toc !== 40 || taken < 2))
}
export const integralEligible = (name: string) =>
  !['Oath of Offerings', 'Oath of Poverty', 'Oath of Ritual'].includes(name)
export const complexityLimit = (level: number, imbued: boolean) =>
  Math.max(imbued ? 3 : 2, 2 + Math.floor(level / 2))
const unique = (items: string[]) => [...new Set(items.map((s) => s.trim()).filter(Boolean))]
function benefit(a: Actor, b: Boon, n: number, cost: number) {
  const imbued = b.name === 'Imbued Spell'
  const apparatus = imbued && b.apparatus ? calculateApparatus(b.apparatus, n) : undefined
  const choice = apparatus?.label ?? b.choice
  const complexity = apparatus?.complexity ?? b.complexity
  const example = imbued && !b.apparatus ? exampleUrl(b.choice) : undefined
  const mods: Adjustment[] = apparatus?.modifiers ?? []
  function add(target: string, value: number, type: Adjustment['type']) {
    if (value) mods.push({ target, value, type })
  }
  const step = (start: number) => Math.min(5, Math.max(0, 1 + Math.floor((n - start) / 3)))
  const half = Math.floor(n / 2)
  const skills = unique(b.choice.split(','))
  let issue = ''
  const text = () => {
    switch (b.name) {
      case 'Accelerated Recovery':
        return 'Fast healing ' + Math.max(1, half)
      case 'Advanced Ability':
        if (['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'].includes(b.choice))
          add(b.choice, Math.max(0, Math.min(5, half - 5)), 'Inherent')
        else issue = 'Choose an ability'
        return 'Inherent bonus starts at level 12.'
      case 'Avenger From Beyond':
        return 'Once per day on death, summon an outsider of CR one lower for one minute.'
      case 'Bonus Feats':
        return (
          'Bonus feat levels · ' +
          ['', '10', '6, 10', '6, 10, 14, 18', '2, 6, 10, 14, 18'][cost] +
          ' · Check the four-feat limit with your GM.'
        )
      case 'Bonus Talents':
        return 'Bonus talent levels · ' + ['', '10', '6, 10, 14', '2, 6, 10, 14, 18'][cost]
      case 'Cataclysmic End':
        return 'On death · ' + n + 'd8 damage within ' + 5 * n + ' ft.'
      case 'Damage Reduction':
        return 'DR ' + half + ' / opposing alignment (any alignment if true neutral). Does not stack.'
      case 'Devotee’s Guidance':
        return 'Favored weapon proficiency and one qualifying bonus feat.'
      case 'Drawback':
        return cost + ' additional casting drawback credit(s) for boons or spell points.'
      case 'Enhanced Abilities':
        return 'Record the chosen enhancement bonuses below. Check the per-ability limits by level.'
      case 'Energy Resistance':
        return (
          'Resistance ' +
          Math.min(30, 5 + 5 * Math.floor(n / 4)) +
          ' to each of ' +
          cost +
          ' selected energy types.'
        )
      case 'Enhanced Armaments':
        return (
          'Enhancement pool +' +
          (step(4) + (cost === 3 ? step(5) : 0)) +
          ' · Assign to the item, maximum +5 before properties.'
        )
      case 'Enhanced Defenses':
        return (
          'Defense enhancement pool +' +
          (step(5) + (cost === 2 ? step(6) : 0)) +
          ' · Assign to the item, maximum +5 before properties.'
        )
      case 'Esteemed Leader':
        return '+' + (1 + Math.floor(n / 5)) + ' leadership role bonuses.'
      case 'Imbued Spell':
      case 'Momentary Spell': {
        const limit = complexityLimit(n, imbued)
        if (imbued && b.apparatus && !apparatus) issue = 'Unknown apparatus power'
        else if (apparatus?.issue) issue = apparatus.issue
        else if (!choice.trim())
          issue = imbued
            ? 'Choose an apparatus power or enter a custom effect'
            : 'Enter a marvelous item effect'
        else if (example && complexity === undefined)
          issue = 'Enter the agreed complexity for this example'
        else if (imbued && complexity === 0) issue = 'Minimum apparatus complexity is 1'
        else if (complexity !== undefined && complexity > limit)
          issue = 'Complexity exceeds ' + limit + ' by ' + (complexity - limit)
        return (
          (imbued ? 'Constant apparatus' : cost - 1 + ' uses/day · marvelous item') +
          ' · CL ' +
          n +
          ' · complexity ' +
          (complexity ?? '—') +
          ' / ' +
          limit +
          ' · GM discretion. Can be suppressed like a magic item. Cannot be dispelled. Reconfigure on level up.' +
          (apparatus ? ' ' + apparatus.detail : '')
        )
      }
      case 'Immortality':
        return [
          'No need to eat, drink or sleep. No aging.',
          n >= 5 && 'Immune to disease and aging effects.',
          n >= 10 && 'Immune to poison. No need to breathe.',
        ]
          .filter(Boolean)
          .join(' ')
      case 'Improved Aristeia':
        return cost + ' bonus Aristeia feat(s).'
      case 'Incredible Specialization':
        return cost / 2 + ' specialization point(s) for a qualifying class.'
      case 'Inhuman Resilience':
        for (const s of ['Fortitude', 'Reflex', 'Will']) add(s, step(3), 'Resistance')
        // Natural armor enhancement improves existing natural armor. It
        // doesn't apply to touch AC or replace a racial natural armor bonus.
        for (const s of ['Armor class', 'Flat-footed']) add(s, step(5), 'Enhancement')
        return 'Resistance to saves from level 3 and enhanced natural armor from level 5.'
      case 'Integral Oath':
        return 'Cannot act against the selected oath. The extra point pays for this boon.'
      case 'Magical Gleaning':
        return 'Advanced Magic Training and the initial two magic talents, once.'
      case 'Maneuver Expert':
        return '+' + step(3) + ' competence on CMB and CMD for the selected maneuver.'
      case 'On Pain of Death':
        return 'Breaking an oath causes death in place of the usual defiance penalty. See the resurrection restrictions.'
      case 'Renewal':
        return (
          'Once per day on death · CL ' +
          n +
          ' · ' +
          (n >= 17
            ? 'true resurrection'
            : n >= 13
              ? 'resurrection'
              : n >= 9
                ? 'raise dead'
                : 'breath of life') +
          ' or return as a prana ghost.'
        )
      case 'Renown':
        return n >= 11
          ? 'Incredible renown'
          : n >= 7
            ? 'Great renown'
            : n >= 3
              ? 'Renown social talent'
              : 'Renown starts at level 3.'
      case 'Secret Tongue':
        return (
          '+' +
          (2 + 2 * Math.floor(n / 10)) +
          ' insight on saves against two selected spheres and one extra language.'
        )
      case 'Shielded Form':
        add('Armor class', step(6), 'Deflection')
        return 'Deflection bonus starts at level 6.'
      case 'Spell Resistance':
        return 'SR ' + (11 + n) + ' or add 6 to existing SR. Raise or lower as a standard action.'
      case 'Skillful':
        return 'All skills are class skills. +' + cost * n + ' skill ranks.'
      case 'Skill Superiority':
        if (skills.length !== cost || skills.some((s) => !a.skills.some((k) => k.name === s)))
          issue = 'Choose ' + cost + ' distinct skill(s) by sheet name'
        else for (const s of skills) add('Skill: ' + s, 2 + half, 'Competence')
        return '+' + (2 + half) + ' competence on each selected skill.'
      case 'Whisperer to the Lost':
        return (
          'Constant Gravetongue.' +
          (n >= 10 ? ' Speaking to undead or spirits can improve their attitude.' : '')
        )
      default:
        return ''
    }
  }
  const description = text()
  return {
    description,
    issue,
    choice,
    complexity,
    apparatus,
    example,
    modifiers: [...mods, ...b.modifiers],
  }
}

// Conditional defiance penalties are play reminders. The GM determines
// breach, exceptional penalties and whether atonement is complete.
function defiance(toc: number, n: number) {
  const half = Math.floor(n / 2),
    minimum = Math.max(1, half)
  const penalty: Record<number, string> = {
    3:
      '−' +
      half +
      ' on Intelligence checks and skill checks after curing the severance. Recover it through at least three days of research or exploration.',
    4: '−' + minimum + ' caster level and BAB.',
    5: 'Take the lethal damage you inflict. It cannot be healed before atonement. Killing a creature nauseates you for 24 hours.',
    6: '−' + minimum + ' on saves against spells and spell-like abilities.',
    7: '−' + half + ' on attacks, combat maneuvers and ability save DCs.',
    8: '−' + minimum + ' Fortitude.',
    9: '−' + minimum + ' Reflex.',
    10: '−' + minimum + ' on mental ability rolls, magic skill checks and saves.',
    11: '−' + minimum + ' concentration and initiative.',
    12: 'Will DC ' + (10 + n) + ' to sleep or benefit from eight hours of rest.',
    13: '−' + Math.max(2, half) + ' on attacks and AC.',
    14: '−' + half + ' on all skills.',
    15: '−' + Math.max(2, half) + ' Fortitude and Will.',
    16: 'Sickened despite immunity. Restore honor to at least ' + 4 * n + ' to atone.',
    17: 'Fatigued despite immunity. −' + minimum + ' caster level and BAB.',
    18: '−' + minimum + ' on Wisdom checks and Wisdom-based skills.',
    19: 'Shaken while benefiting from this oath.',
    20: 'Immediately lose the benefits of the oath points from this oath.',
    21: '1d4 drain to a random ability daily. See the restrictions on recovery.',
    23: 'All ability scores count as 2 lower on a day you miss the ritual.',
    24: '−' + minimum + ' AC and saves against creatures that know your name or have seen your face.',
    25: '−' + half + ' Will after speaking.',
    26: '1 point of drain to a random ability each day outside the ward, to a minimum score of 1.',
  }
  return penalty[toc] ?? ''
}
function swornRow(o: Sworn, level: number) {
  const rule = castingFocus(oathTerms(o))
  const points = rule?.drawbackCredits ?? 0
  const issue = points ? '' : o.name === forbidden ? 'Choose a permanent severance' : 'Unknown oath'
  return {
    name: o.name,
    status: o.status,
    points,
    issue,
    defiance: defiance(rule?.toc ?? 0, level),
    summary: [
      rule?.summary,
      o.choices.Commitment,
      o.name === 'Oath of Ritual' &&
        points === 1 &&
        o.choices.Sacrifice === 'yes' &&
        'Paid with HP · −' + level + ' maximum HP for 24 hours.',
    ]
      .filter(Boolean)
      .join(' '),
    url: oathLink(rule?.toc ?? 2),
    spent: 0,
    remaining: 0,
  }
}

export const oathLedger = derived((a) => {
  const level = a.classes.reduce((n, c) => n + c.level, 0)
  const oaths = a.oaths.map((o) => swornRow(o, level))
  const kept = oaths.filter((r) => r.status === 'Kept')
  const feats = a.features.filter((f) => !f.archived && f.category === 'Feat')
  const poverty = kept.find((o) => o.name === 'Oath of Poverty')
  const uncapped = !!poverty && feats.some((f) => /^Absolute Poverty\b/i.test(f.name))
  if (uncapped) {
    poverty.points = 15
    poverty.summary += ' Absolute Poverty permits just one item over ' + 5 * level + ' gp.'
    const offerings = kept.find((o) => o.name === 'Oath of Offerings')
    if (offerings) {
      offerings.points = 0
      offerings.issue = 'Cannot benefit from Offerings with Absolute Poverty'
    }
  }
  let earned = kept.reduce((n, o) => n + o.points, 0)
  // When uncapped, the available pool itself bounds purchases and dropdowns.
  let cap = uncapped
    ? earned
    : 10 +
      (kept.length
        ? Math.min(
            1 + Math.floor(level / 5),
            feats.filter((f) => /^Improved Oathkeeping\b/i.test(f.name)).length,
          )
        : 0)
  let committed = 0,
    activePoints = 0,
    drawbackCredits = 0,
    skillful = 0
  const seen = new Set<string>()
  let defenseCount = 0
  const boons = a.oathBoons.map((b) => {
    const rule = byName.get(b.name)
    const cost = rule?.max ? b.points : (rule?.cost ?? 0)
    const amounts = Object.entries(b.funding).filter(([, p]) => p > 0)
    const funded = amounts.reduce((n, [, p]) => n + p, 0)
    const integral = b.name === 'Integral Oath'
    const target = integral ? kept.find((r) => r.name === b.choice && r.points) : undefined
    const effect = benefit(a, b, level, cost)
    const uniqueKey = rule?.repeat
      ? JSON.stringify([b.name, effect.choice.trim().toLowerCase()])
      : b.name
    // A lapse on one side of a split suspends the boon. The other oath's
    // contribution remains assigned rather than becoming a new spendable point.
    let unavailable = ''
    const held: { row: (typeof oaths)[number]; amount: number }[] = []
    let issue = ''
    if (!rule) issue = 'Unknown boon'
    else if (!kept.some((o) => o.points)) issue = 'No oath currently upheld'
    else if (cost < rule.cost || cost > (rule.max ?? rule.cost) || (rule.toc === 45 && cost % 2))
      issue = 'Check the point cost'
    else if (seen.has(uniqueKey))
      issue = rule.repeat ? 'Choose a different effect or target' : 'Already selected'
    else if (integral && !target) issue = 'Choose an upheld oath'
    else if (integral && !integralEligible(b.choice))
      issue = 'Choose an oath that restricts your actions'
    else if (rule.toc === 40 && defenseCount >= 2) issue = 'Already selected twice'
    else if (!integral && funded !== cost) issue = 'Assign exactly ' + cost + ' oath points'
    else if (!integral)
      for (const [name, amount] of amounts) {
        const row = oaths.find((o) => o.name === name)
        if (!row || row.status !== 'Kept') {
          unavailable = name + ' is not upheld'
          continue
        }
        if (amount > row.points - row.spent) {
          issue = 'Insufficient points from ' + name
          break
        }
        held.push({ row, amount })
      }
    const reserved = unavailable ? held.reduce((n, p) => n + p.amount, 0) : cost
    if (!issue && !uncapped && committed + reserved > cap)
      issue = 'Exceeds the ' + cap + ' point benefit limit'
    // A suppressed or incomplete effect still reserves its assigned points.
    if (!issue) {
      seen.add(uniqueKey)
      if (rule?.toc === 40) defenseCount++
      if (target) {
        // Integral Oath grants and immediately spends a point on its own oath.
        target.points++
        target.spent++
        earned++
        if (uncapped) cap++
      } else for (const { row, amount } of held) row.spent += amount
      committed += reserved
      issue = unavailable || effect.issue
    }
    const suppressible = ['Imbued Spell', 'Momentary Spell', 'Spell Resistance'].includes(b.name)
    const suppressed = suppressible && b.suppressed
    const active = !issue && !suppressed
    if (active) {
      activePoints += cost
      if (b.name === 'Drawback') drawbackCredits += cost
      if (b.name === 'Skillful') skillful += cost
    }
    return {
      id: b.id,
      name: b.name,
      cost,
      funding: integral ? (target ? { [target.name]: 1 } : {}) : { ...b.funding },
      ...(['Imbued Spell', 'Momentary Spell'].includes(b.name)
        ? {
            casterLevel: level,
            complexity: effect.complexity ?? null,
            ...(b.name === 'Imbued Spell'
              ? {
                  apparatus: effect.apparatus ?? null,
                  apparatusLinks: { ...apparatusLinks, example: effect.example },
                }
              : {}),
            maxComplexity: complexityLimit(level, b.name === 'Imbued Spell'),
          }
        : {}),
      funded: integral ? Number(!!target) : funded,
      choice: effect.choice,
      active,
      issue,
      suppressed,
      suppressible,
      constant: !rule?.triggered,
      url: oathLink(rule?.toc ?? 27),
      description: effect.description,
      modifiers: rule?.triggered ? [] : effect.modifiers,
    }
  })
  for (const o of kept) o.remaining = o.points - o.spent
  const remaining = Math.min(
    cap - committed,
    kept.reduce((sum, o) => sum + o.remaining, 0),
  )
  const training = boons.some((b) => b.active && b.name === 'Magical Gleaning')
  if (a.oathBoons.some((b) => b.name === 'On Pain of Death')) {
    for (const o of oaths)
      o.defiance =
        'On Pain of Death replaces the usual penalty with death. If resurrected, mark Kept. No atonement required.'
  }
  return {
    oaths,
    boons,
    level,
    cap,
    uncapped,
    earned,
    committed,
    activePoints,
    remaining,
    drawbackCredits,
    skillful,
    training,
  }
})

export function allocate(a: Actor, cost: number, skip?: string) {
  const snapshot = skip ? { ...a, oathBoons: a.oathBoons.filter((b) => b.id !== skip) } : a
  const ledger = oathLedger(snapshot)
  const funding: Record<string, number> = {}
  for (const row of ledger.oaths) {
    const amount = Math.min(cost, row.remaining)
    if (amount > 0) funding[row.name] = amount
    cost -= amount
  }
  return funding
}
