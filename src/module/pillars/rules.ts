// Personal details counted by an ability's rating: one for each 3 full points
// of it, as Pillars of Sanity are (Trail of Cthulhu 2e, PG pp. 69, 110–111).
// Pure functions: keep Foundry out of this file.

/** how many rating points support each one */
export const ratingPerDetail = 3;

/** How many a rating supports */
export function getSupportedCount(rating: number): number {
  return Math.max(0, Math.floor(rating / ratingPerDetail));
}

/**
 * How many have to go when the rating drops from `before` to `after`: one
 * for each multiple of 3 it drops below (so 9 → 8 loses one, and 10 → 5
 * two). None when it goes up.
 */
export function getLossCount(before: number, after: number): number {
  return Math.max(0, getSupportedCount(before) - getSupportedCount(after));
}

/** What sits on one of a tracker's values */
export type DetailPlace = {
  /** the rating it needs, a multiple of 3 */
  value: number;
  /** the standing one there, by its index among them; null if there's room */
  index: number | null;
};

/**
 * Where they sit on the tracker: one on each multiple of 3 the rating
 * reaches, filled by the standing ones in order (so with a rating of 8 and
 * one standing, 3 holds it and 6 has room). Standing ones past what the
 * rating supports have no place.
 */
export function getDetailPlaces(
  rating: number,
  standingCount: number,
): DetailPlace[] {
  return Array.from({ length: getSupportedCount(rating) }, (_, i) => ({
    value: (i + 1) * ratingPerDetail,
    index: i < standingCount ? i : null,
  }));
}
