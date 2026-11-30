import React, { Fragment, memo, useCallback } from "react";

import { AbilityNameLink } from "./AbilityNameLink";
import { useItemSelector } from "../../hooks/useItemSnapshot";
import { useRatingCap } from "../../hooks/useRatingCaps";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import type { AbilitySnapshot } from "../../module/items/abilitySnapshots";
import { getSpecialitiesCountOf } from "../../module/items/abilitySnapshots";
import type { AbilityItem } from "../../module/items/exports";
import { AbilityBadges } from "../abilities/AbilityBadges";
import { SpecialityList } from "../abilities/SpecialityList";
import { AsyncCheckbox } from "../inputs/AsyncCheckbox";
import { AsyncNumberInput } from "../inputs/AsyncNumberInput";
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
  const updateRating = useCallback(
    (rating: number) => setRatingAndRefreshPool(rating),
    [setRatingAndRefreshPool],
  );

  return (
    <Fragment key={ability.id}>
      <AbilityNameLink
        ability={ability}
        name={row.name}
        categoryName={categoryName}
        categoryIconPath={categoryIconPath}
        className={css({ lineHeight: "1" })}
      />
      <div className={css({ gridColumn: "rating", justifySelf: "center" })}>
        <AsyncNumberInput
          min={0}
          max={Math.min(row.max, ratingCap ?? Infinity)}
          value={row.rating}
          onChange={updateRating}
          smallButtons
          label={getTranslated("AbilityRatingOf", { AbilityName: row.name })}
        />
      </div>
      {showOcc && (
        <div className={css({ gridColumn: "isocc", justifySelf: "center" })}>
          <AsyncCheckbox
            checked={row.occupational}
            onChange={setOccupational}
            title="Occupational Ability?"
            ariaLabel={getTranslated("AbilityIsOccupational", {
              AbilityName: row.name,
            })}
          />
        </div>
      )}

      <AbilityBadges
        ability={ability}
        className={css({ gridColumn: "1/-1" })}
      />
      {row.hasSpecialities && row.specialitiesCount > 0 && (
        <div className={css({ paddingLeft: "2em", gridColumn: "1/-1" })}>
          <SpecialityList ability={ability} />
        </div>
      )}
    </Fragment>
  );
});
