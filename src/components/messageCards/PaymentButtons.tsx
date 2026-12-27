import type { WalkingFirePayment } from "../../module/attacks/rules";
import type { WalkingFireOptions } from "../../module/attacks/walkingFire";
import { css } from "../../styled-system/css";

/** A button for each way the attacker can pay for something */
export const PaymentButtons = ({
  options,
  busy,
  onPay,
}: {
  options: WalkingFireOptions;
  busy: boolean;
  onPay: (payment: WalkingFirePayment) => void;
}) => (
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
        onClick={() => onPay(payment)}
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
);

PaymentButtons.displayName = "PaymentButtons";
