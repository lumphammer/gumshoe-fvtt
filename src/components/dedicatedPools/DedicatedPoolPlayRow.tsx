import type { MouseEvent } from "react";
import { memo } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { openSheet } from "../../functions/openSheet";
import { useDragStart } from "../../hooks/useDragStart";
import { useIsEditable } from "../../hooks/useIsEditable";
import { useItemSelector } from "../../hooks/useItemSnapshot";
import type { DedicatedPoolItem } from "../../module/items/dedicatedPool";
import { css, cx } from "../../styled-system/css";
import { displayText, row as rowClass } from "../../styled-system/recipes";
import { PoolPips } from "../characters/PoolPips";
import { RollPopover } from "../characters/RollPopover";
import { Button } from "../inputs/Button";
import { InputGrid } from "../inputs/InputGrid";
import { PoolSpendFields } from "./PoolSpendFields";
import { getScopeText } from "./scopeText";

/**
 * A dedicated pool in play, like an ability's row: its name, what it works for
 * and its points, which open a popover to spend it (or, for someone who can't,
 * its sheet). Right-click opens its sheet, and it can be dragged.
 */
export const DedicatedPoolPlayRow = memo(function DedicatedPoolPlayRow({
  pool,
}: {
  /** The live pool: read through a snapshot */
  pool: DedicatedPoolItem;
}) {
  const row = useItemSelector(pool, ({ name, system }) => ({
    name,
    pool: system.pool,
    rating: system.rating,
    scope: getScopeText(system),
  }));
  const isEditable = useIsEditable();
  const onDragStart = useDragStart();

  const triggerProps = {
    className: cx(
      rowClass({ interactive: true }),
      "inv-default-ability-roll-trigger",
    ),
    draggable: true,
    "data-item-id": pool.id,
    "data-testid": "dedicated-pool-row",
    onDragStart,
    onContextMenu: (event: MouseEvent) => {
      event.preventDefault();
      openSheet(pool);
    },
  };
  const cells = (
    <>
      <span className={css({ lineHeight: 1, overflowWrap: "anywhere" })}>
        {row.name}
        {row.scope !== "" && (
          <span className={css({ display: "block", fontSize: "0.8em" })}>
            {row.scope}
          </span>
        )}
      </span>
      <PoolPips
        pool={row.pool}
        rating={row.rating}
        className={css({ justifySelf: "end" })}
      />
    </>
  );

  if (!isEditable) {
    return (
      <button type="button" {...triggerProps} onClick={() => openSheet(pool)}>
        {cells}
      </button>
    );
  }

  return (
    <RollPopover
      trigger={cells}
      triggerProps={{ ...triggerProps, title: getTranslated("PoolRowHint") }}
      label={row.name}
    >
      {(close) => (
        <>
          <div
            className={css({
              display: "flex",
              alignItems: "center",
              gap: "0.5em",
              marginBottom: "0.5em",
            })}
          >
            <span
              className={cx(
                displayText({ size: "md" }),
                css({ flex: "1", minWidth: "0", overflowWrap: "anywhere" }),
              )}
            >
              {row.name}
            </span>
            <span>
              {row.pool}/{row.rating}
            </span>
            <Button
              kind="ghost"
              className={css({ width: "auto" })}
              onClick={() => {
                close();
                openSheet(pool);
              }}
              aria-label={getTranslated("OpenSheet")}
              title={getTranslated("OpenSheet")}
            >
              <i className="fa fa-up-right-from-square" aria-hidden="true" />
            </Button>
            <Button
              kind="ghost"
              className={css({ width: "auto" })}
              onClick={close}
              aria-label={getTranslated("Close")}
              title={getTranslated("Close")}
            >
              <i className="fa fa-xmark" aria-hidden="true" />
            </Button>
          </div>
          <InputGrid>
            <PoolSpendFields item={pool} pool={row.pool} onDone={close} />
          </InputGrid>
        </>
      )}
    </RollPopover>
  );
});
