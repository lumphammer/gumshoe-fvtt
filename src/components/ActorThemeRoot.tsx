import type { PropsWithChildren } from "react";

import { useActorTheme } from "../hooks/useActorTheme";
import { css } from "../styled-system/css";
import { CSSReset } from "./CSSReset";

/**
 * A themed root with no box of its own, for something of an actor's that
 * opens over the native world (a popover from a chat card), where there's no
 * sheet around it to get the theme from.
 */
export const ActorThemeRoot = ({
  actor,
  children,
}: PropsWithChildren<{ actor: Actor.Implementation | null }>) => (
  <CSSReset
    theme={useActorTheme(actor)}
    sheet="freeform"
    noStyleAppWindow
    className={css({
      display: "contents",
      // chat messages break words anywhere
      overflowWrap: "normal",
      wordBreak: "normal",
    })}
  >
    {children}
  </CSSReset>
);

ActorThemeRoot.displayName = "ActorThemeRoot";
