import { row, type Actor } from './model.ts'

// Runtime-only view of the HD chart for the shared sphere/choice code.
// Edits go to the card's arrays and details. The chart row is never
// saved as an actual class or added to the owner's advancement.
export type CardTraining = {
  Feats: number
  bonusForms?: Actor['features']
  hd: number
  bab: number
  cl: number
  Magic: number
  Combat: number
  Skill: number
  casting: boolean
  martial: boolean
  practitioner?: string
  inactiveFeatures?: string[]
  trade: boolean
  ability: string
  initial: number
  student: boolean
  cohort?: {
    die: number
    average: number
    hpAbility: string
    hpBonus: number
    max: number
    temporary: number
    practitioner: string
    modifiers: number[]
  }
  skills?: {
    ranks: number
    classes: string[]
    modifiers: number[]
    size: number
    camouflaged: boolean
    crafting: boolean
    skillful: boolean
  }
}
export const cardBudgets = ['Magic talents', 'Combat talents', 'Skill talents', 'Feats']
export function cardBudget(c: Actor, name: string) {
  return c.budgets.find((b) => b.name === name) ?? row.budgets.parse({ name })
}
export function trainingActor(c: Actor, profile: CardTraining): Actor {
  const mods = profile.cohort?.modifiers ?? profile.skills?.modifiers
  return {
    ...c,
    cardTraining: profile,
    scores: mods ? c.scores.map((s, i) => ({ ...s, mod: mods[i] })) : c.scores,
    classes: [
      row.classes.parse({
        id: c.id,
        name: 'Companion HD',
        hd: profile.cohort ? 'd' + profile.cohort.die : '',
        level: profile.hd,
        ranks: profile.skills?.ranks ?? 0,
        bab: profile.bab,
        cl: profile.cl,
      }),
    ],
    budgets: cardBudgets.map((name) => cardBudget(c, name)),
  }
}
