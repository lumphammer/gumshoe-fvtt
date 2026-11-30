import type { AbilityCategory } from "@lumphammer/investigator-fvtt-types";
import type { ReactNode } from "react";
import { Fragment } from "react";

import type {
  AbilityRow,
  AbilityRowsLayout,
} from "../../module/actors/abilitiesDerived";
import { css, cx } from "../../styled-system/css";
import { Translate } from "../Translate";
import { AbilityCategoryLegend } from "./AbilityCategoryLegend";
import { NoAbilitiesNote } from "./NoAbilitiesNote";

const fullWidth = css({ gridColumn: "1 / -1" });

type AbilityRowsSectionProps = {
  layout: AbilityRowsLayout;
  /** the heading over the whole list, when it's one list */
  heading: string;
  /** the catalogue's heading class, for every heading */
  headingClassName: string;
  /** grouped: show categories with no abilities? */
  showEmpty?: boolean;
  /**
   * A row. In one list, it's given its category, to mark the row with the
   * category's icon (or the space for one).
   */
  renderRow: (row: AbilityRow, category?: AbilityCategory) => ReactNode;
};

/**
 * A kind of ability's rows, in a sheet's ability column: under a heading for
 * each category, or all in one list, by name, with each category's icon (as
 * the settings say).
 */
export const AbilityRowsSection = ({
  layout,
  heading,
  headingClassName,
  showEmpty = true,
  renderRow,
}: AbilityRowsSectionProps) => {
  if (layout.kind === "list") {
    return (
      <>
        <h2 className={cx(headingClassName, fullWidth)}>
          <Translate>{heading}</Translate>
        </h2>
        {layout.legend.length > 0 && (
          <AbilityCategoryLegend
            categories={layout.legend}
            className={cx(fullWidth, css({ marginBottom: "0.25em" }))}
          />
        )}
        {layout.rows.map((row) => renderRow(row, row.category))}
        {layout.rows.length === 0 && <NoAbilitiesNote />}
      </>
    );
  }
  const { groups } = layout;
  return Object.keys(groups).map((cat) =>
    showEmpty || groups[cat].length > 0 ? (
      <Fragment key={cat}>
        <h2 className={cx(headingClassName, fullWidth)}>{cat}</h2>
        {groups[cat].map((row) => renderRow(row))}
        {groups[cat].length === 0 && <NoAbilitiesNote />}
      </Fragment>
    ) : (
      <span key={cat} />
    ),
  );
};

AbilityRowsSection.displayName = "AbilityRowsSection";
