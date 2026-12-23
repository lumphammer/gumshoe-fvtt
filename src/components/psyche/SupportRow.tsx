import { memo } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { openSheet } from "../../functions/openSheet";
import { useDragStart } from "../../hooks/useDragStart";
import { useItemSelector } from "../../hooks/useItemSnapshot";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import type { PillarOfSanityItem } from "../../module/items/pillarOfSanity";
import { isPillarOfSanityItem } from "../../module/items/pillarOfSanity";
import type { SourceOfStabilityItem } from "../../module/items/sourceOfStability";
import { isSourceOfStabilityItem } from "../../module/items/sourceOfStability";
import { css, cx } from "../../styled-system/css";
import { row as rowClass } from "../../styled-system/recipes";
import { ItemNameWithIcon } from "../characters/ItemNameWithIcon";
import { clickable } from "../clickable";
import { DeleteItemButton } from "../inputs/DeleteItemButton";
import { ItemRowButton } from "../inputs/ItemRowButton";

export type SupportItem = PillarOfSanityItem | SourceOfStabilityItem;

export const isSupportItem = (x: unknown): x is SupportItem =>
  isPillarOfSanityItem(x) || isSourceOfStabilityItem(x);

/**
 * One Pillar of Sanity or Source of Stability on the Psyche tab, crossed out
 * if it's been lost, with buttons to lose (or get back) and delete it. The
 * rest of the row opens its sheet, and drags it.
 */
export const SupportRow = memo(function SupportRow({
  support,
}: {
  /** The live item: the row reads it through a snapshot */
  support: SupportItem;
}) {
  const row = useItemSelector(support, ({ name, img, system }) => ({
    name,
    img,
    isLost: system.isLost,
  }));
  const { setIsLost } = useSystemMethods(support);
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
        {...clickable(() => openSheet(support))}
        aria-label={
          row.isLost ? getTranslated("NameLost", { Name: row.name }) : undefined
        }
        data-item-id={support.id}
        data-testid="support-row"
        onDragStart={onDragStart}
        draggable="true"
      >
        <ItemNameWithIcon
          item={row}
          title={row.name}
          className={
            row.isLost
              ? css({ textDecoration: "line-through", opacity: 0.6 })
              : undefined
          }
        />
      </a>
      <ItemRowButton
        label={getTranslated(row.isLost ? "Not lost after all" : "Mark lost")}
        icon={row.isLost ? "fa-rotate-left" : "fa-heart-crack"}
        onClick={() => void setIsLost(!row.isLost)}
      />
      <DeleteItemButton item={support} />
    </div>
  );
});

SupportRow.displayName = "SupportRow";
