import React, { memo, startTransition, useOptimistic } from "react";

import { AbilityEditRow } from "./AbilityEditRow";
import { AbilityNameLink } from "./AbilityNameLink";
import { useItemSelector } from "../../hooks/useItemSnapshot";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import type { AbilitySnapshot } from "../../module/items/abilitySnapshots";
import { getSpecialitiesCountOf } from "../../module/items/abilitySnapshots";
import type { AbilityItem } from "../../module/items/exports";
import { AbilityBadges } from "../abilities/AbilityBadges";
import { SpecialityList } from "../abilities/SpecialityList";
import { Toggle } from "../inputs/Toggle";
import { css } from "../../styled-system/css";

type AbilitySlugEditQuickShockInvestigativeProps = {
  /** The live ability: the row reads it through a snapshot */
  ability: AbilityItem;
  /**
   * its category, to mark the row with the category's icon (in one list).
   * (Plain strings, not the category, so a memoised row can compare them.)
   */
  categoryName?: string;
  categoryIconPath?: string;
};

export const AbilitySlugEditQuickShockInvestigative = memo(
  function AbilitySlugEditQuickShockInvestigative({
    ability,
    categoryName,
    categoryIconPath,
  }: AbilitySlugEditQuickShockInvestigativeProps) {
    const row = useItemSelector(ability, (snapshot: AbilitySnapshot) => ({
      name: snapshot.name,
      rating: snapshot.system.rating,
      hasSpecialities: snapshot.system.hasSpecialities,
      specialitiesCount: getSpecialitiesCountOf(snapshot.system),
    }));
    const { setRatingAndRefreshPool } = useSystemMethods(ability);

    // shown at once, so a second click before the save lands undoes the first
    const [hasIt, setOptimisticHasIt] = useOptimistic(row.rating > 0);
    const handleToggle = (checked: boolean) => {
      startTransition(async () => {
        setOptimisticHasIt(checked);
        await setRatingAndRefreshPool(checked ? 1 : 0);
      });
    };

    return (
      <AbilityEditRow>
        <AbilityNameLink
          ability={ability}
          name={row.name}
          categoryName={categoryName}
          categoryIconPath={categoryIconPath}
          className={css({ overflowWrap: "break-word" })}
        />
        <div className={css({ gridColumn: "rating", justifySelf: "start" })}>
          <Toggle checked={hasIt} onChange={handleToggle} />
        </div>
        <AbilityBadges
          ability={ability}
          className={css({
            gridColumn: "rating / -1",
            justifyContent: "start",
          })}
        />
        {row.hasSpecialities && row.specialitiesCount > 0 && (
          <div className={css({ gridColumn: "rating / -1" })}>
            <SpecialityList ability={ability} />
          </div>
        )}
      </AbilityEditRow>
    );
  },
);
