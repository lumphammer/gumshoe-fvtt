import { getTranslated } from "../../functions/getTranslated";
import type { LoadState } from "../../module/attacks/emptyGunRules";
import { loadStateValues } from "../../module/attacks/emptyGunRules";
import { Select } from "../inputs/Select";

export const loadStateText: Record<LoadState, string> = {
  full: "Loaded",
  used: "Fired",
  empty: "Empty",
};

type LoadStateSelectProps = {
  value: LoadState;
  onChange: (value: LoadState) => void;
  className?: string;
};

/** How loaded a gun is, if it runs out on a 1 instead of counting ammo */
export const LoadStateSelect = ({
  value,
  onChange,
  className,
}: LoadStateSelectProps) => (
  <Select
    aria-label={getTranslated("Ammo")}
    className={className}
    value={value}
    onChange={(e) => onChange(e.currentTarget.value as LoadState)}
  >
    {loadStateValues.map((state) => (
      <option key={state} value={state}>
        {getTranslated(loadStateText[state])}
      </option>
    ))}
  </Select>
);
