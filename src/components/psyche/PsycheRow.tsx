import type { ReactNode } from "react";

import { openSheet } from "../../functions/openSheet";
import { useDragStart } from "../../hooks/useDragStart";
import type { InvestigatorItem } from "../../module/items/InvestigatorItem";
import { css, cx } from "../../styled-system/css";
import { row as rowClass } from "../../styled-system/recipes";
import { ItemNameWithIcon } from "../characters/ItemNameWithIcon";
import { clickable } from "../clickable";
import { DeleteItemButton } from "../inputs/DeleteItemButton";

/**
 * A row of a `PsycheSection`'s table: its name, crossed out if it's gone, to
 * open its sheet or drag it, then its buttons, and one to delete it
 */
export const PsycheRow = ({
  item,
  view,
  isGone,
  goneLabel,
  testId,
  details,
  children,
}: {
  /** the live item, to open, drag and delete */
  item: InvestigatorItem;
  /** what's shown, from its snapshot */
  view: { name: string; img: string | null };
  isGone: boolean;
  /** its name once it's gone, for those who can't see it's crossed out */
  goneLabel: string;
  testId: string;
  /** a line below the name */
  details?: ReactNode;
  /** the buttons before Delete: a cell each */
  children: ReactNode;
}) => {
  const onDragStart = useDragStart();
  return (
    <div
      className={cx(
        rowClass({ interactive: true }),
        css({
          gridColumn: "1/-1",
          display: "grid",
          gridTemplateColumns: "subgrid",
          alignItems: "center",
        }),
      )}
    >
      {/* everything but the buttons, to click and drag */}
      <a
        className={css({
          padding: "0.2em 0.25em",
          cursor: "pointer",
          minWidth: 0,
          "&&:hover": { textDecoration: "none" },
        })}
        {...clickable(() => openSheet(item))}
        aria-label={isGone ? goneLabel : undefined}
        data-item-id={item.id}
        data-testid={testId}
        onDragStart={onDragStart}
        draggable="true"
      >
        <ItemNameWithIcon
          item={view}
          title={view.name}
          className={
            isGone
              ? css({ textDecoration: "line-through", opacity: 0.6 })
              : undefined
          }
        />
        {details}
      </a>
      {children}
      <DeleteItemButton item={item} />
    </div>
  );
};

PsycheRow.displayName = "PsycheRow";
