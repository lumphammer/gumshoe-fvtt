/**
 * The rule that being good at Athletics makes you harder to hit, kept free of
 * Foundry so it can be tested. "If your Athletics rating is 8 or more, your
 * Hit Threshold … is 4. Otherwise, your Hit Threshold is 3" (Trail of Cthulhu
 * 2e, PG p. 59, and the same in GUMSHOE's other games).
 */

/** The rating at which an ability raises its owner's Hit Threshold */
export const raisedHitThresholdRating = 8;

/**
 * What a change to the ability's rating makes its owner's Hit Threshold, or
 * null if the change doesn't affect it. Only crossing 8 does, so a Hit
 * Threshold changed by hand stays as it is until then. `normal` is the Hit
 * Threshold of someone without the rating: having it is worth 1 more.
 */
export function getHitThresholdForRatingChange(
  before: number,
  after: number,
  normal: number,
): number | null {
  const wasRaised = before >= raisedHitThresholdRating;
  const isRaised = after >= raisedHitThresholdRating;
  if (wasRaised === isRaised) return null;
  return isRaised ? normal + 1 : normal;
}
