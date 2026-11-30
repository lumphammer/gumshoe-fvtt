import type { AbilityLayout } from "@lumphammer/investigator-fvtt-types";

import { getTranslated } from "../../../functions/getTranslated";
import { Select } from "../../inputs/Select";

/** Choose how sheets list a kind of ability */
export const AbilityLayoutSelect = ({
  value,
  onChange,
}: {
  value: AbilityLayout;
  onChange: (value: AbilityLayout) => void;
}) => (
  <Select
    value={value}
    onChange={(e) => onChange(e.currentTarget.value as AbilityLayout)}
  >
    <option value="grouped">{getTranslated("Grouped by category")}</option>
    <option value="list">{getTranslated("All in one list")}</option>
  </Select>
);

AbilityLayoutSelect.displayName = "AbilityLayoutSelect";
