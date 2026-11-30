import { z } from "zod";

import { normalizeAbilityCategories } from "../abilityCategories";

/** Takes categories in either form, and gives back objects */
export const abilityCategoriesValidator = z
  .array(
    z.union([
      z.string(),
      z.object({ name: z.string(), iconPath: z.string().optional() }),
    ]),
  )
  .transform(normalizeAbilityCategories);

export type ValidatorAbilityCategoriesInput = z.input<
  typeof abilityCategoriesValidator
>;
export type ValidatorAbilityCategories = z.output<
  typeof abilityCategoriesValidator
>;
