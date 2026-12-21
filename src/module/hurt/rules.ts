// What being Hurt (or worse) does, besides the wound itself (Trail of Cthulhu
// 2e, PG p. 90; Fall of DELTA GREEN, p. 094). Pure functions: keep Foundry
// out of this file.

import { hurtHealth } from "../attacks/rules";
import { woundStatusStates } from "../attacks/woundStatus";

/** Being Hurt adds this to the Difficulty of General tests */
export const hurtDifficultyPenalty = 1;

/**
 * Whether someone is Hurt, or worse. If wound statuses follow Health
 * (`useWoundStatusEffects`), it goes by the status, so it can be overridden
 * by hand. If they don't, nothing keeps the status up to date, so it goes by
 * Health, or a status set by hand.
 */
export function isHurtFrom({
  statusesFollowHealth,
  statuses,
  health,
}: {
  statusesFollowHealth: boolean;
  statuses: readonly string[];
  /** null if they don't have any */
  health: number | null;
}): boolean {
  if (woundStatusStates.some((state) => statuses.includes(state))) return true;
  return !statusesFollowHealth && health !== null && health <= hurtHealth;
}
