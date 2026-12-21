import { extraDieCost } from "../../module/mastery/rules";
import { css } from "../../styled-system/css";
import { Checkbox } from "../inputs/Checkbox";
import { GridField } from "../inputs/GridField";
import { Translate } from "../Translate";

type ExtraDieFieldProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** there are no points left to buy one with */
  disabled: boolean;
};

/**
 * Buying an extra die for a test or an attack (Mastery: Trail of Cthulhu 2e,
 * PG p. 85)
 */
export const ExtraDieField = ({
  checked,
  onChange,
  disabled,
}: ExtraDieFieldProps) => (
  <GridField label="Extra die">
    <div
      className={css({ display: "flex", gap: "0.5em", alignItems: "center" })}
    >
      <Checkbox checked={checked} onChange={onChange} disabled={disabled} />
      <span className={css({ fontSize: "0.85em" })}>
        <Translate values={{ N: String(extraDieCost) }}>ExtraDieHint</Translate>
      </span>
    </div>
  </GridField>
);

ExtraDieField.displayName = "ExtraDieField";
