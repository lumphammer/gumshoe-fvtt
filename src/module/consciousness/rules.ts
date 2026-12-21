// Tests to stay conscious when Health runs out (Trail of Cthulhu 2e, PG p. 90,
// and much the same in GUMSHOE's other games). Pure functions: keep Foundry
// out of this file.

import { deadHealth, seriouslyWoundedHealth } from "../attacks/rules";

/** Straining to stay conscious can't take Health below this: it can't kill */
export const lowestStrainedHealth = deadHealth + 1;

/** The Difficulty of a consciousness test: how far below 0 Health is */
export function getConsciousnessDifficulty(health: number): number {
  return Math.max(0, -health);
}

/**
 * Whether someone on this much Health can have a consciousness test to make:
 * below 0, but alive. On -1 there's no need: a die can't miss Difficulty 1.
 */
export function canTestConsciousness(health: number): boolean {
  return getConsciousnessDifficulty(health) > 1 && health > deadHealth;
}

/**
 * Whether losing Health calls for a consciousness test: when it first drops
 * below 0, and again when it first leaves someone Seriously Wounded. Doing
 * both at once only takes one test.
 */
export function needsConsciousnessTest(before: number, after: number): boolean {
  if (after >= before || !canTestConsciousness(after)) {
    return false;
  }
  return (
    before >= 0 ||
    (before > seriouslyWoundedHealth && after <= seriouslyWoundedHealth)
  );
}

/** The most Health someone can give up to stay conscious */
export function getMaxStrain(health: number): number {
  return Math.max(0, health - lowestStrainedHealth);
}

/** A test that's been called for: whose, and which (see `consciousnessTestId`) */
export type ConsciousnessCall = {
  actorUuid: string;
  actorName: string;
  testId: string;
};

/** What happened in a consciousness test, for its chat card */
export type ConsciousnessTestRecord = {
  difficulty: number;
  die: number;
  strain: number;
  succeeded: boolean;
  /** what Health is called, and the change if they strained */
  healthName: string;
  healthBefore: number;
  healthAfter: number;
};

/** The test's result: each point of strain costs 1 Health, for +1 */
export function resolveConsciousnessTest({
  health,
  strain,
  die,
}: {
  health: number;
  strain: number;
  die: number;
}): Omit<ConsciousnessTestRecord, "healthName"> {
  // from Health before the strain comes off it
  const difficulty = getConsciousnessDifficulty(health);
  return {
    difficulty,
    die,
    strain,
    succeeded: die + strain >= difficulty,
    healthBefore: health,
    healthAfter: health - strain,
  };
}

function parseFields<T extends object>(
  text: string | null,
  fields: Record<keyof T & string, "string" | "number" | "boolean">,
): T | null {
  if (!text) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const record = parsed as Record<string, unknown>;
  return Object.entries(fields).every(
    ([key, type]) => typeof record[key] === type,
  )
    ? (record as T)
    : null;
}

/** Read a call back from a chat card attribute, or null if it's malformed */
export function parseConsciousnessCall(
  text: string | null,
): ConsciousnessCall | null {
  return parseFields<ConsciousnessCall>(text, {
    actorUuid: "string",
    actorName: "string",
    testId: "string",
  });
}

/** Read a record back from a chat card attribute, or null if it's malformed */
export function parseConsciousnessTestRecord(
  text: string | null,
): ConsciousnessTestRecord | null {
  return parseFields<ConsciousnessTestRecord>(text, {
    difficulty: "number",
    die: "number",
    strain: "number",
    succeeded: "boolean",
    healthName: "string",
    healthBefore: "number",
    healthAfter: "number",
  });
}
