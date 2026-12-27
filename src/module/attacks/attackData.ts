import type { AttackData, AttackTargetData } from "./types";

// pure helpers for manipulating attack data - no Foundry in here, so they can
// be tested

/**
 * Give a target as many of the attack's unused damage rolls as it needs.
 */
export function takeUnusedDamageRolls(
  attack: AttackData,
  target: AttackTargetData,
  missingRollCount: number,
): { attack: AttackData; target: AttackTargetData } {
  const unused = attack.unusedDamageRolls;
  const count = Math.max(0, Math.min(missingRollCount, unused.length));
  if (count === 0) {
    return { attack, target };
  }
  return {
    attack: { ...attack, unusedDamageRolls: unused.slice(count) },
    target: {
      ...target,
      damageRolls: [...target.damageRolls, ...unused.slice(0, count)],
    },
  };
}

/**
 * Remove a target, returning its damage rolls to the attack so the next
 * target gets the same damage.
 */
export function removeTarget(attack: AttackData, targetId: string): AttackData {
  const removed = attack.targets.find((t) => t.id === targetId);
  if (!removed) return attack;
  return {
    ...attack,
    unusedDamageRolls: [...removed.damageRolls, ...attack.unusedDamageRolls],
    targets: attack.targets.filter((t) => t.id !== targetId),
  };
}

/**
 * Put an updated target back into an attack
 */
export function replaceTarget(
  attack: AttackData,
  target: AttackTargetData,
): AttackData {
  return {
    ...attack,
    targets: attack.targets.map((t) => (t.id === target.id ? target : t)),
  };
}

/**
 * Move damage rolls from targets with more than they need to those with fewer,
 * for when they share the damage out differently: the rolls stay the same, and
 * any left over are the attack's. Targets whose damage has been applied are
 * settled. Some can still be missing rolls after this.
 */
export function moveDamageRolls(
  attack: AttackData,
  getRequiredRollCount: (target: AttackTargetData) => number,
): AttackData {
  const released: AttackData["unusedDamageRolls"] = [];
  const kept = attack.targets.map((target) => {
    const required = getRequiredRollCount(target);
    if (target.applied !== null || target.damageRolls.length <= required) {
      return target;
    }
    released.push(...target.damageRolls.slice(required));
    return { ...target, damageRolls: target.damageRolls.slice(0, required) };
  });
  let result: AttackData = {
    ...attack,
    targets: kept,
    unusedDamageRolls: [...released, ...attack.unusedDamageRolls],
  };
  for (const target of kept) {
    if (target.applied !== null) continue;
    const taken = takeUnusedDamageRolls(
      result,
      target,
      getRequiredRollCount(target) - target.damageRolls.length,
    );
    result = replaceTarget(taken.attack, taken.target);
  }
  return result;
}

/**
 * Add a target alongside any existing ones, for attacks which can have
 * several (full-auto). A token already among the targets isn't added again.
 */
export function addTarget(
  attack: AttackData,
  target: AttackTargetData,
): AttackData {
  if (attack.targets.some((t) => t.tokenUuid === target.tokenUuid)) {
    return attack;
  }
  return { ...attack, targets: [...attack.targets, target] };
}

/**
 * A lone target of a Shot Dry attack gets the extra damage automatically, but
 * with more targets it has to be chosen. Before adding more targets to an
 * attack which already has its one, choose it explicitly so it keeps its
 * extra damage. (It can still be unchosen.)
 */
export function keepLoneShotDryTarget(attack: AttackData): AttackData {
  const [lone] = attack.targets;
  if (!attack.isShotDry || attack.targets.length !== 1 || lone.shotDryBonus) {
    return attack;
  }
  return { ...attack, targets: [{ ...lone, shotDryBonus: true }] };
}

/**
 * Single shots and bursts hit one target, so setting a target replaces any
 * existing one. The new target takes over the old one's damage rolls, because
 * they belong to the attack, not to whoever it was aimed at. (Walking fire
 * will add more.)
 */
export function setSingleTarget(
  attack: AttackData,
  target: AttackTargetData,
): AttackData {
  const inheritedRolls = attack.targets.flatMap((t) => t.damageRolls);
  return {
    ...attack,
    targets: [
      {
        ...target,
        damageRolls: [...inheritedRolls, ...target.damageRolls],
      },
    ],
  };
}

/**
 * For Trail of Cthulhu's automatic fire: change how many instances of damage
 * an extra target takes. They come from the first target's, which always keeps
 * one, so it can't be settled already. Returns null if it can't be done.
 *
 * @param firstShare how many the first target takes now
 */
export function updateTargetInstances(
  attack: AttackData,
  targetId: string,
  instances: number,
  firstShare: number,
): AttackData | null {
  const index = attack.targets.findIndex((t) => t.id === targetId);
  if (
    !attack.marginAutofire ||
    // not the first target, which takes whatever's left
    index < 1 ||
    attack.targets[0].applied !== null ||
    instances - attack.targets[index].instances > firstShare - 1
  ) {
    return null;
  }
  return replaceTarget(attack, { ...attack.targets[index], instances });
}
