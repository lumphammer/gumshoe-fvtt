import { css, cx } from "../../styled-system/css";
import { badge } from "../../styled-system/recipes";

/** Marks a link to a page with something for the GM to see to. */
export const AttentionBadge = () => (
  <span
    className={cx(
      badge({ tone: "danger", weight: "strong" }),
      css({ fontWeight: "bold" }),
    )}
  >
    1
  </span>
);

AttentionBadge.displayName = "AttentionBadge";
