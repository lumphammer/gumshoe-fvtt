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
  /** under the first heading (column labels, say) */
  afterFirstHeading?: ReactNode;
  /**
   * A row. In one list where any row has an icon, it's given its category, to
   * mark the row with the category's icon (or the space for one).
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
  afterFirstHeading,
  renderRow,
}: AbilityRowsSectionProps) => {
  if (layout.kind === "list") {
    return (
      <>
        <h2 className={cx(headingClassName, fullWidth)}>
          <Translate>{heading}</Translate>
        </h2>
        {afterFirstHeading}
        {layout.rows.map((row) =>
          renderRow(row, layout.showIcons ? row.category : undefined),
        )}
        {layout.rows.length === 0 && <NoAbilitiesNote />}
        {layout.legend.length > 0 && (
          <AbilityCategoryLegend
            categories={layout.legend}
            className={cx(fullWidth, css({ marginTop: "0.5em" }))}
          />
        )}
      </>
    );
  }
  const { groups } = layout;
  const shown = Object.keys(groups).filter(
    (cat) => showEmpty || groups[cat].length > 0,
  );
  return Object.keys(groups).map((cat) =>
    shown.includes(cat) ? (
      <Fragment key={cat}>
        <h2 className={cx(headingClassName, fullWidth)}>{cat}</h2>
        {cat === shown[0] && afterFirstHeading}
        {groups[cat].map((row) => renderRow(row))}
        {groups[cat].length === 0 && <NoAbilitiesNote />}
      </Fragment>
    ) : (
      <span key={cat} />
    ),
  );
};

AbilityRowsSection.displayName = "AbilityRowsSection";
