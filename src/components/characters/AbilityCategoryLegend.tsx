import type { AbilityCategory } from "@lumphammer/investigator-fvtt-types";

import { getTranslated } from "../../functions/getTranslated";
import { css, cx } from "../../styled-system/css";
import { AbilityCategoryIcon } from "../abilities/AbilityCategoryIcon";

/** What each category's icon means, at the end of a list of abilities */
export const AbilityCategoryLegend = ({
  categories,
  className,
}: {
  categories: readonly AbilityCategory[];
  className?: string;
}) => (
  <ul
    aria-label={getTranslated("Ability categories")}
    className={cx(
      css({
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        columnGap: "1em",
        rowGap: "0.25em",
        margin: 0,
        padding: 0,
        listStyle: "none",
        fontSize: "0.85em",
      }),
      className,
    )}
  >
    {categories.map(({ name, iconPath }) => (
      <li
        key={name}
        className={css({
          display: "flex",
          alignItems: "center",
          gap: "0.3em",
        })}
      >
        <AbilityCategoryIcon name={name} iconPath={iconPath} decorative />
        {name}
      </li>
    ))}
  </ul>
);

AbilityCategoryLegend.displayName = "AbilityCategoryLegend";
