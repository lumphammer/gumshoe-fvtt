import { useState } from "react";

import type { AttackMessage } from "../../module/attacks/attackTargets";
import { pickSingleTargetToken } from "../../module/attacks/attackTargets";
import type {
  ResolveOptions,
  TargetActorInfo,
} from "../../module/attacks/resolveAttackTarget";
import { getBurstBulletsFired } from "../../module/attacks/resolveAttackTarget";
import type { WalkingFirePayment } from "../../module/attacks/rules";
import type { AttackData, AttackTargetData } from "../../module/attacks/types";
import { editAttack } from "../../module/attacks/editAttack";
import { planWalkFire } from "../../module/attacks/walkingFire";
import { Translate } from "../Translate";
import { useWalkingFireOptions } from "./useAttackSnapshots";
import { css } from "../../styled-system/css";

type WalkingFireActionsProps = {
  msg: AttackMessage;
  attack: AttackData;
  /** the targets' actors' info, from their snapshots */
  infoFor: (target: AttackTargetData) => TargetActorInfo;
  options: ResolveOptions;
};

/**
 * Buttons to walk the attack's fire onto another target (p. 100), or to give
 * them some of the damage of Trail of Cthulhu's automatic fire (PG p. 96): one
 * for each way of paying for it.
 */
export const WalkingFireActions = ({
  msg,
  attack,
  infoFor,
  options: resolveOptions,
}: WalkingFireActionsProps) => {
  const [busy, setBusy] = useState(false);
  // the attacker's pools, from their snapshot
  const options = useWalkingFireOptions(msg);
  if (!options) return null;

  const noBulletsLeft =
    attack.fireMode === "burst" &&
    getBurstBulletsFired(attack, infoFor, resolveOptions) >= attack.burstSize;

  // the target is whoever this user has targeted, and if it can't be done,
  // they're the one who needs to know why, so check here before asking
  const onWalk = (payment: WalkingFirePayment) => async () => {
    const token = pickSingleTargetToken();
    if (!token?.uuid) return;
    const plan = planWalkFire(msg, payment, token);
    if ("warning" in plan) {
      ui.notifications?.warn(plan.warning);
      return;
    }
    setBusy(true);
    // (no try/finally: React Compiler can't compile one yet)
    await editAttack(msg, {
      kind: "walkFire",
      tokenUuid: token.uuid,
      payment,
    }).finally(() => setBusy(false));
  };

  return (
    <div className={css({ paddingTop: "0.4em", borderTop: "1px solid #0003" })}>
      <div className={css({ marginBottom: "0.3em" })}>
        <i className="fas fa-person-walking-arrow-right" />{" "}
        <Translate>
          {attack.marginAutofire
            ? "ExtraTargetHint"
            : noBulletsLeft
              ? "WalkFireNoBulletsLeft"
              : "WalkFireHint"}
        </Translate>
      </div>
      {/* once all the burst's bullets have hit, there's nothing to walk */}
      {!noBulletsLeft && (
        <div
          className={css({
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "0.3em",
          })}
        >
          {options.payments.map((payment) => (
            <button
              key={payment.other?.name ?? ""}
              type="button"
              disabled={busy || !payment.affordable}
              onClick={onWalk(payment)}
            >
              {[
                payment.weaponSpend > 0 &&
                  `${payment.weaponSpend} ${options.weaponAbilityName}`,
                payment.other && `${payment.other.spend} ${payment.other.name}`,
              ]
                .filter(Boolean)
                .join(" + ")}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

WalkingFireActions.displayName = "WalkingFireActions";
