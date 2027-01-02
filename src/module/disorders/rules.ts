// Resisting a disorder when something sets it off, with a Stability test
// (Trail of Cthulhu 2e, PG p. 112; Night's Black Agents, pp. 84–87; Fall of
// DELTA GREEN, p. 123). Failing one loses no more Stability. Pure functions:
// keep Foundry out of this file.

import { z } from "zod";

import {
  difficultyModifierKinds,
  doesTestSucceed,
  getTestDifficulty,
} from "../abilityTests/outcome";
import type { DifficultyModifier } from "../abilityTests/outcome";
import { stabilityStates } from "../stability/states";
import type { StabilityState } from "../stability/states";

/** Nearly every disorder's, in every game */
export const resistDifficulty = 4;

/** The Difficulty, with the disorder's own modifier and being Shaken, etc. */
export function getResistDifficulty(
  modifier: number,
  conditions: readonly DifficultyModifier[],
): number {
  return getTestDifficulty(resistDifficulty + modifier, conditions);
}

/** The most points worth spending on a test: enough to succeed on a 1 */
export function getMaxUsefulResistSpend(difficulty: number): number {
  return Math.max(0, difficulty - 1);
}

const recordSchema = z.object({
  disorderName: z.string(),
  stabilityName: z.string(),
  difficulty: z.number(),
  /** what made it harder, apart from the disorder itself */
  conditions: z.array(
    z.object({
      kind: z.enum(difficultyModifierKinds),
      state: z
        .enum(stabilityStates as [StabilityState, ...StabilityState[]])
        .nullable(),
      amount: z.number(),
    }),
  ),
  /** what the die showed, and the total with points spent */
  die: z.number(),
  total: z.number(),
  /** from Stability, and any Bonds */
  spends: z.array(z.object({ name: z.string(), spend: z.number() })),
  /** what happens, if it wasn't resisted ("" if it was) */
  episode: z.string(),
});

/**
 * Everything the card shows, settled when it's rolled. Names are stored
 * rather than ids, so it still reads correctly after something's renamed or
 * deleted.
 */
export type ResistTestRecord = z.infer<typeof recordSchema>;

export const isResisted = ({
  total,
  difficulty,
}: Pick<ResistTestRecord, "total" | "difficulty">): boolean =>
  doesTestSucceed(total, difficulty);

export function serializeResistTestRecord(record: ResistTestRecord): string {
  return JSON.stringify(record);
}

/** Read a record back from a card's attribute, or null if it's malformed */
export function parseResistTestRecord(
  text: string | null,
): ResistTestRecord | null {
  try {
    return recordSchema.safeParse(JSON.parse(text ?? "")).data ?? null;
  } catch {
    return null;
  }
}
