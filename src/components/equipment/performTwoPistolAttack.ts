import { pickTargetTokens } from "../../module/attacks/attackTargets";
import {
  canFireTwoPistols,
  isPairOfPistols,
  twoPistolsCost,
  twoTargetsHitThresholdModifier,
} from "../../module/attacks/twoPistols";
import { isAbilityItem } from "../../module/items/exports";
import { settings } from "../../settings/settings";
import type { PerformAttackArgs1, PerformAttackArgs2 } from "./performAttack";
import { actorsAttacking, performAttack } from "./performAttack";

/** Whose Hit Threshold goes up, if there are two of them */
export type HarderTarget = "none" | "first" | "second";

type Shot = {
  args: PerformAttackArgs1;
  range: Omit<PerformAttackArgs2, "fireMode" | "token" | "twoPistols">;
};

/**
 * Fire two pistols: two attacks, one after the other, each with its own card.
 * The second pays the extra point, so it's given back if that shot can't be
 * made. Everything's decided before the first is rolled, including who each is
 * at: the first two of the user's targets, or both at the only one.
 */
export async function performTwoPistolAttack({
  first,
  second,
  harderTarget,
}: {
  first: Shot;
  second: Shot;
  harderTarget: HarderTarget;
}): Promise<void> {
  const { ability, weapon } = first.args;
  const attacker = weapon.actor;
  const canFire = () =>
    isAbilityItem(ability) &&
    canFireTwoPistols(ability.system.rating, {
      useTwoPistols: settings.useTwoPistols.get(),
    }) &&
    weapon !== second.args.weapon &&
    // (it could have been taken off them)
    attacker?.items.get(second.args.weapon.id ?? "") === second.args.weapon &&
    second.args.weapon.system.ability === ability.name &&
    isPairOfPistols(weapon.system, second.args.weapon.system);
  if (attacker === null || !canFire() || actorsAttacking.has(attacker)) {
    return;
  }
  const tokens = settings.useDamageApplication.get()
    ? pickTargetTokens({ allowSelected: false })
    : [];
  const modifierFor = (target: HarderTarget) =>
    harderTarget === target ? twoTargetsHitThresholdModifier : 0;
  actorsAttacking.add(attacker);
  try {
    // the first can use up the bonus pool
    let { bonusPool } = first.args;
    const fired = await performAttack({
      ...first.args,
      setBonusPool: (value) => {
        bonusPool = value;
        first.args.setBonusPool(value);
      },
    })({
      ...first.range,
      fireMode: "single",
      token: tokens.at(0) ?? null,
      twoPistols: { spend: 0, hitThresholdModifier: modifierFor("first") },
    });
    // the second one can have changed in the meantime
    if (!fired || !canFire()) return;
    await performAttack({ ...second.args, bonusPool })({
      ...second.range,
      fireMode: "single",
      token: tokens.at(1) ?? tokens.at(0) ?? null,
      twoPistols: {
        spend: twoPistolsCost,
        hitThresholdModifier: modifierFor("second"),
      },
    });
  } finally {
    actorsAttacking.delete(attacker);
  }
}
