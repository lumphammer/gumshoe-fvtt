import { memo, useCallback, useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import {
  useActorAndSettings,
  useActorSnapshot,
} from "../../hooks/useActorSnapshot";
import { useSettings } from "../../hooks/useSettings";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import * as c from "../../constants";
import { useRatingCap } from "../../hooks/useRatingCaps";
import { getRefreshTargetIn } from "../../module/actors/pcDerived";
import { isActiveCharacterActor } from "../../module/actors/types";
import type { AbilitySnapshot } from "../../module/items/abilitySnapshots";
import {
  getSpecialitiesOf,
  isInvestigativeAbilitySnapshot,
} from "../../module/items/abilitySnapshots";
import type { AbilityItem } from "../../module/items/exports";
import { AsyncNumberInput } from "../inputs/AsyncNumberInput";
import { Button, ToolbarButton } from "../inputs/Button";
import { GridField } from "../inputs/GridField";
import { GridFieldStacked } from "../inputs/GridFieldStacked";
import { InputGrid } from "../inputs/InputGrid";
import { RichTextEditor } from "../inputs/RichTextEditor";
import { Toggle } from "../inputs/Toggle";
import { Translate } from "../Translate";
import { AbilityBadges } from "./AbilityBadges";
import { RegainPoints } from "./RegainPoints";
import { SpecialityList } from "./SpecialityList";
import { isGeneralAbilityItem } from "../../module/items/generalAbility";
import { SupportsList } from "./SupportsList";
import { css } from "../../styled-system/css";

interface AbilityMainBitsProps {
  /** Only to write through: read from `ability`. */
  item: AbilityItem;
  ability: AbilitySnapshot;
}

export const AbilityMainBits = memo(function AbilityMainBits({
  item,
  ability,
}: AbilityMainBitsProps) {
  const system = ability.system;
  const methods = useSystemMethods(item);
  const settings = useSettings((s) => ({
    combatAbilities: s.combatAbilities,
    useMwStyleAbilities: s.useMwStyleAbilities,
    useBoost: s.useBoost,
  }));
  const itemActor = item.actor;
  const initiativeAbility = useActorSnapshot(itemActor, (actor) =>
    actor?.type === c.pc || actor?.type === c.npc
      ? actor.system.initiativeAbility
      : undefined,
  );
  // rating caps come from a PC's adaptations, or Sanity's cap
  const ratingCap = useRatingCap(item).cap;

  const onClickRefresh = useCallback(() => {
    void methods.refreshPool();
  }, [methods]);

  // only a character's ability can be their initiative ability
  const isCombatAbility =
    isActiveCharacterActor(itemActor) &&
    settings.combatAbilities.includes(ability.name);

  const itemName = ability.name;
  const isAbilityUsed = initiativeAbility === itemName;
  const onClickUseForInitiative = useCallback(() => {
    if (!isActiveCharacterActor(itemActor)) return;
    void itemActor.update({
      system: {
        initiativeAbility: itemName,
      },
    });
  }, [itemActor, itemName]);

  const poolMax = settings.useMwStyleAbilities
    ? undefined
    : system.allowPoolToExceedRating
      ? system.max
      : system.rating;

  const isQuickShock =
    isInvestigativeAbilitySnapshot(ability) && ability.system.isQuickShock;

  const { setRatingAndRefreshPool } = methods;
  const handleQuickShockToggle = useCallback(
    (checked: boolean) => {
      void setRatingAndRefreshPool(checked ? 1 : 0);
    },
    [setRatingAndRefreshPool],
  );

  // what it refreshes to, less any points Network contacts hold
  const refreshTarget = useActorAndSettings(itemActor, (actor, s) =>
    actor?.type === c.pc
      ? getRefreshTargetIn(actor, ability, s)
      : system.rating,
  );
  const missing = refreshTarget - system.pool;
  const [isRegaining, setIsRegaining] = useState(false);
  const showRegain =
    isRegaining && missing > 0 && itemActor !== null && !isQuickShock;

  // the quick shock toggle, or the pool and rating; regaining; initiative
  const fieldRows =
    (isQuickShock ? 1 : 2) + (showRegain ? 1 : 0) + (isCombatAbility ? 1 : 0);

  return (
    <InputGrid
      className={css({ flex: "[1]", rowGap: "0.3em" })}
      // the fields' rows fit them (the rating's badges), and the notes fill
      // the rest (a runtime value: Panda can't build every combination of a
      // template)
      style={{ gridTemplateRows: `repeat(${fieldRows}, auto) [notes] 1fr` }}
    >
      {isQuickShock && (
        <GridField label="Enabled">
          <Toggle
            checked={system.rating > 0}
            onChange={handleQuickShockToggle}
          />
        </GridField>
      )}
      {!isQuickShock && (
        <>
          <GridField label="Pool">
            <div
              className={css({
                display: "flex",
                flexDirection: "row",
              })}
            >
              <AsyncNumberInput
                min={system.min}
                max={poolMax}
                value={system.pool}
                onChange={methods.setPool}
                className={css({
                  flex: "[1]",
                })}
              />
              <Button
                className={css({
                  flexBasis: "min-content",
                  flex: "[0]",
                  lineHeight: "inherit",
                })}
                onClick={onClickRefresh}
              >
                <Translate>Refresh</Translate>
              </Button>
              {itemActor !== null && (
                <Button
                  className={css({
                    flexBasis: "min-content",
                    flex: "[0]",
                    lineHeight: "inherit",
                    whiteSpace: "nowrap",
                  })}
                  title={getTranslated("Regain some points")}
                  aria-expanded={showRegain}
                  disabled={missing <= 0}
                  onClick={() => setIsRegaining(!showRegain)}
                >
                  <Translate>Some…</Translate>
                </Button>
              )}
            </div>
          </GridField>
          {showRegain && (
            <GridField label="Regain" noLabel>
              <RegainPoints
                item={item}
                missing={missing}
                onDone={() => setIsRegaining(false)}
              />
            </GridField>
          )}
          <GridField label="Rating">
            <AsyncNumberInput
              min={0}
              max={ratingCap ?? undefined}
              value={system.rating}
              onChange={methods.setRating}
            />
            <AbilityBadges
              className={css({
                justifyContent: "start",
                marginTop: "0.2em",
                // only when there are badges, to keep them off what's below
                "&:not(:empty)": { marginBottom: "0.5em" },
              })}
              ability={item}
            />
          </GridField>
        </>
      )}
      {isCombatAbility && (
        <GridField label="Initiative">
          {isAbilityUsed ? (
            <span
              className={css({ display: "inline-block", paddingTop: "0.2em" })}
            >
              <Translate>Active</Translate> ✓
            </span>
          ) : (
            <ToolbarButton
              className={css({ display: "inline", marginLeft: "0.5em" })}
              onClick={onClickUseForInitiative}
            >
              Activate
            </ToolbarButton>
          )}
        </GridField>
      )}
      <div
        className={css({
          flex: "[1]",
          position: "relative",
          gridColumn: "1/-1",
        })}
      >
        <RichTextEditor
          name="notes"
          html={system.notes}
          onSave={methods.setNotes}
          className={css({
            gridRow: "notes",
          })}
        />
      </div>
      {system.hasSpecialities && (
        <GridFieldStacked
          label={
            getSpecialitiesOf(system).length === 1
              ? "Speciality"
              : "Specialities"
          }
        >
          <div
            className={css({
              display: "flex",
              flexDirection: "row",
            })}
          >
            <SpecialityList ability={item} />
          </div>
        </GridFieldStacked>
      )}
      {isGeneralAbilityItem(item) && (
        <SupportsList ability={item} className={css({ gridColumn: "1/-1" })} />
      )}
      {settings.useBoost && (
        <GridField label="Boost?">
          <Toggle checked={system.boost} onChange={methods.setBoost} />
        </GridField>
      )}
    </InputGrid>
  );
});
