/**
 * Guns which run out on a 1, instead of counting ammo (Trail of Cthulhu 2e,
 * Purist: PG p. 94). A roll of 1 finds the gun empty, so the attack misses
 * whatever its total, and the gun has to be reloaded. The first shot from a
 * full gun is safe (PG p. 155).
 */

export const loadStateValues = ["full", "used", "empty"] as const;

export type LoadState = (typeof loadStateValues)[number];

/** Anything else that uses ammo, like a bow, still counts it */
export function runsOutOnOne(
  weapon: { usesAmmo: boolean; isGunfire: boolean },
  { useEmptyGuns }: { useEmptyGuns: boolean },
): boolean {
  return useEmptyGuns && weapon.usesAmmo && weapon.isGunfire;
}

/**
 * Whether an attack with a gun which runs out on a 1 finds it empty. Not if a
 * 1 already means something else, which needs the gun to have fired: a jam, or
 * a damaging failure.
 */
export function isFoundEmpty({
  hitDie,
  loadState,
  oneCanJam,
  oneIsDamagingFailure,
}: {
  hitDie: number;
  loadState: LoadState;
  oneCanJam: boolean;
  oneIsDamagingFailure: boolean;
}): boolean {
  return (
    hitDie === 1 && loadState !== "full" && !oneCanJam && !oneIsDamagingFailure
  );
}
