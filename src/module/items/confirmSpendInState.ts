import * as constants from "../../constants";
import { confirmADoodleDo } from "../../functions/confirmADoodleDo";
import type { PCModel } from "../actors/pc";
import { hasHurtPenalties } from "../hurt/isHurt";
import { isShakenOrWorse } from "../stability/states";

/**
 * Ask before someone who's Shaken (or worse) or Hurt (or worse) spends
 * Investigative points: they can't (Fall of DELTA GREEN, p. 113; Trail of
 * Cthulhu 2e, PG p. 90), though the GM may allow it. Resolves to whether to go
 * ahead.
 *
 * @param poolName what they're spending from
 */
export async function confirmSpendInState(
  actor: Actor.Implementation | null,
  poolName: string,
): Promise<boolean> {
  const state =
    actor?.type === constants.pc
      ? (actor.system as PCModel).getStabilityState()
      : null;
  if (!(state !== null && isShakenOrWorse(state)) && !hasHurtPenalties(actor)) {
    return true;
  }
  return confirmADoodleDo({
    message: "SpendWhileShakenConfirm",
    confirmText: "Spend",
    cancelText: "Cancel",
    confirmIconClass: "fa-check",
    resolveFalseOnCancel: true,
    values: { ActorName: actor?.name ?? "", AbilityName: poolName },
  });
}
