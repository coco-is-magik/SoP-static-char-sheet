import {
  type Actor,
  abilities,
  abilityScore,
  abilityMod,
  level,
  stat,
  saves,
  signed,
  skillTotal,
} from './model.ts'
import {
  alignment,
  forbidden,
  customOath,
  oathboundChoices,
  castingFocus,
  severances,
  oathboundRules,
  permanent,
} from './oaths.ts'
import { fearCondition, defeatism, contributions, imbuedEnergizeBody } from './effects.ts'

export function strainStatus(a: Actor) {
  const { abilities: pair, damage, abilityDamage, insanity } = a.strain
  if (!pair) return
  const score = pair.reduce((n, key) => n + abilityScore(a, abilities.indexOf(key)), 0) - abilityDamage
  const edge = Math.floor(score / 2)
  const threshold = Math.max(0, 4 + Math.floor(level(a) / 3) - Math.floor(abilityDamage / 2))
  const rest = Math.max(1, abilityMod(a, 'CHA'), abilityMod(a, 'WIS'))
  return {
    score,
    edge,
    threshold,
    rest,
    damage,
    atEdge: damage >= edge,
    insanity: insanity || damage >= score,
  }
}

export function adjustStrain(a: Actor, amount: number) {
  const status = strainStatus(a)
  if (!status || !Number.isSafeInteger(amount)) return
  const damage = Math.max(0, status.damage + amount)
  if (!Number.isSafeInteger(damage)) return
  a.strain.damage = damage
  a.strain.insanity = status.insanity || damage >= status.score
  if (amount > 0 && amount >= status.threshold) return damage >= status.edge ? 'Greater' : 'Lesser'
}

// Keep situational bonuses out of the unconditional sheet totals.
function situational(a: Actor, c: Record<string, string>) {
  switch (c.Severance) {
    case 'Dead Senses':
    case 'Paranoia': {
      const pain = c.Severance === 'Dead Senses'
      return (
        (pain ? 'Against pain · ' : 'Against charm · ') +
        saves.map((k) => k + ' ' + signed(stat(a, k) + (pain ? 4 : 2))).join(' · ')
      )
    }
    case 'Hallucination':
      return 'Will against illusions ' + signed(stat(a, 'Will') - 4)
    case 'Night Terrors':
      if (c.Fatigued !== 'yes') return ''
      return imbuedEnergizeBody(a)
        ? 'Energize Body suppresses fatigue. The failed rest still prevents spell preparation.'
        : 'Fatigued. −2 STR and DEX. Cannot run or charge.'
    case 'Extreme Measures': {
      if (c.Suppressed === 'yes') return 'Suppressed for 24 hours.'
      const bluff = a.skills.find((s) => s.name === 'Bluff')
      const competence = Math.max(
        0,
        ...contributions(a)
          .filter((m) => m.target === 'Skill: Bluff' && m.type === 'Competence' && !m.suppressed)
          .map((m) => m.value),
      )
      return (
        alignment(a) +
        (bluff
          ? ' · Bluff to conceal ' + signed(skillTotal(a, bluff) + Math.max(0, 10 - competence))
          : '')
      )
    }
    default:
      return ''
  }
}

export function castingRestriction(a: Actor, suspended: boolean) {
  const spellcraftDC = 15 + stat(a, 'MSB')
  const restriction = suspended
    ? 'Spellcasting suspended. Atone or choose a new focus in an 8-hour ritual to resume casting.'
    : 'Breaking or forsaking the focus, or having no oath to uphold, suspends spellcasting until atonement or an 8-hour ritual to choose a new focus.'
  const vulnerability =
    'Identifying your magic reveals the focus. A creature can use a move action for a DC ' +
    spellcraftDC +
    ' Spellcraft check to gain +2 AC and saves against your magic for 1 minute.'
  return { suspended, spellcraftDC, restriction, vulnerability }
}

export function oathboundCasting(a: Actor) {
  const c = oathboundChoices(a)
  const oath = castingFocus(c)
  if (!oath || !c) return
  const base = {
    drawback: 'Oathbound Casting',
    drawbackUrl: oathboundRules,
    focus: oath.name === customOath ? c.Code : oath.name,
    drawbackCredits: oath.drawbackCredits,
    summary: oath.summary,
    detail: c.Commitment || '',
    toc: oath.toc,
    ...castingRestriction(a, c.Suspended === 'yes'),
  }
  const severance = oath.name === forbidden ? permanentSeverance(a) : undefined
  if (oath.name !== forbidden || !severance) return base
  return { ...base, severance, strain: strainStatus(a) }
}

export function permanentSeverance(a: Actor) {
  const c = permanent(a)
  if (!c) return
  const s = severances.get(c.Severance)!
  const loss = c.Severance === 'Severed Senses' ? c.Loss : ''
  const notes = [
    loss === 'Blinded'
      ? 'Blinded. −2 AC, no positive DEX or dodge to AC, −4 STR and DEX skills and opposed Perception checks. Sight checks fail.'
      : loss === 'Deafened'
        ? 'Deafened. −4 initiative, 20% verbal spell failure. Hearing checks fail.'
        : loss,
    c.Detail,
    fearCondition(a, c),
    defeatism(c) ? 'Active penalties −' + defeatism(c) : '',
    situational(a, c),
  ]
    .filter(Boolean)
    .join(' · ')
  return { tier: s.tier, effect: s.effect, toc: s.toc, name: c.Severance, notes }
}
