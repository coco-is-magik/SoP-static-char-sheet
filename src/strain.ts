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
import { alignment, forbidden, oathChoices, oathInfo, severances } from './oaths.ts'
import { fearCondition, defeatism, contributions } from './effects.ts'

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
      return c.Fatigued === 'yes' ? 'Fatigued. −2 STR and DEX. Cannot run or charge.' : ''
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

export function oathSummary(a: Actor) {
  const c = oathChoices(a)
  const oath = oathInfo(c)
  if (!oath || !c) return
  const base = { ...oath, detail: c.Commitment || '' }
  if (oath.name !== forbidden) return base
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
  return { ...base, severance: { ...s, name: c.Severance, notes }, strain: strainStatus(a) }
}
