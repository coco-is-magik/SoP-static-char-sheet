import { crimsonThrone } from './adventurePath.ts'
import { z } from 'zod'
export const optionalRules = z.strictObject({
  adventurePath: z.literal(crimsonThrone).optional(),
  extraCampaignTrait: z.boolean().optional(),
  traitExchange: z.boolean().optional(),
  classNotAnAnimal: z.boolean().optional(),
  backgroundSkills: z.boolean().optional(),
  elephantInTheRoom: z.boolean().optional(),
  jobSkillPoint: z.boolean().optional(),
})
