import { bonus as adjustment } from './effects.ts'
import data from './companionTables.json' with { type: 'json' }
import { type Actor, hitPoints, component, saves, level, abilityScore, stat } from './model.ts'
import { bab } from './progression.ts'
import { animalSource, limits } from './roster.ts'
export function bonded(a: Actor, c: Actor) {
  const pet = c.details.Source === 'Pet',
    familiar = pet || c.details.Source === 'Familiar'
  const b = familiar ? limits(a) : undefined
  const limited = !!(b && (pet || b.combined) && !b.normalPet)
  const source = familiar ? undefined : animalSource(a, c)
  const scale = familiar ? (pet ? (b!.combined ? 0 : b!.pet) : b!.familiar) : (source?.level ?? 0)
  const animal = Object.hasOwn(data.animals, c.details.Form)
    ? data.animals[c.details.Form as keyof typeof data.animals]
    : null
  if (scale < 1 || (!familiar && !animal)) return
  const rows = familiar ? data.familiars : data.progression
  const index = Math.min(rows.length - 1, familiar ? Math.floor((scale - 1) / 2) : scale - 1)
  const row = rows[index],
    hd = familiar ? Math.max(1, c.nums.HD || 0, level(a)) : +row[1]
  const base = animal?.base
  const growth = animal && animal.level <= scale && !familiar
  const alt = c.details.Growth === 'Dexterity and Constitution'
  const g = growth && !alt ? animal.growth : undefined
  const scores = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'].map((n, i) => {
    if (familiar) return abilityScore(c, i) + (i === 3 && !limited ? +row[2] - c.scores[i].base : 0)
    const inc = growth && alt && [1, 2].includes(i) ? 2 : (g?.scores[i] ?? 0)
    return (
      Math.max(
        i === 3 && source?.source === 'Green Magic' ? 6 : 0,
        (base?.scores[i] ?? 10) + inc + (i < 2 ? +row[9] : 0),
      ) +
      abilityScore(c, i) -
      10
    )
  })
  if (!familiar)
    for (let i = 4; i <= hd; i += 4) {
      const k = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'].indexOf(c.details['Increase ' + i])
      if (k >= 0) scores[k]++
    }
  const mods = scores.map((n) => Math.floor((n - 10) / 2))
  const saveValues = saves.map(
    (n, i) =>
      (familiar ? Math.max(component(a, n, 'Base'), i === 2 ? 0 : 2) : +row[i + 3]) +
      mods[[2, 1, 4][i]] +
      adjustment(c, n),
  )
  const hp = familiar
    ? Math.floor(hitPoints(a).max / 2)
    : Math.max(
        hd,
        Math.floor(hd * (4.5 + mods[2])) +
          adjustment(c, 'Maximum HP') +
          (c.features.some((f) => !f.archived && f.category === 'Feat' && f.name === 'Toughness')
            ? Math.max(3, hd)
            : 0),
      )
  const size = g?.size || base?.size || ''
  const ac = familiar
    ? stat(c, 'Armor class') + Number(row[1])
    : 10 +
      mods[1] +
      (base?.armor ?? 0) +
      (g?.armor || 0) +
      Number(row[8]) +
      adjustment(c, 'Armor class') +
      (size === 'Large' ? -1 : size === 'Small' ? 1 : 0)
  const attack = familiar ? c.details.Attack : g?.attack || base?.attack
  const bonus = familiar ? bab(a) : Number(row[2])
  const abilities = rows
    .slice(0, index + 1)
    .map((r) => r.at(-1))
    .flatMap((n) => n?.split(', ') ?? [])
    .filter(
      (n) =>
        n &&
        n !== '—' &&
        n !== '-' &&
        (!limited ||
          !/^(share spells|deliver touch spells|scry on familiar|speak with animals of its kind|spell resistance)$/i.test(
            n,
          )),
    )
    .join(' · ')
  return {
    scale,
    melee: bonus + mods[0] + adjustment(c, 'Attack'),
    ranged: bonus + mods[1] + adjustment(c, 'Attack'),
    temporary: hitPoints(c).temporary,
    hp,
    ac,
    hd,
    maximum: hd,
    attack,
    speed: familiar ? c.details.Speed : g?.speed || base?.speed,
    bab: bonus,
    saves: saveValues,
    scores,
    abilities,
    summary: [
      limited ? 'Pet · animal ally' : familiar ? 'Familiar' : 'Druid ' + scale,
      hd + ' HD',
      'BAB +' + bonus,
      'saves ' + saveValues.join(' / '),
      scores.join(' / '),
      familiar ? '' : row[7] + ' feats · ' + row[10] + ' tricks',
      abilities,
      source?.scope,
    ]
      .filter(Boolean)
      .join(' · '),
  }
}
