import type { ReactNode } from "react";
import { useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import type {
  DiceTerm,
  NumericTerm,
  OperatorTerm,
  RollTerm,
} from "../../fvtt-exports";
import { css, cx } from "../../styled-system/css";

type DiceTermsProps = {
  terms: RollTerm[] | undefined;
  className?: string;
  parp?: DiceTerm;
};

/**
 * One die, drawn as a slightly askew white cube face. Faded if it was dropped:
 * the lower of two, say.
 */
export const DieFace = ({
  value,
  dropped = false,
}: {
  value: number;
  dropped?: boolean;
}) => {
  // tilt each die a little, once
  const [tilt] = useState(() => Math.random() * 12 - 6);
  return (
    <span
      data-testid={dropped ? "dropped-die" : undefined}
      title={dropped ? getTranslated("Dropped") : undefined}
      className={css({
        width: "1.5em",
        display: "inline-block",
        height: "1.5em",
        textAlign: "center",
        background: "[white]",
        borderWidth: "3px",
        borderRadius: "[0.2em]",
        boxShadow: "[0.2em 0.2em 0.2em #0007]",
        borderStyle: "outset",
        borderColor: "[#bbb]",
        marginRight: "0.2em",
      })}
      style={{
        transform: `rotate(${tilt}deg)`,
        opacity: dropped ? 0.45 : undefined,
      }}
    >
      {value}
    </span>
  );
};

export const DiceTerms = ({ terms = [], className }: DiceTermsProps) => {
  return (
    <span
      className={cx(
        className,
        css({
          display: "inline-block",
          paddingBottom: "0.3em",
        }),
      )}
    >
      {terms.map<ReactNode>((term, i) => {
        if ((term as DiceTerm).results) {
          const results = (term as DiceTerm).results.map((result, j) => {
            return (
              <DieFace
                key={j}
                value={result.result}
                dropped={result.discarded === true}
              />
            );
          });
          return results;
        } else if ((term as OperatorTerm).operator) {
          return <span key={i}>{(term as OperatorTerm).operator}</span>;
        } else if ((term as NumericTerm).number !== undefined) {
          return <span key={i}>{(term as NumericTerm).number}</span>;
        } else {
          return null;
        }
      })}
    </span>
  );
};
