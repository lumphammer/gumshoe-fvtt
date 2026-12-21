// What healing needs to know about whoever's being healed, from a plain view
// of them (a snapshot, or the live actor). Keep documents out of this file.

import { findHealthAbilityIn } from "../actors/pcDerived";
import { getBelowZeroRuleIn, getDiesBelowZero } from "../attacks/belowZero";
import { getWoundState } from "../attacks/rules";
import { findGeneralAbilityIn } from "../items/findGeneralAbility";
import type { Patient } from "./rules";

type ActorView = {
  readonly type: unknown;
  readonly system: unknown;
  readonly items: Parameters<typeof findHealthAbilityIn>[0];
};

/** The pool to restore, as it is now: null if they don't have it */
export function getPatientIn(
  actor: ActorView,
  poolName: string,
  npcsDieBelowZero: boolean,
): Patient | null {
  const ability = findGeneralAbilityIn(actor.items, poolName);
  if (ability === undefined) return null;
  const { pool = 0, rating = 0 } = ability.system;
  return {
    pool,
    rating,
    woundState:
      findHealthAbilityIn(actor.items) === ability
        ? getWoundState(
            pool,
            getDiesBelowZero(getBelowZeroRuleIn(actor), npcsDieBelowZero),
          )
        : null,
  };
}
