// Using an ability like Cthulhu Mythos costs Stability and Sanity, depending
// on what it reveals and not on the points spent (Trail of Cthulhu 2e, PG pp.
// 52, 110). There's no test to avoid it. Pure functions: keep Foundry out of
// this file.

import { getCappedRating } from "../bonds/adaptation";
import { getPoolWithoutRefresh } from "../refreshes/rules";
import type { StabilityThresholds } from "../stability/states";
import { getTraumaConsequences, getTraumaState } from "../stability/trauma";

type Points = { id: string; name: string; pool: number; rating: number };

/** One thing a revelation changed, to show it and to undo it */
export type RevelationChange = {
  /** the ability's */
  id: string;
  name: string;
  field: "pool" | "rating";
  before: number;
  after: number;
};

/**
 * What a revelation does: Stability comes off the pool, and Sanity off the
 * rating (and off the pool, if that's now above it). It isn't a Mythos shock,
 * so being Shaken by it costs no more Sanity; but becoming Shattered (Blasted)
 * costs a point of Stability's rating, as it always does (PG p. 105). Only
 * what really changes is listed.
 */
export function getRevelationChanges({
  stability,
  sanity,
  loss,
  thresholds,
}: {
  /** null if they don't have it: then there's none to lose */
  stability: Points | null;
  sanity: Points | null;
  loss: { stability: number; sanity: number };
  /** the Stability states', or null if they're off */
  thresholds: StabilityThresholds | null;
}): RevelationChange[] {
  const changes: RevelationChange[] = [];
  const add = (
    { id, name, ...before }: Points,
    field: RevelationChange["field"],
    after: number,
  ) => {
    if (after !== before[field]) {
      changes.push({ id, name, field, before: before[field], after });
    }
  };
  if (stability !== null) {
    const poolAfter = stability.pool - Math.max(0, loss.stability);
    const { ratingLoss } = getTraumaConsequences({
      stateBefore: getTraumaState(stability.pool, thresholds),
      poolAfter,
      thresholds,
      causesSanityLoss: false,
      sanityLostThisOperation: 0,
    });
    add(stability, "pool", poolAfter);
    add(stability, "rating", Math.max(0, stability.rating - ratingLoss));
  }
  if (sanity !== null) {
    const ratingAfter = Math.max(0, sanity.rating - Math.max(0, loss.sanity));
    add(sanity, "rating", ratingAfter);
    add(
      sanity,
      "pool",
      // (one above its rating already is left alone if nothing's lost)
      ratingAfter === sanity.rating
        ? sanity.pool
        : Math.min(sanity.pool, ratingAfter),
    );
  }
  return changes;
}

/**
 * An ability's pool and rating once what a revelation did to it is undone.
 * Either may have changed since: it gives back what was lost, and the pool
 * doesn't go past the rating for that (or what it was). Neither goes past the
 * rating's cap, which may have come down (Sanity's does as Cthulhu Mythos goes
 * up).
 */
export function getPointsWithoutRevelation(
  { pool, rating }: { pool: number; rating: number },
  changes: readonly Omit<RevelationChange, "id" | "name">[],
  cap: number | null,
): { pool: number; rating: number } {
  // (one that's over its cap already stays as it is)
  const capped = (before: number, after: number) =>
    Math.max(before, getCappedRating(after, cap));
  const restoredRating = changes
    .filter(({ field }) => field === "rating")
    .reduce((sum, { before, after }) => sum + before - after, rating);
  const ratingAfter = capped(rating, restoredRating);
  const poolAfter = changes
    .filter(({ field }) => field === "pool")
    .reduce(
      (points, change) =>
        getPoolWithoutRefresh(points, change, -Infinity, ratingAfter),
      pool,
    );
  return { pool: capped(pool, poolAfter), rating: ratingAfter };
}
