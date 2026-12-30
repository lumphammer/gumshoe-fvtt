import { memo } from "react";

import { liveItem } from "../../functions/liveItems";
import { isAbilityItem } from "../../module/items/exports";
import { getTranslated } from "../../functions/getTranslated";
import { useActorAndSettings } from "../../hooks/useActorSnapshot";
import { useSettings } from "../../hooks/useSettings";
import { useActorSheetContext } from "../../hooks/useSheetContexts";
import {
  getAbilityRowsLayoutIn,
  getCategorizedAbilitiesIn,
  getPushPoolWarningKeysIn,
  hasRegularInvestigativeAbilitiesIn,
  sumRatingsIn,
} from "../../module/actors/abilitiesDerived";
import { assertActiveCharacterActor } from "../../module/actors/types";
import { AbilitySlugEdit } from "./AbilitySlugEdit";
import { AbilitySlugEditQuickShockInvestigative } from "./AbilitySlugEditQuickShockInvestigative";
import { BuildPointsBar } from "./BuildPointsBar";
import { DedicatedPoolsEdit } from "../dedicatedPools/DedicatedPoolsEdit";
import { AbilityRowsSection } from "./AbilityRowsSection";
import { Callout } from "../Callout";
import { Translate } from "../Translate";
import { displayText, sectionHeading } from "../../styled-system/recipes";
import { css, cx } from "../../styled-system/css";

/**
 * both kinds of ability's rows: name, rating and (maybe) occupational, kept
 * together on the left, then a column which fills the rest (for headings,
 * badges and specialities, which span every column)
 */
const abilitiesGrid = css({
  display: "grid",
  gridTemplateAreas: "'ability rating isocc'",
  columnGap: "1em",
  rowGap: "0.1em",
  alignItems: "center",
  alignContent: "start",
  marginBottom: "1em",
});

/** space between the two kinds of abilities */
const sectionSpacer = css({ gridColumn: "1 / -1", height: "1em" });

const columnLabel = cx(
  displayText({ size: "sm" }),
  css({ justifySelf: "start" }),
);

/** the labels over the rating and occupational columns */
const ColumnLabels = ({ showOcc }: { showOcc: boolean }) => (
  <>
    <i className={cx(columnLabel, css({ gridColumn: "rating" }))}>
      <Translate>Rating</Translate>
    </i>
    {showOcc && (
      <i className={cx(columnLabel, css({ gridColumn: "isocc" }))}>
        <Translate>Occupational?</Translate>
      </i>
    )}
  </>
);

type AbilitiesAreaEditProps = {
  npcMode?: boolean;
};

/**
 * The character's abilities, to set their ratings. Reads the actor through a
 * snapshot, selecting only which abilities go where (and the totals): each row
 * reads its own ability, so a change to one ability re-renders only its row.
 */
export const AbilitiesAreaEdit = memo(function AbilitiesAreaEdit({
  npcMode = false,
}: AbilitiesAreaEditProps) {
  const { actor } = useActorSheetContext();
  assertActiveCharacterActor(actor);
  const mwMode = useSettings((s) => s.useMwStyleAbilities);

  const layout = useActorAndSettings(actor, (snapshot, settings) => {
    const items = snapshot.items;
    const { investigativeAbilities, generalAbilities } =
      getCategorizedAbilitiesIn(
        items,
        { hideZeroRated: false, hidePushPool: false },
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
      investigativeTotal: sumRatingsIn(investigativeAbilities),
      generalTotal: sumRatingsIn(generalAbilities),
      hasRegularInvestigativeAbilities:
        hasRegularInvestigativeAbilitiesIn(items),
      pushPoolWarningKeys: getPushPoolWarningKeysIn(items),
    };
  });
  const { investigativeAbilities, generalAbilities } = layout;

  // the live abilities, only to pass to the rows (which read them through
  // snapshots, and write to them)
  const getAbility = (id: string) => liveItem(actor, id, isAbilityItem);

  // this is all a bit iffy-elsey, but...

  //  in MW mode, we hide the investigative abilities
  // we're in "simplified mode" if it's an NPC or we're using MW style
  const simplifiedMode = npcMode || mwMode;

  // even when not simplified, we hide the "occupational" column if there are
  // no non-quickshock investigative abilities
  const showInvestigativeOccupationalColumn =
    !simplifiedMode && layout.hasRegularInvestigativeAbilities;

  // warnings from having weirdly set up push pools
  const pushPoolWarnings = layout.pushPoolWarningKeys.map((key) =>
    getTranslated(key),
  );

  const investigativeSection = mwMode ? null : (
    <>
      <AbilityRowsSection
        layout={investigativeAbilities}
        heading="Investigative abilities"
        afterFirstHeading={
          simplifiedMode || (
            <ColumnLabels showOcc={showInvestigativeOccupationalColumn} />
          )
        }
        headingClassName={sectionHeading({ centered: true })}
        renderRow={({ id, isQuickShock }, category) => {
          const ability = getAbility(id);
          if (!ability) return null;
          return isQuickShock ? (
            <AbilitySlugEditQuickShockInvestigative
              key={id}
              ability={ability}
              categoryName={category?.name}
              categoryIconPath={category?.iconPath}
            />
          ) : (
            <AbilitySlugEdit
              key={id}
              ability={ability}
              showOcc={showInvestigativeOccupationalColumn}
              categoryName={category?.name}
              categoryIconPath={category?.iconPath}
            />
          );
        }}
      />
    </>
  );

  const generalSection = (
    <>
      <AbilityRowsSection
        layout={generalAbilities}
        heading="General abilities"
        afterFirstHeading={simplifiedMode || <ColumnLabels showOcc />}
        headingClassName={sectionHeading({ centered: true })}
        renderRow={({ id }, category) => {
          const ability = getAbility(id);
          return ability ? (
            <AbilitySlugEdit
              key={id}
              ability={ability}
              showOcc={!simplifiedMode}
              categoryName={category?.name}
              categoryIconPath={category?.iconPath}
            />
          ) : null;
        }}
      />
    </>
  );

  const [first, second] = simplifiedMode
    ? [generalSection, investigativeSection]
    : [investigativeSection, generalSection];
  // the general abilities show it unless simplified; the investigative ones
  // only when they show it too
  const anyOccupationalColumn = !simplifiedMode;

  return (
    <>
      {!npcMode && (
        <BuildPointsBar
          investigativeTotal={layout.investigativeTotal}
          generalTotal={layout.generalTotal}
          showInvestigative={!mwMode}
        />
      )}
      {pushPoolWarnings.map((warning, i) => (
        <Callout
          key={i}
          tone="warning"
          className={css({ marginBottom: "0.5em" })}
        >
          {warning}
        </Callout>
      ))}
      {/* one grid for both, so their columns line up */}
      <div
        className={abilitiesGrid}
        style={{
          gridTemplateColumns: anyOccupationalColumn
            ? "minmax(0, max-content) max-content max-content 1fr"
            : "minmax(0, max-content) max-content 1fr",
        }}
      >
        {/* NPCs (and MW) lead with their general abilities */}
        {first}
        {first && second && <div className={sectionSpacer} />}
        {second}
        {/* Moribund World's tests don't use them */}
        {!mwMode && (
          <>
            <div className={sectionSpacer} />
            <DedicatedPoolsEdit />
          </>
        )}
      </div>
    </>
  );
});
