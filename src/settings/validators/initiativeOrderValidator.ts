import { z } from "zod";

export const initiativeOrderValidator = z.enum([
  "ratingThenPool",
  "poolThenRating",
]);

export type ValidatorInitiativeOrder = z.infer<typeof initiativeOrderValidator>;
