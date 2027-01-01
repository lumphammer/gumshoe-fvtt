import { memo } from "react";

import { liveItem } from "../../functions/liveItems";
import { isAbilityItem } from "../../module/items/exports";
import { useActorAndSettings } from "../../hooks/useActorSnapshot";
import { useSettings } from "../../hooks/useSettings";
import { useActorSheetContext } from "../../hooks/useSheetContexts";
import {
  getAbilityRowsLayoutIn,
  getCategorizedAbilitiesIn,
  getPushPoolIn,
} from "../../module/actors/abilitiesDerived";
import { assertActiveCharacterActor } from "../../module/actors/types";
import { AbilitySlugPlayNormal } from "./AbilitySlugPlayNormal";
import { AbilitySlugPlayQuickShockInvestigative } from "./AbilitySlugPlayQuickShockInvestigative";
import { DedicatedPoolsPlay } from "../dedicatedPools/DedicatedPoolsPlay";
import { AbilityRowsSection } from "./AbilityRowsSection";
import { columnRule, sectionHeading } from "../../styled-system/recipes";
import { css, cx } from "../../styled-system/css";

type AbilitiesAreaPlayProps = {
  flipLeftRight?: boolean;
};

/**
 * The character's abilities, to spend and test. Reads the actor through a
 * snapshot, selecting only which abilities go where: each row reads its own
 * ability, so a change to one ability re-renders only its row.
 */
export const AbilitiesAreaPlay = memo(function AbilitiesAreaPlay({
  flipLeftRight,
}: AbilitiesAreaPlayProps) {
  const { actor } = useActorSheetContext();
  assertActiveCharacterActor(actor);
  const showEmpty = useSettings((s) => s.showEmptyInvestigativeCategories);

  const layout = useActorAndSettings(actor, (snapshot, settings) => {
    const items = snapshot.items;
    const { investigativeAbilities, generalAbilities } =
      getCategorizedAbilitiesIn(
        items,
        { hideZeroRated: true, hidePushPool: true },
        settings,
      );
    return {
      investigativeAbilities: getAbilityRowsLayoutIn(
        investigativeAbilities,
        settings.investigativeAbilityLayout,
        settings.investigativeAbilityCategories,
      ),
      generalAbilities: getAbilityRowsLayoutIn(
        generalAbilities,
        settings.generalAbilityLayout,
        settings.generalAbilityCategories,
      ),
      // (no push pool counts as an empty one)
      pushPoolIsZero: (getPushPoolIn(items)?.system.pool ?? 0) === 0,
    };
  });
  const { investigativeAbilities, generalAbilities, pushPoolIsZero } = layout;

  // the live abilities, only to pass to the rows (which read them through
  // snapshots, and write to them)
  const getAbility = (id: string) => liveItem(actor, id, isAbilityItem);

  return (
    <>
      <div
        className={css({
          display: "grid",
          // half each, whatever is in them, with a rule between
          gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)",
          columnGap: "1em",
          marginBottom: "1em",
        })}
        style={{
          gridTemplateAreas: flipLeftRight
            ? "'general rule investigative'"
            : "'investigative rule general'",
        }}
      >
        <div
          aria-hidden="true"
          className={cx(columnRule(), css({ gridArea: "rule" }))}
        />
        <div
          className={css({
            gridArea: "investigative",
            display: "grid",
            // the name and the pool's pips (each row sharing its own width
            // between them), and a Push button (Quick Shock)
            gridTemplateColumns: "minmax(0, 1fr) max-content",
            columnGap: "0.2em",
            rowGap: "0.25em",
            alignItems: "center",
            alignContent: "start",
          })}
        >
          <AbilityRowsSection
            layout={investigativeAbilities}
            heading="Investigative abilities"
            headingClassName={sectionHeading({ centered: true })}
            showEmpty={showEmpty}
            renderRow={({ id, isQuickShock }, category) => {
              const ability = getAbility(id);
              if (!ability) return null;
              return isQuickShock ? (
                <AbilitySlugPlayQuickShockInvestigative
                  key={id}
                  ability={ability}
                  disabled={pushPoolIsZero}
                  categoryName={category?.name}
                  categoryIconPath={category?.iconPath}
                />
              ) : (
                <AbilitySlugPlayNormal
                  key={id}
                  ability={ability}
                  categoryName={category?.name}
                  categoryIconPath={category?.iconPath}
                />
              );
            }}
          />
          <DedicatedPoolsPlay />
        </div>
        <div
          className={css({
            gridArea: "general",
            display: "grid",
            // the name and the pool's pips (each row sharing its own width
            // between them), and a Push button (Quick Shock)
            gridTemplateColumns: "minmax(0, 1fr) max-content",
            columnGap: "0.2em",
            rowGap: "0.25em",
            alignItems: "center",
            alignContent: "start",
          })}
        >
          <AbilityRowsSection
            layout={generalAbilities}
            heading="General abilities"
            headingClassName={sectionHeading({ centered: true })}
            renderRow={({ id }, category) => {
              const ability = getAbility(id);
              return ability ? (
                <AbilitySlugPlayNormal
                  key={id}
                  ability={ability}
                  categoryName={category?.name}
                  categoryIconPath={category?.iconPath}
                />
              ) : null;
            }}
          />
        </div>
      </div>
    </>
  );
});
