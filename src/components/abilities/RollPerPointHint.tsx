import { css } from "../../styled-system/css";
import { Translate } from "../Translate";

type RollPerPointHintProps = {
  rollPerPoint: number;
};

/**
 * Under an ability's name, beside its spend: what each point adds to the roll,
 * if it isn't the usual 1
 */
export const RollPerPointHint = ({ rollPerPoint }: RollPerPointHintProps) =>
  rollPerPoint === 1 ? null : (
    <span
      data-testid="roll-per-point"
      className={css({
        display: "block",
        fontSize: "0.85em",
        fontWeight: "normal",
      })}
    >
      <Translate values={{ N: String(rollPerPoint) }}>PlusNPerPoint</Translate>
    </span>
  );

RollPerPointHint.displayName = "RollPerPointHint";
