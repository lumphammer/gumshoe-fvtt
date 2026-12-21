// Mastery, an optional Pulp rule (Trail of Cthulhu 2e, PG p. 85): someone
// with a rating of 8 or more in a General ability can spend 1 point to roll
// two dice and take the higher, instead of adding 1. Pure functions: keep
// Foundry out of this file.

import * as c from "../../constants";

/** The rating an ability needs */
export const masteryRating = 8;

/** Points an extra die costs, which don't add to the roll */
export const extraDieCost = 1;

/**
 * Can an extra die be bought for a test or attack with this General ability?
 * The rule's for Investigators (GMG p. 264), so only PCs, and never for
 * Stability.
 */
export function canBuyExtraDie(
  ability: { readonly name: string | null; readonly rating: number },
  /** the type of actor whose ability it is */
  ownerType: string | undefined,
  s: { readonly useMastery: boolean; readonly stabilityAbility: string },
): boolean {
  return (
    s.useMastery &&
    ownerType === c.pc &&
    ability.rating >= masteryRating &&
    ability.name !== s.stabilityAbility
  );
}

/** The dice to roll. (With two, the total of the dice is the higher one.) */
export function getTestDice(extraDie: boolean): string {
  return extraDie ? "2d6kh" : "1d6";
}
