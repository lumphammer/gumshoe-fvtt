import { memo } from "react";

import { AbilityRollRow } from "./AbilityRollRow";
import { AbilityRowName } from "./AbilityRowName";
import { NameAndPips } from "./NameAndPips";
import { AbilityRowTags } from "./AbilityRowTags";
import { useItemSelector } from "../../hooks/useItemSnapshot";
import type { AbilitySnapshot } from "../../module/items/abilitySnapshots";
import type { AbilityItem } from "../../module/items/exports";

type AbilitySlugPlayNormalProps = {
  /** The live ability: the row reads it through a snapshot */
  ability: AbilityItem;
  /**
   * its category, to mark the row with the category's icon (in one list).
   * (Plain strings, not the category, so a memoised row can compare them.)
   */
  categoryName?: string;
  categoryIconPath?: string;
};

/**
 * An ability's row in play: its name and pool, which open a popover to test or
 * spend it, with its specialities and badges under them.
 */
export const AbilitySlugPlayNormal = memo(function AbilitySlugPlayNormal({
  ability,
  categoryName,
  categoryIconPath,
}: AbilitySlugPlayNormalProps) {
  const row = useItemSelector(ability, (snapshot: AbilitySnapshot) => ({
    name: snapshot.name,
    pool: snapshot.system.pool,
    rating: snapshot.system.rating,
  }));

  return (
    <>
      <AbilityRollRow ability={ability}>
        <NameAndPips
          name={
            <AbilityRowName
              name={row.name}
              categoryName={categoryName}
              categoryIconPath={categoryIconPath}
            />
          }
          pool={row.pool}
          rating={row.rating}
        />
      </AbilityRollRow>
      <AbilityRowTags ability={ability} />
    </>
  );
});
