import type { ReactNode } from "react";

import { css, cx } from "../../styled-system/css";
import { tableHeader } from "../../styled-system/recipes";
import { Button } from "../inputs/Button";
import { Translate } from "../Translate";

/**
 * A part of the Psyche tab: a heading, a button to add another, and a table
 * of them (or a line saying there are none)
 */
export const PsycheSection = ({
  testId,
  heading,
  add,
  addLabel,
  onAdd,
  none,
  isEmpty,
  actionCount,
  children,
}: {
  testId: string;
  heading: ReactNode;
  /** the Add button's text, to translate */
  add: string;
  /** its full name, if the text needs the heading to make sense */
  addLabel?: string;
  onAdd: () => void;
  /** what to say when there are none, to translate */
  none: string;
  isEmpty: boolean;
  /** how many columns of buttons there are, after the name */
  actionCount: number;
  /** the rows */
  children: ReactNode;
}) => (
  <section data-testid={testId}>
    <div
      className={css({
        display: "flex",
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "0.5em",
      })}
    >
      <h2 className={css({ flex: "[1]", "&&": { margin: 0 } })}>{heading}</h2>
      <Button
        className={css({ flexBasis: "max-content" })}
        onClick={onAdd}
        aria-label={addLabel}
      >
        <i className="fa fa-plus" />
        <Translate>{add}</Translate>
      </Button>
    </div>

    {isEmpty ? (
      <i className={css({ display: "block", fontSize: "1.2em" })}>
        <Translate>{none}</Translate>
      </i>
    ) : (
      <div
        className={css({
          marginTop: "0.5em",
          display: "grid",
          gridAutoRows: "min-content",
          columnGap: "0.5em",
        })}
        style={{
          gridTemplateColumns: `minmax(0, 1fr) repeat(${actionCount}, max-content)`,
        }}
      >
        <div
          className={cx(
            tableHeader(),
            css({ gridColumn: "1/-1", "& > *": { paddingInline: "0.25em" } }),
          )}
        >
          <div>
            <Translate>Name</Translate>
          </div>
        </div>
        {children}
      </div>
    )}
  </section>
);

PsycheSection.displayName = "PsycheSection";
