import { changeTogether, poolUpdate } from "../../functions/changeTogether";
import { createKeyedQueue } from "../../functions/createKeyedQueue";
import { getTranslated } from "../../functions/getTranslated";
import { settings } from "../../settings/settings";
import type { AbilityItem } from "../items/exports";
import { isAbilityItem } from "../items/exports";
import type { ItemView } from "../actors/pcDerived";
import {
  findGeneralAbility,
  findGeneralAbilityIn,
} from "../items/findGeneralAbility";
import type { WeaponItem } from "../items/weapon";
import { isWeaponItem } from "../items/weapon";
import { addTarget, keepLoneShotDryTarget, replaceTarget } from "./attackData";
import type { AnyRoll, AttackMessage } from "./attackTargets";
import {
  createAttackTarget,
  fillMissingDamageRolls,
  getAttackData,
  reshareDamageRolls,
  resolveTargetLive,
  showRolls,
} from "./attackTargets";
import { getCombatPointPayments } from "./combatPoints";
import type { WalkingFirePayment } from "./rules";
import type { AttackData, AttackTargetData } from "./types";
import { getWalkingFirePayments } from "./rules";

export function getAttackWeapon(message: AttackMessage): WeaponItem | null {
  const weapon = fromUuidSync(message.system.weaponUuid);
  return isWeaponItem(weapon) ? weapon : null;
}

/** The ability they attacked with: the weapon's could have changed since */
export function getAttackAbilityName(
  message: AttackMessage,
  weaponAbilityName: string,
): string {
  return message.system.abilityName || weaponAbilityName;
}

/**
 * How the attacker can pay to walk their fire, from their pools right now.
 * Null if we can't find the weapon or its ability.
 */
export type WalkingFireOptions = {
  weaponAbilityName: string;
  payments: WalkingFirePayment[];
};

/**
 * How the attacker can pay to walk their fire, from their items (a snapshot's
 * or the live actor's), the weapon's ability, and the other abilities which
 * can pay (`walkingFireSpendAbilities`). Null if they lack the weapon's
 * ability.
 */
export function getWalkingFirePaymentsIn(
  items: readonly ItemView[],
  weaponAbilityName: string,
  spendAbilityNames: readonly string[],
): WalkingFireOptions | null {
  const weaponAbility = findGeneralAbilityIn(items, weaponAbilityName);
  if (!weaponAbility) return null;
  const otherAbilities = spendAbilityNames
    .map((name) => findGeneralAbilityIn(items, name))
    .filter(
      (ability): ability is NonNullable<typeof ability> =>
        ability !== undefined && ability !== weaponAbility,
    )
    // in case a name is listed twice
    .filter((ability, i, all) => all.indexOf(ability) === i)
    .map((ability) => ({ name: ability.name, pool: ability.system.pool ?? 0 }));
  return {
    weaponAbilityName: weaponAbility.name,
    payments: getWalkingFirePayments({
      weaponPool: weaponAbility.system.pool ?? 0,
      otherAbilities,
    }),
  };
}

/**
 * How the attacker can pay for one of Trail of Cthulhu's combat options (see
 * `combatPoints.ts`): another target for automatic fire (PG p. 96), or
 * "…And Stay Down!" (p. 95). Null if they lack the weapon's ability.
 */
export function getCombatPointPaymentsIn(
  items: readonly ItemView[],
  weaponAbilityName: string,
  {
    useKillingFever,
    stabilityAbility,
  }: { useKillingFever: boolean; stabilityAbility: string },
): WalkingFireOptions | null {
  const weaponAbility = findGeneralAbilityIn(items, weaponAbilityName);
  if (!weaponAbility) return null;
  const stability = useKillingFever
    ? findGeneralAbilityIn(items, stabilityAbility)
    : undefined;
  return {
    weaponAbilityName: weaponAbility.name,
    payments: getCombatPointPayments({
      weaponPool: weaponAbility.system.pool ?? 0,
      stabilityName: stability?.name ?? null,
    }),
  };
}

export function getCombatPointPaymentsLive(
  message: AttackMessage,
): WalkingFireOptions | null {
  const weapon = getAttackWeapon(message);
  if (!weapon?.actor) return null;
  return getCombatPointPaymentsIn(
    weapon.actor.items.contents,
    getAttackAbilityName(message, weapon.system.ability),
    {
      useKillingFever: settings.useKillingFever.get(),
      stabilityAbility: settings.stabilityAbility.get(),
    },
  );
}

export function getWalkingFirePaymentsLive(
  message: AttackMessage,
): WalkingFireOptions | null {
  const weapon = getAttackWeapon(message);
  const actor = weapon?.actor ?? null;
  if (!weapon || !actor) return null;
  if (message.system.marginAutofire) {
    return getCombatPointPaymentsLive(message);
  }
  return getWalkingFirePaymentsIn(
    actor.items.contents,
    getAttackAbilityName(message, weapon.system.ability),
    settings.walkingFireSpendAbilities.get(),
  );
}

/** Points to take from an ability */
export type AbilitySpend = { ability: AbilityItem; spend: number };

/**
 * Attackers' payments run one at a time each, whichever card they're for, so
 * they can't pay for two things with the same point.
 */
const runExclusiveForAttacker = createKeyedQueue();

export function payingOneAtATime(
  message: AttackMessage,
  job: () => Promise<void>,
): Promise<void> {
  return runExclusiveForAttacker(
    getAttackWeapon(message)?.actor?.uuid ?? "",
    job,
  );
}

/** Take points and change the card: both happen, or neither does */
export async function payForAttackChange(
  message: AttackMessage,
  spends: readonly AbilitySpend[],
  attack: AttackData,
): Promise<void> {
  await changeTogether([
    ...spends.map(({ ability, spend }) =>
      poolUpdate(ability, ability.system.pool - spend),
    ),
    {
      action: "update",
      documentName: "ChatMessage",
      updates: [{ _id: message.id, system: attack }],
    },
  ]);
}

/**
 * What a payment takes from the attacker's abilities, or a warning saying why
 * they can't make it. Only payments they could choose from right now are
 * allowed, whatever the payment says it costs.
 *
 * @param user who's paying. (They can have lost the attacker since.)
 */
export function planPayment(
  message: AttackMessage,
  payment: WalkingFirePayment,
  options: WalkingFireOptions | null,
  user: User | null,
): { spends: AbilitySpend[] } | { warning: string } {
  const actor = getAttackWeapon(message)?.actor ?? null;
  const live = options?.payments.find(
    (p) => (p.other?.name ?? null) === (payment.other?.name ?? null),
  );
  const weaponAbility = options
    ? findGeneralAbility(actor, options.weaponAbilityName)
    : undefined;
  const otherAbility = live?.other
    ? findGeneralAbility(actor, live.other.name)
    : undefined;
  if (
    !live ||
    !weaponAbility ||
    !isAbilityItem(weaponAbility) ||
    (live.other && !(otherAbility && isAbilityItem(otherAbility)))
  ) {
    return { warning: getTranslated("CantFindWalkingFireAbilities") };
  }
  if (!user || !actor?.testUserPermission(user, "OWNER")) {
    return { warning: getTranslated("CantSpendTheirPoints") };
  }
  if (!live.affordable) {
    return { warning: getTranslated("NotEnoughPointsToSpend") };
  }
  return {
    spends: [
      { ability: weaponAbility, spend: live.weaponSpend },
      ...(live.other && otherAbility && isAbilityItem(otherAbility)
        ? [{ ability: otherAbility, spend: live.other.spend }]
        : []),
    ].filter(({ spend }) => spend > 0),
  };
}

type WalkFirePlan = {
  /** the attack with the new target added */
  attack: AttackData;
  target: AttackTargetData;
};

/**
 * Work out walking the attack's fire onto a token (p. 100), with the
 * attacker's pools as they are now. Returns the plan, or a warning saying why
 * it can't be done.
 */
export function planWalkFire(
  message: AttackMessage,
  payment: WalkingFirePayment,
  token: TokenDocument,
  user: User | null,
): WalkFirePlan | { warning: string } {
  const latest = getAttackData(message);
  const paid = planPayment(
    message,
    payment,
    getWalkingFirePaymentsLive(message),
    user,
  );
  if (!latest) {
    return { warning: getTranslated("CantFindWalkingFireAbilities") };
  }
  if (latest.targets.some((t) => t.tokenUuid === token.uuid)) {
    return {
      warning: getTranslated("AlreadyATarget", { TokenName: token.name ?? "" }),
    };
  }
  const [first] = latest.targets;
  if (
    latest.marginAutofire &&
    (first === undefined ||
      first.applied !== null ||
      resolveTargetLive(latest, first).bulletCount < 2)
  ) {
    return { warning: getTranslated("NoExtraDamageToShare") };
  }
  const target = { ...createAttackTarget(token), walked: true };
  const withTarget = addTarget(keepLoneShotDryTarget(latest), target);
  const resolved = resolveTargetLive(withTarget, target);
  if (!resolved.isHit) {
    return {
      warning: getTranslated(
        latest.marginAutofire ? "ExtraTargetWouldMiss" : "WalkingFireWouldMiss",
        { TokenName: token.name ?? "" },
      ),
    };
  }
  if (latest.fireMode === "burst" && resolved.bulletCount === 0) {
    return { warning: getTranslated("BurstHasNoBulletsLeft") };
  }
  if ("warning" in paid) return paid;
  return { attack: withTarget, target };
}

/**
 * Walk the attack's fire onto a token: pay for it, then add them to the
 * attack and roll their damage. Runs on the GM's client (see `editAttack`),
 * after the requester has already checked it with `planWalkFire`, so if it
 * can't be done now, it quietly doesn't happen.
 *
 * @param user who asked for it, to show the dice as theirs
 */
export async function walkFireNow(
  message: AttackMessage,
  payment: WalkingFirePayment,
  token: TokenDocument,
  user: User | null,
): Promise<void> {
  await payingOneAtATime(message, async () => {
    const plan = planWalkFire(message, payment, token, user);
    if ("warning" in plan) return;
    let changed: { attack: AttackData; rolls: AnyRoll[] };
    if (plan.attack.marginAutofire) {
      changed = await reshareDamageRolls(plan.attack);
    } else {
      const filled = await fillMissingDamageRolls(plan.attack, plan.target);
      changed = {
        attack: replaceTarget(filled.attack, filled.target),
        rolls: filled.rolls,
      };
    }
    await showRolls(changed.rolls, user);
    // the dice take a while, and the points could have gone meanwhile
    const paid = planPayment(
      message,
      payment,
      getWalkingFirePaymentsLive(message),
      user,
    );
    if ("warning" in paid) return;
    await payForAttackChange(message, paid.spends, changed.attack);
  });
}
