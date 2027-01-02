import { memo } from "react";

import * as constants from "../../constants";
import { getTranslated } from "../../functions/getTranslated";
import { liveItems } from "../../functions/liveItems";
import { useActorAndSettings } from "../../hooks/useActorSnapshot";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import type { PCActor } from "../../module/actors/pc";
import { getSupportsIn } from "../../module/actors/pcDerived";
import { findGeneralAbilityIn } from "../../module/items/findGeneralAbility";
import { getSupportedCount, ratingPerPillar } from "../../module/pillars/rules";
import { areSourceTestsOn } from "../../module/stability/settings";
import { css } from "../../styled-system/css";
import { Translate } from "../Translate";
import { PsycheSection } from "./PsycheSection";
import type { SupportItem } from "./SupportRow";
import { isSupportItem, SupportRow } from "./SupportRow";

const texts = {
  pillarOfSanity: {
    heading: "Pillars of Sanity",
    add: "Add Pillar",
    none: "No Pillars yet!",
  },
  sourceOfStability: {
    heading: "Sources of Stability",
    add: "Add Source",
    none: "No Sources yet!",
  },
};

/**
 * A PC's Pillars of Sanity, or Sources of Stability, on the Psyche tab: how
 * many they have, out of how many the rating supports, and a table of them.
 */
export const SupportsSection = memo(function SupportsSection({
  actor,
  type,
}: {
  actor: PCActor;
  type: SupportItem["type"];
}) {
  const isPillars = type === constants.pillarOfSanity;
  const { ids, standing, supported, ratingPerEach, abilityName, offersTest } =
    useActorAndSettings(actor, ({ items }, s) => {
      const supports = getSupportsIn(items, type);
      const abilityName = isPillars ? s.sanityAbility : s.stabilityAbility;
      const ratingPerEach = isPillars ? ratingPerPillar : s.stabilityPerSource;
      const ability = findGeneralAbilityIn(items, abilityName);
      return {
        // in order: each row reads its own
        ids: supports.map((item) => item._id ?? ""),
        standing: supports.filter(({ system }) => !system.isLost).length,
        supported:
          ability === undefined
            ? null
            : getSupportedCount(ability.system.rating, ratingPerEach),
        ratingPerEach,
        abilityName,
        offersTest: !isPillars && areSourceTestsOn(s),
      };
    });
  const supports = liveItems(actor, ids, isSupportItem);
  const { createPillarOfSanity, createSourceOfStability } =
    useSystemMethods(actor);
  const text = texts[type];

  return (
    <PsycheSection
      testId={isPillars ? "pillars" : "sources"}
      heading={
        <>
          <Translate>{text.heading}</Translate>
          {supported !== null && (
            <small
              data-testid="supported-count"
              className={css({ marginLeft: "0.5em", fontSize: "0.7em" })}
              title={getTranslated("OneForEachRatingPoints", {
                Count: String(ratingPerEach),
                AbilityName: abilityName,
              })}
            >
              <Translate
                values={{ N: String(standing), Total: String(supported) }}
              >
                NOfTotal
              </Translate>
            </small>
          )}
        </>
      }
      add={text.add}
      onAdd={isPillars ? createPillarOfSanity : createSourceOfStability}
      none={text.none}
      isEmpty={supports.length === 0}
      // (test,) lost, delete
      actionCount={offersTest ? 3 : 2}
    >
      {supports.map((support) => (
        <SupportRow
          key={support.id}
          support={support}
          offersTest={offersTest}
        />
      ))}
    </PsycheSection>
  );
});

SupportsSection.displayName = "SupportsSection";
