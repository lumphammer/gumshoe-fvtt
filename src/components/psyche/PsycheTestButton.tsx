import type { ReactNode } from "react";

import { css, cx } from "../../styled-system/css";
import { button } from "../../styled-system/recipes";
import { RollPopover } from "../characters/RollPopover";

/**
 * Opens the panel for a test with something on the Psyche tab: an icon on its
 * row, or a whole button on its sheet
 */
export const PsycheTestButton = ({
  icon,
  text,
  label,
  compact,
  children,
}: {
  /** a Font Awesome class */
  icon: string;
  text: ReactNode;
  /** the full name, as there may be several */
  label: string;
  compact: boolean;
  children: (close: () => void) => ReactNode;
}) => (
  <RollPopover
    trigger={
      compact ? (
        <i className={`fa ${icon}`} aria-hidden />
      ) : (
        <>
          <i className={`fa ${icon}`} aria-hidden /> {text}
        </>
      )
    }
    triggerProps={{
      className: cx(
        button({ kind: compact ? "ghost" : "default" }),
        compact
          ? css({
              "&&": { width: "auto" },
              padding: "0 0.3em",
              margin: "0.1em 0",
              lineHeight: 1.4,
            })
          : css({ width: "100%" }),
      ),
      title: compact ? label : undefined,
      "aria-label": label,
    }}
    label={label}
  >
    {children}
  </RollPopover>
);

PsycheTestButton.displayName = "PsycheTestButton";
