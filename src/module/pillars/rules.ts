// Pillars of Sanity and Sources of Stability: one for each 3 full points of
// the rating they go with (Trail of Cthulhu 2e, PG pp. 69, 110–111). Pure
// functions: keep Foundry out of this file.

/** how many points of Sanity's rating support each Pillar */
export const ratingPerPillar = 3;

/**
 * How many a rating supports, one for each `ratingPerEach` full points; or
 * null if they don't go by the rating (0)
 */
export function getSupportedCount(
  rating: number,
  ratingPerEach: number,
): number | null {
  if (ratingPerEach <= 0) return null;
  return Math.max(0, Math.floor(rating / ratingPerEach));
}

/**
 * How many Pillars have to go when Sanity's rating drops from `before` to
 * `after`: one for each multiple of 3 it drops below (so 9 → 8 loses one,
 * and 10 → 5 two). None when it goes up.
 */
export function getLossCount(before: number, after: number): number {
  const count = (rating: number) =>
    getSupportedCount(rating, ratingPerPillar) ?? 0;
  return Math.max(0, count(before) - count(after));
}

/** In display order: by name, the lost ones last */
export function compareSupports(
  a: { name: string; isLost: boolean },
  b: { name: string; isLost: boolean },
): number {
  return Number(a.isLost) - Number(b.isLost) || a.name.localeCompare(b.name);
}
