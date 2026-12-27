/**
 * What Trail of Cthulhu 2e charges for a combat option: a point which doesn't
 * add to the roll. Pure rules, with no Foundry.
 */

import type { WalkingFirePayment } from "./rules";

/** Usually 1 point of the weapon's ability... */
export const combatPointCost = 1;
/** ...or, in a killing fever, 2 Stability (PG p. 94) */
export const killingFeverCost = 2;

/** The ways to pay for a combat option */
export function getCombatPointPayments({
  weaponPool,
  stabilityName,
}: {
  weaponPool: number;
  /** null without A Killing Fever */
  stabilityName: string | null;
}): WalkingFirePayment[] {
  return [
    {
      weaponSpend: combatPointCost,
      other: null,
      affordable: weaponPool >= combatPointCost,
    },
    ...(stabilityName === null
      ? []
      : [
          {
            weaponSpend: 0,
            other: { name: stabilityName, spend: killingFeverCost },
            // it can take you below 0
            affordable: true,
          },
        ]),
  ];
}
