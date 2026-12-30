import { memo } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { liveItems } from "../../functions/liveItems";
import { openSheet } from "../../functions/openSheet";
import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import { useDragStart } from "../../hooks/useDragStart";
import { useItemSelector } from "../../hooks/useItemSnapshot";
import { useActorSheetContext } from "../../hooks/useSheetContexts";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import { getDedicatedPoolsIn } from "../../module/actors/pcDerived";
import { assertActiveCharacterActor } from "../../module/actors/types";
import type { DedicatedPoolItem } from "../../module/items/dedicatedPool";
import { isDedicatedPoolItem } from "../../module/items/dedicatedPool";
import { css, cx } from "../../styled-system/css";
import { sectionHeading } from "../../styled-system/recipes";
import { AbilityEditRow } from "../characters/AbilityEditRow";
import { clickable } from "../clickable";
import { AsyncNumberInput } from "../inputs/AsyncNumberInput";
import { Button } from "../inputs/Button";
import { DeleteItemButton } from "../inputs/DeleteItemButton";
import { Translate } from "../Translate";
import { getScopeText } from "./scopeText";

const DedicatedPoolEditRow = memo(function DedicatedPoolEditRow({
  pool,
}: {
  /** The live pool: read through a snapshot */
  pool: DedicatedPoolItem;
}) {
  const row = useItemSelector(pool, ({ name, system }) => ({
    name,
    rating: system.rating,
    scope: getScopeText(system),
  }));
  const { setRatingAndRefreshPool } = useSystemMethods(pool);
  const onDragStart = useDragStart();

  return (
    <AbilityEditRow>
      <a
        {...clickable(() => openSheet(pool))}
        data-item-id={pool.id}
        onDragStart={onDragStart}
        draggable="true"
        className={cx(
          "inv-default-ability-name-link",
          css({ lineHeight: "1", overflowWrap: "break-word" }),
        )}
      >
        {row.name}
      </a>
      <div className={css({ gridColumn: "rating", justifySelf: "start" })}>
        <AsyncNumberInput
          className={css({ width: "8em" })}
          min={0}
          value={row.rating}
          onChange={setRatingAndRefreshPool}
          label={getTranslated("AbilityRatingOf", { AbilityName: row.name })}
        />
      </div>
      {/* past the occupational column, if there is one */}
      <div
        className={css({
          gridColumn: "-2 / -1",
          display: "flex",
          alignItems: "center",
          justifyContent: "end",
          gap: "0.5em",
        })}
      >
        <span className={css({ fontSize: "0.9em" })}>{row.scope}</span>
        <DeleteItemButton item={pool} />
      </div>
    </AbilityEditRow>
  );
});

/**
 * The character's dedicated pools, in edit mode (in the abilities' grid), and
 * a way to add one
 */
export const DedicatedPoolsEdit = memo(function DedicatedPoolsEdit() {
  const { actor } = useActorSheetContext();
  assertActiveCharacterActor(actor);
  const ids = useActorSnapshot(actor, ({ items }) =>
    getDedicatedPoolsIn(items).map(({ _id }) => _id ?? ""),
  );
  const { createDedicatedPool } = useSystemMethods(actor);

  return (
    <>
      <h2
        className={cx(
          sectionHeading({ centered: true }),
          css({ gridColumn: "1 / -1" }),
        )}
      >
        <Translate>Dedicated pools</Translate>
      </h2>
      {liveItems(actor, ids, isDedicatedPoolItem).map((pool) => (
        <DedicatedPoolEditRow key={pool.id} pool={pool} />
      ))}
      <div className={css({ gridColumn: "1 / -1" })}>
        <Button
          className={css({ width: "auto", margin: "0" })}
          onClick={createDedicatedPool}
          title={getTranslated("DedicatedPoolsHint")}
        >
          <i className="fa fa-plus" /> <Translate>AddDedicatedPool</Translate>
        </Button>
      </div>
    </>
  );
});
