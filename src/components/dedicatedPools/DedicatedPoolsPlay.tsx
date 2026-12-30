import { memo } from "react";

import { liveItems } from "../../functions/liveItems";
import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import { useActorSheetContext } from "../../hooks/useSheetContexts";
import { getDedicatedPoolsIn } from "../../module/actors/pcDerived";
import { assertActiveCharacterActor } from "../../module/actors/types";
import { isDedicatedPoolItem } from "../../module/items/dedicatedPool";
import { css, cx } from "../../styled-system/css";
import { sectionHeading } from "../../styled-system/recipes";
import { Translate } from "../Translate";
import { DedicatedPoolPlayRow } from "./DedicatedPoolPlayRow";

/**
 * The character's dedicated pools, under their Investigative abilities in play
 * (in the same grid): nothing if there are none
 */
export const DedicatedPoolsPlay = memo(function DedicatedPoolsPlay() {
  const { actor } = useActorSheetContext();
  assertActiveCharacterActor(actor);
  const ids = useActorSnapshot(actor, ({ items }) =>
    getDedicatedPoolsIn(items).map(({ _id }) => _id ?? ""),
  );
  if (ids.length === 0) return null;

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
        <DedicatedPoolPlayRow key={pool.id} pool={pool} />
      ))}
    </>
  );
});
