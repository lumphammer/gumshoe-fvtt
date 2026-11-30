import { z } from "zod";

export const abilityLayoutValidator = z.enum(["grouped", "list"]);

export type ValidatorAbilityLayout = z.infer<typeof abilityLayoutValidator>;
