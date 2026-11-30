import { css } from "../../styled-system/css";
import { AbilityCategoryIcon } from "../abilities/AbilityCategoryIcon";

const spacing = css({ marginInlineEnd: "0.3em" });

/**
 * A category's icon at the start of an ability row's name (in one list), or
 * nothing when the abilities are grouped.
 */
export const RowCategoryIcon = ({
  categoryName,
  categoryIconPath,
}: {
  categoryName: string | undefined;
  categoryIconPath: string | undefined;
}) =>
  categoryName === undefined ? null : (
    <AbilityCategoryIcon
      name={categoryName}
      iconPath={categoryIconPath}
      className={spacing}
    />
  );
