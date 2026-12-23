import type { ComponentProps } from "react";

import { css, cx } from "../../styled-system/css";
import { Button } from "./Button";

type ItemRowButtonProps = Omit<
  ComponentProps<"button">,
  "children" | "onClick"
> & {
  onClick: () => void;
  /** what it does, for its tooltip and accessible name */
  label: string;
  /** a Font Awesome icon, e.g. "fa-trash" */
  icon: string;
};

/** A small icon button for a row in a list of items */
export const ItemRowButton = ({
  label,
  icon,
  className,
  ...rest
}: ItemRowButtonProps) => (
  <Button
    kind="ghost"
    aria-label={label}
    title={label}
    {...rest}
    className={cx(
      css({
        alignSelf: "center",
        "&&": { width: "auto" },
        padding: "0 0.3em",
        margin: "0.1em 0",
        lineHeight: 1.4,
      }),
      className,
    )}
  >
    <i className={`fa ${icon}`} />
  </Button>
);

ItemRowButton.displayName = "ItemRowButton";
