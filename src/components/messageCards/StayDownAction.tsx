import { assertGame } from "../../functions/isGame";
import type { AttackEdit } from "../../module/attacks/attackEdits";
import type { AttackMessage } from "../../module/attacks/attackTargets";
import type { WalkingFirePayment } from "../../module/attacks/rules";
import { planStayDown } from "../../module/attacks/stayDown";
import type { ReplaceableRoll } from "../../module/attacks/stayDownRules";
import { css } from "../../styled-system/css";
import { Translate } from "../Translate";
import { PaymentButtons } from "./PaymentButtons";
import { useStayDownOptions } from "./useAttackSnapshots";

type StayDownActionProps = {
  msg: AttackMessage;
  targetId: string;
  attackSpend: number;
  /** the damage die they can replace */
  roll: ReplaceableRoll;
  busy: boolean;
  runEdit: (edit: AttackEdit) => Promise<void>;
};

/**
 * Pay to count a poor damage die as the points spent on the attack: "…And Stay
 * Down!" (Trail of Cthulhu 2e, PG p. 95)
 */
export const StayDownAction = ({
  msg,
  targetId,
  attackSpend,
  roll,
  busy,
  runEdit,
}: StayDownActionProps) => {
  const options = useStayDownOptions(msg);
  if (!options) return null;

  const onPay = (payment: WalkingFirePayment) => {
    assertGame(game);
    const edit = { kind: "stayDown", targetId, ...roll, payment } as const;
    // whoever's asking needs to know why, if it can't be done
    const plan = planStayDown(msg, edit, game.user);
    if ("warning" in plan) {
      ui.notifications?.warn(plan.warning);
      return;
    }
    void runEdit(edit);
  };

  return (
    <div data-testid="stay-down" className={css({ marginTop: "0.4em" })}>
      <div className={css({ marginBottom: "0.3em" })}>
        <b>
          <Translate>AndStayDown</Translate>
        </b>{" "}
        <Translate
          values={{ Die: String(roll.die), Spend: String(attackSpend) }}
        >
          StayDownHint
        </Translate>
      </div>
      <PaymentButtons options={options} busy={busy} onPay={onPay} />
    </div>
  );
};

StayDownAction.displayName = "StayDownAction";
