import { css } from "../styled-system/css";
import { Translate } from "./Translate";

/**
 * "or", in a line that fades out at both ends, like an `hr`: between two ways
 * of doing something in a panel
 */
export const OrDivider = () => (
  <div
    className={css({
      display: "flex",
      alignItems: "center",
      gap: "0.5em",
      "&::before, &::after": {
        content: '""',
        flex: "1",
        height: "1px",
        background: "[linear-gradient(to right, transparent, {colors.line})]",
      },
      "&::after": { transform: "scaleX(-1)" },
    })}
  >
    <Translate>or</Translate>
  </div>
);
