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
import { css, cx } from "../../styled-system/css";
import { tableHeader } from "../../styled-system/recipes";
import { Button } from "../inputs/Button";
import { Translate } from "../Translate";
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
    <section data-testid={isPillars ? "pillars" : "sources"}>
      <div
        className={css({
          display: "flex",
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "0.5em",
        })}
      >
        <h2 className={css({ flex: "[1]", "&&": { margin: 0 } })}>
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
        </h2>
        <Button
          className={css({ flexBasis: "max-content" })}
          onClick={isPillars ? createPillarOfSanity : createSourceOfStability}
        >
          <i className="fa fa-plus" />
          <Translate>{text.add}</Translate>
        </Button>
      </div>

      {supports.length === 0 ? (
        <i className={css({ display: "block", fontSize: "1.2em" })}>
          <Translate>{text.none}</Translate>
        </i>
      ) : (
        <div
          className={css({
            marginTop: "0.5em",
            display: "grid",
            gridAutoRows: "min-content",
            columnGap: "0.5em",
          })}
          style={{
            // name, (test,) lost, delete
            gridTemplateColumns: `minmax(0, 1fr) repeat(${offersTest ? 3 : 2}, max-content)`,
          }}
        >
          <div
            className={cx(
              tableHeader(),
              css({ gridColumn: "1/-1", "& > *": { paddingInline: "0.25em" } }),
            )}
          >
            <div>
              <Translate>Name</Translate>
            </div>
          </div>
          {supports.map((support) => (
            <SupportRow
              key={support.id}
              support={support}
              offersTest={offersTest}
            />
          ))}
        </div>
      )}
    </section>
  );
});

SupportsSection.displayName = "SupportsSection";
