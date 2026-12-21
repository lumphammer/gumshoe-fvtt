import type { ReactNode } from "react";

import { css, cx } from "../../styled-system/css";

type CardFrameProps = {
  imageUrl: string;
  headline: ReactNode;
  testId: string;
  children: ReactNode;
};

/** A chat card's layout: a picture, a headline, and what happened */
export const CardFrame = ({
  imageUrl,
  headline,
  testId,
  children,
}: CardFrameProps) => (
  <div
    className={cx(
      "dice-roll",
      css({
        display: "grid",
        gridTemplateColumns: "max-content 1fr",
        gridTemplateAreas: '"image headline" "image body"',
        alignItems: "center",
      }),
    )}
    data-testid={testId}
  >
    <div
      className={css({
        height: "4em",
        width: "4em",
        gridArea: "image",
        backgroundSize: "cover",
        backgroundRepeat: "no-repeat",
        backgroundPosition: "center",
        transform: "scale(0.9) rotate(-5deg)",
        boxShadow: "[0 0 0.5em black]",
        marginRight: "1em",
        alignSelf: "start",
      })}
      style={{ backgroundImage: `url(${imageUrl})` }}
    />
    <b className={css({ gridArea: "headline" })}>{headline}</b>
    <div className={css({ gridArea: "body" })}>{children}</div>
  </div>
);

CardFrame.displayName = "CardFrame";
