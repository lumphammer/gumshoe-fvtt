// Regaining Stability in a scene with a Source of Stability (Trail of Cthulhu
// 2e, PG p. 116): spend an Interpersonal point, and test Stability. Pure
// functions: keep Foundry out of this file.

import { z } from "zod";

import type { TestOutcome } from "../abilityTests/outcome";
import { isSuccessfulOutcome, testOutcomes } from "../abilityTests/outcome";
import { getPoolWithPoints } from "../refreshes/rules";

export const sourceTestDifficulty = 2;

/** What has to be spent, usually from an Interpersonal ability */
export const sourceTestCost = 1;

/** Stability points a test gives back: its margin, on a success */
export function getSourceTestMargin({
  outcome,
  total,
  difficulty,
}: {
  outcome: TestOutcome;
  total: number;
  difficulty: number;
}): number {
  return isSuccessfulOutcome(outcome) ? Math.max(0, total - difficulty) : 0;
}

/**
 * The most Stability that's worth spending on a test. A point spent adds one
 * to the margin, but it's one down already, so all it can do is turn a
 * failure into a success: this is enough for any roll that can succeed.
 */
export function getMaxUsefulSpend({
  difficulty,
  oneAlwaysFails,
}: {
  difficulty: number;
  /** zero-rated, under some games' rules: then nothing can rescue a 1 */
  oneAlwaysFails: boolean;
}): number {
  return Math.max(0, difficulty - (oneAlwaysFails ? 2 : 1));
}

/**
 * The Stability pool after a test: the points spent on it come off first,
 * then the margin goes on, up to what the pool refreshes to
 */
export function getStabilityAfterSourceTest({
  pool,
  spend,
  margin,
  target,
}: {
  pool: number;
  spend: number;
  margin: number;
  target: number;
}): number {
  return getPoolWithPoints(pool - spend, margin, target);
}

const recordSchema = z.object({
  sourceName: z.string(),
  stabilityName: z.string(),
  difficulty: z.number(),
  /** what the die showed, and the total with points spent */
  die: z.number(),
  total: z.number(),
  outcome: z.enum(testOutcomes as [TestOutcome, ...TestOutcome[]]),
  /** Stability points regained: fewer than the margin if the pool's full */
  regained: z.number(),
  spends: z.array(z.object({ name: z.string(), spend: z.number() })),
});

/**
 * Everything the card shows, settled when it's rolled. Names are stored
 * rather than ids, so it still reads correctly after something's renamed or
 * deleted.
 */
export type SourceTestRecord = z.infer<typeof recordSchema>;

export function serializeSourceTestRecord(record: SourceTestRecord): string {
  return JSON.stringify(record);
}

/** Read a record back from a card's attribute, or null if it's malformed */
export function parseSourceTestRecord(
  text: string | null,
): SourceTestRecord | null {
  try {
    return recordSchema.safeParse(JSON.parse(text ?? "")).data ?? null;
  } catch {
    return null;
  }
}
