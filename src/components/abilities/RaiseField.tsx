import { raiseAmount } from "../../module/contests/rules";
import { css } from "../../styled-system/css";
import { GridField } from "../inputs/GridField";
import { Toggle } from "../inputs/Toggle";
import { Translate } from "../Translate";

type RaiseFieldProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
};

/**
 * Raising the Difficulty in a contest: if they succeed, it's harder for the
 * other side too (Trail of Cthulhu 2e, PG p. 88)
 */
export const RaiseField = ({ checked, onChange }: RaiseFieldProps) => (
  <GridField label="Raise">
    <div
      className={css({ display: "flex", gap: "0.5em", alignItems: "center" })}
    >
      <Toggle checked={checked} onChange={onChange} />
      {/* level with the field's label */}
      <span className={css({ paddingTop: "0.2em" })}>
        <Translate values={{ N: String(raiseAmount) }}>RaiseHint</Translate>
      </span>
    </div>
  </GridField>
);

RaiseField.displayName = "RaiseField";
