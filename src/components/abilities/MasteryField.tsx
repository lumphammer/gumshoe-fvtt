import { extraDieCost } from "../../module/mastery/rules";
import { css } from "../../styled-system/css";
import { GridField } from "../inputs/GridField";
import { Toggle } from "../inputs/Toggle";
import { Translate } from "../Translate";

type MasteryFieldProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** there are no points left to buy one with */
  disabled: boolean;
};

/**
 * Buying an extra die for a test or an attack (Mastery: Trail of Cthulhu 2e,
 * PG p. 85)
 */
export const MasteryField = ({
  checked,
  onChange,
  disabled,
}: MasteryFieldProps) => (
  <GridField label="Mastery">
    <div
      className={css({
        display: "flex",
        gap: "0.5em",
        alignItems: "center",
      })}
    >
      <Toggle checked={checked} onChange={onChange} disabled={disabled} />
      {/* level with the field's label */}
      <span className={css({ paddingTop: "0.2em" })}>
        <Translate values={{ N: String(extraDieCost) }}>CostsN</Translate>
      </span>
    </div>
  </GridField>
);

MasteryField.displayName = "MasteryField";
