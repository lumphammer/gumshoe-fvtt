import React, {
  memo,
  startTransition,
  useCallback,
  useOptimistic,
} from "react";

import { AbilityEditRow } from "./AbilityEditRow";
import { AbilityNameLink } from "./AbilityNameLink";
import { useItemSelector } from "../../hooks/useItemSnapshot";
import { useRatingCap } from "../../hooks/useRatingCaps";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import type { AbilitySnapshot } from "../../module/items/abilitySnapshots";
import { getSpecialitiesCountOf } from "../../module/items/abilitySnapshots";
import type { AbilityItem } from "../../module/items/exports";
import { AbilityBadges } from "../abilities/AbilityBadges";
import { SpecialityList } from "../abilities/SpecialityList";
import { AsyncNumberInput } from "../inputs/AsyncNumberInput";
import { Toggle } from "../inputs/Toggle";
import { css } from "../../styled-system/css";
import { getTranslated } from "../../functions/getTranslated";

type AbilitySlugEditProps = {
  /** The live ability: the row reads it through a snapshot */
  ability: AbilityItem;
  /**
   * its category, to mark the row with the category's icon (in one list).
   * (Plain strings, not the category, so a memoised row can compare them.)
   */
  categoryName?: string;
  categoryIconPath?: string;
  showOcc?: boolean;
};

export const AbilitySlugEdit = memo(function AbilitySlugEdit({
  ability,
  showOcc = true,
  categoryName,
  categoryIconPath,
}: AbilitySlugEditProps) {
  const row = useItemSelector(ability, (snapshot: AbilitySnapshot) => ({
    name: snapshot.name,
    rating: snapshot.system.rating,
    max: snapshot.system.max,
    occupational: snapshot.system.occupational,
    hasSpecialities: snapshot.system.hasSpecialities,
    specialitiesCount: getSpecialitiesCountOf(snapshot.system),
  }));
  // a PC's adaptations and Sanity's cap
  const ratingCap = useRatingCap(ability).cap;
  const { setRatingAndRefreshPool, setOccupational } =
    useSystemMethods(ability);
  // shown at once, so a second click before the save lands undoes the first
  const [occupational, setOptimisticOccupational] = useOptimistic(
    row.occupational,
  );
  const onOccupationalChange = (checked: boolean) => {
    startTransition(async () => {
      setOptimisticOccupational(checked);
      await setOccupational(checked);
    });
  };
  const updateRating = useCallback(
    (rating: number) => setRatingAndRefreshPool(rating),
    [setRatingAndRefreshPool],
  );

  return (
    <AbilityEditRow>
      <AbilityNameLink
        ability={ability}
        name={row.name}
        categoryName={categoryName}
        categoryIconPath={categoryIconPath}
        className={css({ lineHeight: "1", overflowWrap: "break-word" })}
      />
      <div className={css({ gridColumn: "rating", justifySelf: "start" })}>
        <AsyncNumberInput
          className={css({ width: "8em" })}
          min={0}
          max={Math.min(row.max, ratingCap ?? Infinity)}
          value={row.rating}
          onChange={updateRating}
          label={getTranslated("AbilityRatingOf", { AbilityName: row.name })}
        />
      </div>
      {showOcc && (
        <div className={css({ gridColumn: "isocc", justifySelf: "start" })}>
          <Toggle
            checked={occupational}
            onChange={onOccupationalChange}
            label={getTranslated("AbilityIsOccupational", {
              AbilityName: row.name,
            })}
          />
        </div>
      )}

      <AbilityBadges
        ability={ability}
        className={css({ gridColumn: "rating / -1", justifyContent: "start" })}
      />
      {row.hasSpecialities && row.specialitiesCount > 0 && (
        <div className={css({ gridColumn: "rating / -1" })}>
          <SpecialityList ability={ability} />
        </div>
      )}
    </AbilityEditRow>
  );
});
