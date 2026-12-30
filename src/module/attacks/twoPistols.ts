/**
 * Firing two pistols in one round (Trail of Cthulhu 2e, Pulp: PG p. 93): two
 * ordinary attacks, for a point more. Pure rules, with no Foundry.
 */

/** The rating it takes */
export const twoPistolsRating = 5;

/** Points for the second pistol, which don't add to either roll */
export const twoPistolsCost = 1;

/** Added to one target's Hit Threshold (their choice), if there are two */
export const twoTargetsHitThresholdModifier = 2;

export function canFireTwoPistols(
  rating: number,
  { useTwoPistols }: { useTwoPistols: boolean },
): boolean {
  return useTwoPistols && rating >= twoPistolsRating;
}

type Pistol = {
  isPistol: boolean;
  ability: string;
  fireModes: string;
};

/** Whether these can be fired together, given they're not the same one */
export function isPairOfPistols(a: Pistol, b: Pistol): boolean {
  return (
    a.isPistol &&
    b.isPistol &&
    a.ability === b.ability &&
    // (they're fired one shot each)
    a.fireModes !== "alwaysAuto" &&
    b.fireModes !== "alwaysAuto"
  );
}
