/**
 * "…And Stay Down!" (Trail of Cthulhu 2e, PG p. 95): once damage has been
 * rolled, pay to count the die as the number of points spent on the attack.
 * Pure rules, with no Foundry.
 */

import type { ResolvedAttackTarget } from "./resolveAttackTarget";
import type { AttackData, AttackTargetData } from "./types";

/** A damage roll whose die can be replaced, and what the die shows now */
export type ReplaceableRoll = { rollIndex: number; die: number };

/**
 * The damage roll a target would have replaced next: the lowest, if the points
 * spent on the attack beat it. Each payment replaces one die. Null if there
 * isn't one, or the damage is settled. (A Lethality die isn't a number of
 * points of damage, so it can't be replaced, even while that rule's off.)
 */
export function getReplaceableRoll(
  attack: Pick<AttackData, "attackSpend" | "lethality">,
  target: Pick<AttackTargetData, "applied" | "damageRolls">,
  resolved: Pick<
    ResolvedAttackTarget,
    "isHit" | "requiredRollCount" | "missingRollCount"
  >,
): ReplaceableRoll | null {
  if (
    target.applied !== null ||
    !resolved.isHit ||
    attack.lethality !== null ||
    resolved.missingRollCount > 0
  ) {
    return null;
  }
  return (
    target.damageRolls
      // (it can have more than it needs, e.g. if it's no longer a critical hit)
      .slice(0, resolved.requiredRollCount)
      .map(({ die, rolledDie }, rollIndex) => ({ rollIndex, die, rolledDie }))
      .filter(
        ({ die, rolledDie }) => rolledDie === null && die < attack.attackSpend,
      )
      .map(({ rollIndex, die }) => ({ rollIndex, die }))
      .toSorted((a, b) => a.die - b.die)
      .at(0) ?? null
  );
}

/** Count one of a target's damage dice as the points spent on the attack */
export function replaceDamageDie(
  target: AttackTargetData,
  rollIndex: number,
  attackSpend: number,
): AttackTargetData {
  return {
    ...target,
    damageRolls: target.damageRolls.map((roll, i) =>
      i === rollIndex
        ? {
            die: attackSpend,
            total: roll.total + attackSpend - roll.die,
            rolledDie: roll.die,
          }
        : roll,
    ),
  };
}
