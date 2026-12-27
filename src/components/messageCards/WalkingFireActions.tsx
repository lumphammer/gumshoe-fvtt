import { useState } from "react";

import { assertGame } from "../../functions/isGame";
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
import { PaymentButtons } from "./PaymentButtons";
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
  const onWalk = async (payment: WalkingFirePayment) => {
    assertGame(game);
    const token = pickSingleTargetToken();
    if (!token?.uuid) return;
    const plan = planWalkFire(msg, payment, token, game.user);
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
        <PaymentButtons
          options={options}
          busy={busy}
          onPay={(payment) => void onWalk(payment)}
        />
      )}
    </div>
  );
};

WalkingFireActions.displayName = "WalkingFireActions";
