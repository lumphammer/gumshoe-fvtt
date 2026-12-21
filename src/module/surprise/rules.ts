// Being surprised (GUMSHOE SRD; Trail of Cthulhu 2e, PG pp. 84, 92). Pure
// functions: keep Foundry out of this file.

/** The Surprised status effect's id */
export const surprisedStatusId = "surprised";

/**
 * Being surprised adds this to the Difficulty of General tests, including
 * the Hit Thresholds of whoever they attack
 */
export const surprisedDifficultyPenalty = 2;

/** Added to a surprised target's Hit Threshold (PG pp. 84, 92) */
export const surprisedTargetHitThresholdModifier = -2;

/**
 * Put whoever's surprised after everyone else, leaving both groups in the
 * order they were in: surprised combatants act last
 */
export function moveSurprisedToEnd<T>(
  combatants: readonly T[],
  isSurprised: (combatant: T) => boolean,
): T[] {
  return [
    ...combatants.filter((combatant) => !isSurprised(combatant)),
    ...combatants.filter((combatant) => isSurprised(combatant)),
  ];
}
