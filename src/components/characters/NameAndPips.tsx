import type { ReactNode } from "react";

import { css } from "../../styled-system/css";
import { PoolPips } from "./PoolPips";

const cells = css({
  // the area's first column (the last is for a Push button)
  gridColumn: "1 / -2",
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  columnGap: "0.5em",
  rowGap: "0.2em",
});

const nameCell = css({ flex: "[1 1 auto]", minWidth: "0" });

// at the end of the line, wrapping only when there are too many for one
const pips = css({
  marginInlineStart: "auto",
  flexWrap: "wrap",
  justifyContent: "end",
});

/**
 * A row's name and its pool's pips, sharing the row: side by side when they
 * fit, or the pips on a line of their own, at the end, when they don't. So the
 * name only wraps when it doesn't fit on a line by itself, and each row is
 * laid out on its own (one row's many pips don't squeeze every other name).
 */
export const NameAndPips = ({
  name,
  pool,
  rating,
}: {
  name: ReactNode;
  pool: number;
  rating: number;
}) => (
  <span className={cells}>
    <span className={nameCell}>{name}</span>
    <PoolPips pool={pool} rating={rating} className={pips} />
  </span>
);
