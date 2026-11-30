// The optional Exhausted condition (Trail of Cthulhu 2e, PG p. 101). Pure
// functions: keep Foundry out of this file.

/** The Exhausted status effect's id */
export const exhaustedStatusId = "exhausted";

/** Exhaustion adds this to the Difficulty of General tests */
export const exhaustedDifficultyPenalty = 1;

/** Exhaustion adds this to opponents' Hit Thresholds */
export const exhaustedHitThresholdPenalty = 1;

/**
 * The points an exhausted character regains in a refresh: half of those
 * spent, rounded up, in the players' favour (5 spent gives 3 back)
 */
export function getExhaustedRefreshGain(spent: number): number {
  return Math.ceil(Math.max(0, spent) / 2);
}

/**
 * Whether a change to a pool which "exhausts its owner at 0" exhausts them:
 * only when it goes from above 0 to 0 or below, so it doesn't happen again
 * while the pool stays empty (e.g. after the status is turned off by hand)
 */
export function doesPoolChangeExhaust(before: number, after: number): boolean {
  return before > 0 && after <= 0;
}

/**
 * Whether spending from a pool which "exhausts its owner at 0" would exhaust
 * them: when it spends their last points, after any refund (a Boosted
 * ability's simple spend gives 1 back)
 */
export function doesSpendExhaust(
  pool: number,
  spend: number,
  refund = 0,
): boolean {
  return spend > 0 && doesPoolChangeExhaust(pool, pool - spend + refund);
}
