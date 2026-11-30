import type { AbilityCategory } from "@lumphammer/investigator-fvtt-types";

import { css } from "../../styled-system/css";
import { AbilityCategoryIcon } from "../abilities/AbilityCategoryIcon";

const spacing = css({ marginInlineEnd: "0.3em" });

/**
 * A category's icon at the start of an ability row's name (in one list), or
 * nothing when the abilities are grouped.
 */
export const RowCategoryIcon = ({
  category,
}: {
  category: AbilityCategory | undefined;
}) =>
  category === undefined ? null : (
    <AbilityCategoryIcon
      name={category.name}
      iconPath={category.iconPath}
      className={spacing}
    />
  );
