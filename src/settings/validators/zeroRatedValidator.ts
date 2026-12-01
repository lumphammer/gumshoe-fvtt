import { z } from "zod";

export const zeroRatedRulesValidator = z.object({
  needsRating: z.boolean(),
  difficultyModifier: z.number().int(),
  oneIsDamagingFailure: z.boolean(),
  damageModifier: z.number().int(),
});
