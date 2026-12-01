import type { ReactNode } from "react";

import { css, cx } from "../../styled-system/css";
import { row } from "../../styled-system/recipes";

/**
 * One ability's row in edit mode: its name, rating, occupational toggle,
 * badges and specialities, as one element to highlight (under the pointer, or
 * while you're editing anything in it). A subgrid, so its cells keep to the
 * area's columns (and their names).
 */
export const AbilityEditRow = ({ children }: { children: ReactNode }) => (
  <div
    className={cx(
      row({ editable: true }),
      css({
        gridColumn: "1 / -1",
        display: "grid",
        gridTemplateColumns: "subgrid",
        alignItems: "center",
        rowGap: "0.25em",
        // on the subgrid, so only its outer columns make room for it
        padding: "0.2em 0.25em",
        borderRadius: "[0.2em]",
      }),
    )}
  >
    {children}
  </div>
);
