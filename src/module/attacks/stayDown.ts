import { getTranslated } from "../../functions/getTranslated";
import { settings } from "../../settings/settings";
import { isPCActor } from "../actors/pc";
import { replaceTarget } from "./attackData";
import type { AttackEdit } from "./attackEdits";
import type { AttackMessage } from "./attackTargets";
import {
  getAttackData,
  resolveTargetLive,
  setAttackData,
} from "./attackTargets";
import { getReplaceableRoll, replaceDamageDie } from "./stayDownRules";
import type { AttackData } from "./types";
import type { AbilitySpend } from "./walkingFire";
import {
  getAttackWeapon,
  getCombatPointPaymentsLive,
  payFor,
  planPayment,
} from "./walkingFire";

export type StayDownEdit = Extract<AttackEdit, { kind: "stayDown" }>;

/**
 * Work out paying for "…And Stay Down!", with the attacker's pools as they are
 * now. Returns the plan, or a warning saying why it can't be done.
 */
export function planStayDown(
  message: AttackMessage,
  { targetId, rollIndex, die, payment }: StayDownEdit,
): { attack: AttackData; spends: AbilitySpend[] } | { warning: string } {
  const latest = getAttackData(message);
  const target = latest?.targets.find((t) => t.id === targetId);
  const roll =
    latest && target
      ? getReplaceableRoll(latest, target, resolveTargetLive(latest, target))
      : null;
  if (
    !settings.useStayDown.get() ||
    !isPCActor(getAttackWeapon(message)?.actor) ||
    !latest ||
    !target ||
    // it has to be the one they were offered
    roll?.rollIndex !== rollIndex ||
    roll.die !== die
  ) {
    return { warning: getTranslated("StayDownTooLate") };
  }
  const paid = planPayment(
    message,
    payment,
    getCombatPointPaymentsLive(message),
  );
  if ("warning" in paid) return paid;
  return {
    attack: replaceTarget(
      latest,
      replaceDamageDie(target, rollIndex, latest.attackSpend),
    ),
    spends: paid.spends,
  };
}

/**
 * Pay to replace a damage die. Runs on the GM's client (see `editAttack`),
 * after the requester has already checked it with `planStayDown`, so if it
 * can't be done now, it quietly doesn't happen.
 */
export async function stayDownNow(
  message: AttackMessage,
  edit: StayDownEdit,
): Promise<void> {
  const plan = planStayDown(message, edit);
  if ("warning" in plan) return;
  await payFor(plan.spends, () => setAttackData(message, plan.attack));
}
