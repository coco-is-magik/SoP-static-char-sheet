import { row, type Actor } from './model.ts'

// Runtime-only view of the HD chart for the shared sphere/choice code.
// Edits go to the card's arrays and details. The chart row is never
// saved as an actual class or added to the owner's advancement.
export type CardTraining = {
  Feats: number
  hd: number
  bab: number
  cl: number
  Magic: number
  Combat: number
  Skill: number
  casting: boolean
  martial: boolean
  trade: boolean
  ability: string
  initial: number
  student: boolean
}
export const cardBudgets = ['Magic talents', 'Combat talents', 'Skill talents', 'Feats']
export function cardBudget(c: Actor, name: string) {
  return c.budgets.find((b) => b.name === name) ?? row.budgets.parse({ name })
}
export function trainingActor(c: Actor, profile: CardTraining): Actor {
  return {
    ...c,
    cardTraining: profile,
    classes: [
      row.classes.parse({
        id: c.id,
        name: 'Companion HD',
        level: profile.hd,
        bab: profile.bab,
        cl: profile.cl,
      }),
    ],
    budgets: cardBudgets.map((name) => cardBudget(c, name)),
  }
}
