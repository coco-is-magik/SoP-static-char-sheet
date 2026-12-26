import { z } from 'zod'
import type { Actor } from './model.ts'
import { activeAlternates } from './ancestry.ts'
import { ratfolk } from './ratfolk.ts'
import type { moves } from './effects.ts'
export const traits = ['Legs', 'Fins', 'Wings', 'Burrow', 'Climber'] as const
const points = z.number().int().min(0).max(4).default(0)
export const creation = z
  .strictObject({ Legs: points, Fins: points, Wings: points, Burrow: points, Climber: points })
  .refine((t) => Object.values(t).reduce((n, v) => n + v, 0) <= 4, 'At most four creation points')
type Mode = (typeof moves)[number]
const racial: Record<string, Partial<Record<Mode, number>>> = {
  Fenghuang: { Fly: 30 },
  'Aquatic Elf': { Swim: 30 },
  Adaro: { Swim: 50 },
  Boggard: { Swim: 30 },
  Cecaelia: { Swim: 40 },
  'Cecaelia (Spheres)': { Swim: 30 },
  'Deep One Hybrid': { Swim: 30 },
  Gathlain: { Fly: 40 },
  Gillman: { Swim: 30 },
  Grindylow: { Swim: 30 },
  Grippli: { Climb: 20 },
  Locathah: { Swim: 60 },
  Merfolk: { Swim: 50 },
  'Monkey Goblin': { Climb: 30 },
  Naiad: { Swim: 30 },
  Sahuagin: { Swim: 60 },
  Strix: { Fly: 60 },
  Syrinx: { Fly: 60 },
  Triton: { Swim: 40 },
  Trox: { Burrow: 20 },
  Undine: { Swim: 30 },
  Vanara: { Climb: 20 },
  'Vine Leshy': { Climb: 20 },
  Wyvaran: { Fly: 30 },
}
export function baseMovement(a: Actor, key: Mode) {
  const race = a.ancestry
  if (!race) return a.nums[key] ?? 0
  const c = race.creation
  if (race.name === 'Created' && c) {
    return {
      Speed: 20 + 10 * c.Legs,
      Armored: 0,
      Swim: c.Fins ? 10 + 10 * c.Fins : 0,
      Fly: c.Wings >= 2 ? 30 : 0,
      Burrow: c.Burrow ? 5 + 10 * c.Burrow : 0,
      Climb: c.Climber ? 10 + 10 * c.Climber : 0,
    }[key]
  }
  if (key === 'Speed' && ratfolk(race.name) && activeAlternates(a).includes('Surface Sprinter'))
    return 30
  return key === 'Speed' ? race.speed : (racial[race.name]?.[key] ?? 0)
}
