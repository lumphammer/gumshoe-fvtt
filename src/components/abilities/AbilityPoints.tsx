import { memo, useCallback } from "react";

import * as c from "../../constants";
import { useActorAndSettings } from "../../hooks/useActorSnapshot";
import { useRatingCap } from "../../hooks/useRatingCaps";
import { useSettings } from "../../hooks/useSettings";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import { getRefreshTargetIn } from "../../module/actors/pcDerived";
import type { AbilitySnapshot } from "../../module/items/abilitySnapshots";
import { isInvestigativeAbilitySnapshot } from "../../module/items/abilitySnapshots";
import type { AbilityItem } from "../../module/items/exports";
import { getPoolAfterRefreshIn } from "../../module/refreshes/rules";
import { css } from "../../styled-system/css";
import { GridField } from "../inputs/GridField";
import { InputGrid } from "../inputs/InputGrid";
import { Toggle } from "../inputs/Toggle";
import { PointsPopover } from "./PointsPopover";
import { RefreshButton } from "./RefreshButton";

interface AbilityPointsProps {
  /** Only to write through: read from `ability`. */
  item: AbilityItem;
  ability: AbilitySnapshot;
}

/**
 * The top of an ability's sheet: its pool and rating, and a button to refresh
 * it, or for a QuickShock ability, whether they have it.
 */
export const AbilityPoints = memo(function AbilityPoints({
  item,
  ability,
}: AbilityPointsProps) {
  const system = ability.system;
  const methods = useSystemMethods(item);
  const useMwStyleAbilities = useSettings((s) => s.useMwStyleAbilities);
  const itemActor = item.actor;
  // rating caps come from a PC's adaptations, or Sanity's cap
  const ratingCap = useRatingCap(item).cap;

  const maxPool = useMwStyleAbilities
    ? null
    : system.allowPoolToExceedRating
      ? system.max
      : "rating";

  const isQuickShock =
    isInvestigativeAbilitySnapshot(ability) && ability.system.isQuickShock;

  const { setRatingAndRefreshPool } = methods;
  const handleQuickShockToggle = useCallback(
    (checked: boolean) => {
      void setRatingAndRefreshPool(checked ? 1 : 0);
    },
    [setRatingAndRefreshPool],
  );

  // what a full refresh makes it, and the most it can have back: the rating,
  // less any points Network contacts hold. (One that isn't a character's has
  // nothing to refresh.)
  const refresh = useActorAndSettings(itemActor, (actor, s) =>
    actor?.type === c.pc || actor?.type === c.npc
      ? {
          refreshed: getPoolAfterRefreshIn(actor, ability, s),
          target:
            actor.type === c.pc
              ? getRefreshTargetIn(actor, ability, s)
              : system.rating,
        }
      : null,
  );

  return (
    <InputGrid className={css({ marginBottom: "0.5em" })}>
      {isQuickShock && (
        <GridField label="Enabled">
          <Toggle
            checked={system.rating > 0}
            onChange={handleQuickShockToggle}
          />
        </GridField>
      )}
      {!isQuickShock && (
        <GridField label="Pool/rating">
          <div
            className={css({
              display: "flex",
              gap: "0.3em",
              alignItems: "center",
            })}
          >
            <PointsPopover
              item={item}
              pool={system.pool}
              rating={system.rating}
              minPool={system.min}
              maxPool={maxPool}
              maxRating={ratingCap ?? undefined}
            />
            {refresh !== null && (
              <RefreshButton
                item={item}
                pool={system.pool}
                refreshed={refresh.refreshed}
                missing={refresh.target - system.pool}
              />
            )}
          </div>
        </GridField>
      )}
    </InputGrid>
  );
});
