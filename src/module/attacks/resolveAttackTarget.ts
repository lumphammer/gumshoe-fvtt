import type { BelowZeroRule } from "./belowZero";
import { getDiesBelowZero } from "./belowZero";
import { getDarknessHitThresholdModifier } from "../darkness/rules";
import type { Lethality } from "./lethality";
import { applyCoverToLethality } from "./lethality";
import { getMarginInstances, shareInstances } from "./marginAutofire";
import type { DamageInstance, DamageResult } from "./resolveDamage";
import { getDamageInstances, resolveDamage } from "./resolveDamage";
import {
  defaultHitThreshold,
  getEffectiveHitThreshold,
  isAttackHit,
  getRequiredDamageRollCount,
  getBurstBulletCount,
  getShotDryExtraDice,
  isCriticalHit,
  shotDryMaxTargets,
} from "./rules";
import type { AttackData, AttackTargetData } from "./types";

/** Live information about the target, read from its actor */
export type TargetActorInfo = {
  hitThreshold: number | null;
  armor: number | null;
  health: number | null;
  isHuman: boolean;
  immuneToLethality: boolean;
  /** null if they aren't an NPC */
  belowZeroRule: BelowZeroRule | null;
};

export type ResolveOptions = {
  useCriticalHits: boolean;
  useGunfireOnHumans: boolean;
  useLethality: boolean;
  npcsDieBelowZero: boolean;
};

export type ResolvedAttackTarget = {
  hitThreshold: number;
  isHit: boolean;
  isCritical: boolean;
  /**
   * how many bullets hit: 1, or up to 3 for a burst. For Trail of Cthulhu's
   * automatic fire, how many instances of damage they take
   */
  bulletCount: number;
  /** extra Lethality dice from Shot Dry */
  shotDryExtraDice: number;
  /** damage rolls this hit needs in all */
  requiredRollCount: number;
  /** damage rolls still needed before this hit can be resolved */
  missingRollCount: number;
  armor: number;
  /** the attack's Lethality after cover, or null if it has none */
  lethality: Lethality | null;
  /** what each damage roll does; empty for a miss or missing rolls */
  instances: DamageInstance[];
  /** null for a miss, missing rolls, or a target without Health */
  damage: DamageResult | null;
  /** whether the target dies below 0 Health, rather than being wounded */
  diesBelowZero: boolean;
};

/**
 * The targets getting Shot Dry's extra damage: a lone target automatically,
 * otherwise the (first two) chosen ones.
 */
export function getShotDryTargets(attack: AttackData): AttackTargetData[] {
  if (!attack.isShotDry) return [];
  if (attack.targets.length === 1) return attack.targets;
  return attack.targets
    .filter((t) => t.shotDryBonus)
    .slice(0, shotDryMaxTargets);
}

/**
 * Work out everything about one target of an attack. Pure, so the card and the
 * apply logic agree, and so it can be tested.
 */
export function resolveAttackTarget(
  attack: AttackData,
  target: AttackTargetData,
  info: TargetActorInfo,
  {
    useCriticalHits,
    useGunfireOnHumans,
    useLethality,
    npcsDieBelowZero,
  }: ResolveOptions,
  /** for a burst walked across targets: bullets which hit earlier ones */
  bulletsAlreadyFired = 0,
  /**
   * for Trail of Cthulhu's automatic fire: their share of the instances of
   * damage, or null for all of them
   */
  instanceShare: number | null = null,
): ResolvedAttackTarget {
  const hitThreshold = getEffectiveHitThreshold({
    baseHitThreshold: info.hitThreshold ?? defaultHitThreshold,
    cover: target.cover,
    attackerIsHurt: attack.attackerIsHurt,
    attackerIsExhausted: attack.attackerIsExhausted,
    attackerIsSurprised: attack.attackerIsSurprised,
    zeroRatedModifier: attack.zeroRatedHitThresholdModifier,
    calledShotModifier: attack.calledShot?.hitThresholdModifier ?? 0,
    secondTargetModifier: attack.secondTargetHitThresholdModifier,
    targetIsSurprised: target.surprised,
    targetIsLitUp: target.litUp,
    darknessModifier: getDarknessHitThresholdModifier(
      target.darkness,
      attack.rangeName,
    ),
  });
  const isHit = isAttackHit({
    hitTotal: attack.hitTotal,
    hitDie: attack.hitDie,
    hitThreshold,
    oneIsDamagingFailure: attack.oneIsDamagingFailure,
    gunFoundEmpty: attack.gunFoundEmpty,
  });
  const isBurst = attack.fireMode === "burst";
  // a burst only has so many bullets, even walked across several targets
  const bulletCount =
    isHit && isBurst
      ? Math.max(
          0,
          Math.min(
            getBurstBulletCount(attack.hitTotal - hitThreshold),
            attack.burstSize - bulletsAlreadyFired,
          ),
        )
      : isHit && attack.marginAutofire
        ? (instanceShare ?? getMarginInstances(attack.hitTotal - hitThreshold))
        : 1;
  // on a burst, a critical hit applies to the first bullet
  const isCritical =
    useCriticalHits &&
    isHit &&
    bulletCount > 0 &&
    isCriticalHit({
      hitDie: attack.hitDie,
      hitTotal: attack.hitTotal,
      hitThreshold,
    });
  const shotDryTargets = getShotDryTargets(attack);
  const shotDryExtraDice =
    isHit && shotDryTargets.some((t) => t.id === target.id)
      ? getShotDryExtraDice(shotDryTargets.length)
      : 0;
  const requiredRollCount = getRequiredDamageRollCount({
    isHit,
    isCritical,
    bulletCount,
    extraDice: shotDryExtraDice,
  });
  const missingRollCount = Math.max(
    0,
    requiredRollCount - target.damageRolls.length,
  );
  const armor = target.armorOverride ?? info.armor ?? 0;
  const lethality =
    useLethality && attack.lethality
      ? applyCoverToLethality(attack.lethality, target.cover)
      : null;

  const instances =
    isHit && missingRollCount === 0
      ? getDamageInstances({
          rolls: target.damageRolls,
          isCritical,
          bulletCount,
          extraDice: shotDryExtraDice,
          lethality,
          immuneToLethality: info.immuneToLethality,
        })
      : [];
  // once damage has been applied, the live Health already includes it, so
  // resolve from the Health it was applied to - otherwise the breakdown
  // changes (e.g. the gunfire bonus vanishes) as soon as it is applied
  const startingHealth = target.applied?.previousHealth ?? info.health;
  const diesBelowZero = getDiesBelowZero(info.belowZeroRule, npcsDieBelowZero);
  const damage =
    instances.length > 0 && startingHealth !== null
      ? resolveDamage({
          startingHealth,
          instances,
          armor,
          applyGunfireOnHumans:
            useGunfireOnHumans && attack.isGunfire && info.isHuman,
          diesBelowZero,
        })
      : null;

  return {
    hitThreshold,
    isHit,
    isCritical,
    bulletCount,
    shotDryExtraDice,
    requiredRollCount,
    missingRollCount,
    armor,
    lethality,
    instances,
    damage,
    diesBelowZero,
  };
}

/**
 * How many instances of damage each target of Trail of Cthulhu's automatic
 * fire takes, in order: the margin over the first one's Hit Threshold says how
 * many there are, and it takes whatever the others don't.
 */
export function getInstanceShares(
  attack: AttackData,
  infoFor: (target: AttackTargetData) => TargetActorInfo,
  options: ResolveOptions,
): number[] {
  const [first, ...others] = attack.targets.map((target) =>
    resolveAttackTarget(attack, target, infoFor(target), options),
  );
  if (first === undefined) return [];
  return shareInstances(
    first.isHit ? first.bulletCount : 0,
    others.map(({ isHit }, i) => (isHit ? attack.targets[i + 1].instances : 0)),
  );
}

/**
 * Whether changing Trail of Cthulhu's automatic fire like this would give a
 * target whose damage has been applied more or less of it: then the same
 * damage could be dealt twice, so it has to be undone first.
 */
export function changesSettledShares(
  before: AttackData,
  after: AttackData,
  infoFor: (target: AttackTargetData) => TargetActorInfo,
  options: ResolveOptions,
): boolean {
  if (!before.marginAutofire) return false;
  const old = getInstanceShares(before, infoFor, options);
  const updated = getInstanceShares(after, infoFor, options);
  return before.targets.some(
    ({ id, applied }, i) =>
      applied !== null &&
      old[i] !== updated[after.targets.findIndex((t) => t.id === id)],
  );
}

/**
 * Resolve a target in the context of the whole attack. For a burst walked
 * across several targets, earlier targets use up bullets first, so a later
 * one may get fewer (or none). A target not yet in the attack is resolved as
 * if it were added at the end.
 */
export function resolveAttackTargetInAttack(
  attack: AttackData,
  target: AttackTargetData,
  infoFor: (target: AttackTargetData) => TargetActorInfo,
  options: ResolveOptions,
): ResolvedAttackTarget {
  if (attack.marginAutofire) {
    const index = attack.targets.findIndex((t) => t.id === target.id);
    const targets =
      index === -1
        ? [...attack.targets, target]
        : attack.targets.with(index, target);
    const shares = getInstanceShares({ ...attack, targets }, infoFor, options);
    return resolveAttackTarget(
      attack,
      target,
      infoFor(target),
      options,
      0,
      shares.at(index),
    );
  }
  let bulletsFired = 0;
  for (const other of attack.targets) {
    if (other.id === target.id) break;
    if (attack.fireMode === "burst") {
      const resolved = resolveAttackTarget(
        attack,
        other,
        infoFor(other),
        options,
        bulletsFired,
      );
      if (resolved.isHit) bulletsFired += resolved.bulletCount;
    }
  }
  return resolveAttackTarget(
    attack,
    target,
    infoFor(target),
    options,
    bulletsFired,
  );
}

/** How many of a burst's bullets have hit someone */
export function getBurstBulletsFired(
  attack: AttackData,
  infoFor: (target: AttackTargetData) => TargetActorInfo,
  options: ResolveOptions,
): number {
  let bulletsFired = 0;
  for (const target of attack.targets) {
    const resolved = resolveAttackTarget(
      attack,
      target,
      infoFor(target),
      options,
      bulletsFired,
    );
    if (resolved.isHit) bulletsFired += resolved.bulletCount;
  }
  return bulletsFired;
}
