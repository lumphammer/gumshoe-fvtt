// Hooks for attack cards, which read the targets' and the attacker's actors
// through snapshots. The ones which look things up live (which token a target
// is, which weapon made the attack) aren't compiled ("use no memo"), so the
// lookups run on every render.

import * as c from "../../constants";
import { useActorListSnapshot } from "../../hooks/useActorsSnapshot";
import type { ActorSnapshot } from "../../hooks/useActorSnapshot";
import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import { useSettings } from "../../hooks/useSettings";
import { useSnapshot } from "../../hooks/useSnapshot";
import type { AttackMessage } from "../../module/attacks/attackTargets";
import { getTargetActor } from "../../module/attacks/attackTargets";
import type {
  ResolveOptions,
  TargetActorInfo,
} from "../../module/attacks/resolveAttackTarget";
import { getTargetActorInfoIn } from "../../module/attacks/targetActorInfo";
import { canUser } from "../../module/permissions";
import type { AttackTargetData } from "../../module/attacks/types";
import { getTokenActorsCounter } from "../../module/snapshots/gameStores";
import type { WalkingFireOptions } from "../../module/attacks/walkingFire";
import {
  getAttackAbilityName,
  getAttackWeapon,
  getCombatPointPaymentsIn,
  getWalkingFirePaymentsIn,
} from "../../module/attacks/walkingFire";

/** What an attack card shows of a target's actor */
export type TargetView = {
  /** false if the token, or its actor, has gone */
  exists: boolean;
  name: string | null;
  info: TargetActorInfo;
  /** whether this user may see the target's Health (Observer or better) */
  canSeeHealth: boolean;
};

/** Each target's actor, as the card shows it, by target id */
export function useTargetViews(
  targets: readonly AttackTargetData[],
): Readonly<Record<string, TargetView>> {
  "use no memo";
  // which actor a target's token has can change without the actor changing
  useSnapshot(getTokenActorsCounter());
  const actors = targets.map(
    (target) => getTargetActor(target) as Actor.Implementation | null,
  );
  return useActorListSnapshot(actors, (snapshots) =>
    Object.fromEntries(
      targets.map((target, i): [string, TargetView] => {
        const snapshot = snapshots[i] ?? null;
        return [
          target.id,
          {
            exists: snapshot !== null,
            name: snapshot?.name ?? null,
            info: getTargetActorInfoIn(snapshot),
            // (the live actor's, but a selector runs again on every change to
            // it, ownership included)
            canSeeHealth: canUser(actors[i], "OBSERVER"),
          },
        ];
      }),
    ),
  );
}

/** The settings which change how attacks resolve */
export function useResolveOptions(): ResolveOptions {
  return useSettings((s) => ({
    useCriticalHits: s.useCriticalHits,
    useGunfireOnHumans: s.useGunfireOnHumans,
    useLethality: s.useLethalityAndAutofire,
    npcsDieBelowZero: s.npcsDieBelowZero,
  }));
}

/**
 * How the attacker can pay for something, from their items' snapshots and the
 * weapon's ability, or null if they can't
 */
function useAttackerPayments(
  msg: AttackMessage,
  getOptions: (
    actor: ActorSnapshot,
    abilityName: string,
  ) => WalkingFireOptions | null,
): WalkingFireOptions | null {
  "use no memo";
  const weapon = getAttackWeapon(msg);
  return useActorSnapshot(weapon?.actor ?? null, (actor) => {
    if (actor === null || weapon === null) return null;
    const own = actor.items
      .filter((item) => item.type === c.weapon)
      .find((item) => item._id === weapon.id);
    return own === undefined
      ? null
      : getOptions(actor, getAttackAbilityName(msg, own.system.ability));
  });
}

const useKillingFeverSettings = () =>
  useSettings((s) => ({
    useKillingFever: s.useKillingFever,
    stabilityAbility: s.stabilityAbility,
  }));

/**
 * How the attacker can pay to walk their fire, or to hit another target with
 * Trail of Cthulhu's automatic fire, from their pools (see
 * `getWalkingFirePaymentsIn`), or null if they can't
 */
export function useWalkingFireOptions(
  msg: AttackMessage,
): WalkingFireOptions | null {
  "use no memo";
  const spendNames = useSettings((s) => s.walkingFireSpendAbilities);
  const fever = useKillingFeverSettings();
  return useAttackerPayments(msg, (actor, abilityName) =>
    msg.system.marginAutofire
      ? getCombatPointPaymentsIn(actor.items, abilityName, fever)
      : getWalkingFirePaymentsIn(actor.items, abilityName, spendNames),
  );
}

/**
 * How an investigator can pay for "…And Stay Down!" (see `stayDownRules.ts`),
 * or null if they can't
 */
export function useStayDownOptions(
  msg: AttackMessage,
): WalkingFireOptions | null {
  "use no memo";
  const isOn = useSettings((s) => s.useStayDown);
  const fever = useKillingFeverSettings();
  return useAttackerPayments(msg, (actor, abilityName) =>
    isOn && actor.type === c.pc
      ? getCombatPointPaymentsIn(actor.items, abilityName, fever)
      : null,
  );
}
