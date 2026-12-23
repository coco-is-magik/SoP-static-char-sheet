import { z } from 'zod'
export const optionalRules = z.strictObject({
  traitExchange: z.boolean().optional(),
  classNotAnAnimal: z.boolean().optional(),
  backgroundSkills: z.boolean().optional(),
  elephantInTheRoom: z.boolean().optional(),
  jobSkillPoint: z.boolean().optional(),
})
