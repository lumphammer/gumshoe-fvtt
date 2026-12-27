import { getTranslated } from "../../functions/getTranslated";
import { css } from "../../styled-system/css";
import { GridField } from "../inputs/GridField";
import { Select } from "../inputs/Select";
import { Toggle } from "../inputs/Toggle";

/** what's offered: more than anyone's likely to beat */
const usualMaxFoes = 9;

type FleeingFieldProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  foes: number;
  onChangeFoes: (foes: number) => void;
};

/**
 * Running away from a fight, and from how many foes, which sets the test's
 * Difficulty (Trail of Cthulhu 2e, PG p. 98)
 */
export const FleeingField = ({
  checked,
  onChange,
  foes,
  onChangeFoes,
}: FleeingFieldProps) => (
  <GridField label="RunningAway" noLabel>
    <div
      className={css({ display: "flex", gap: "0.5em", alignItems: "center" })}
    >
      <Toggle
        checked={checked}
        onChange={onChange}
        label={getTranslated("RunningAway")}
      />
      {checked && (
        <Select
          value={foes}
          aria-label={getTranslated("Foes")}
          onChange={(e) => onChangeFoes(Number(e.currentTarget.value))}
          className={css({ flex: "1", minWidth: "0" })}
        >
          {Array.from(
            { length: Math.max(usualMaxFoes, foes) },
            (_, i) => i + 1,
          ).map((n) => (
            <option key={n} value={n}>
              {getTranslated(n === 1 ? "FromOneFoe" : "FromNFoes", {
                N: String(n),
              })}
            </option>
          ))}
        </Select>
      )}
    </div>
  </GridField>
);

FleeingField.displayName = "FleeingField";
