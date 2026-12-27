import { z } from "zod";

export const calledShotLocationsValidator = z.array(
  z.object({
    name: z.string(),
    hitThreshold: z.number().int().min(0),
    weaponDamage: z.number().int().min(0),
    unarmedDamage: z.number().int().min(0),
  }),
);
