import { z } from "zod";

export const personalDetailsValidator = z
  .array(
    z.object({
      name: z.string(),
      type: z.enum(["text", "item"]),
      drive: z.boolean().optional(),
      countedBy: z.string().optional(),
      loseOnRatingDrop: z.boolean().optional(),
      lossStat: z.string().optional(),
    }),
  )
  .optional();

export type ValidatorPersonalDetails = z.infer<typeof personalDetailsValidator>;
