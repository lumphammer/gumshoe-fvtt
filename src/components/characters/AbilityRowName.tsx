import { css } from "../../styled-system/css";
import { AbilityCategoryIcon } from "../abilities/AbilityCategoryIcon";

/**
 * An ability's name in its row, after its category's icon when the abilities
 * are in one list. A long name wraps beside the icon, lined up with its first
 * line, not under the icon.
 */
export const AbilityRowName = ({
  name,
  categoryName,
  categoryIconPath,
}: {
  name: string;
  /** its category, or undefined when the abilities are grouped */
  categoryName: string | undefined;
  categoryIconPath: string | undefined;
}) => (
  <span
    className={css({
      display: "flex",
      alignItems: "flex-start",
      gap: "0.3em",
      lineHeight: 0.9,
    })}
  >
    {categoryName !== undefined && (
      <AbilityCategoryIcon name={categoryName} iconPath={categoryIconPath} />
    )}
    {/* a long name (German, say) wraps anywhere, not past the column */}
    <span className={css({ minWidth: "0", overflowWrap: "anywhere" })}>
      {name}
    </span>
  </span>
);
