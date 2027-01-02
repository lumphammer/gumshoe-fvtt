import { Router } from "@lumphammer/minirouter";
import { memo } from "react";

import * as constants from "../../constants";
import { useSettings } from "../../hooks/useSettings";
import { useActorSheetContext } from "../../hooks/useSheetContexts";
import { assertPCActor } from "../../module/actors/pc";
import {
  areBondsOn,
  areDisordersOn,
  arePillarsOn,
  areSourcesOn,
  getAdaptableTraumaTypesFrom,
} from "../../module/stability/settings";
import { css } from "../../styled-system/css";
import { absoluteCover } from "../absoluteCover";
import { AdaptationTracker } from "../bonds/AdaptationTracker";
import { BondsSection } from "../bonds/BondsSection";
import { crisis, establish } from "../bonds/directions";
import { EstablishBondPanel } from "../bonds/EstablishBondPanel";
import { NestedTeamCrisisPanel } from "../bonds/NestedTeamCrisisPanel";
import { SlideInNestedPanelRoute } from "../nestedPanels/SlideInNestedPanelRoute";
import { UnderPanels } from "../nestedPanels/UnderPanels";
import { DisordersSection } from "./DisordersSection";
import { SupportsSection } from "./SupportsSection";

/**
 * The Psyche tab on the PC sheet: what holds the character's mind together,
 * and what's happened to it. Each part has its own setting (see
 * `isPsycheTabOn`).
 */
export const PsycheArea = memo(function PsycheArea() {
  const { actor } = useActorSheetContext();
  assertPCActor(actor);
  const show = useSettings((s) => ({
    bonds: areBondsOn(s),
    adaptations: getAdaptableTraumaTypesFrom(s).length > 0,
    pillars: arePillarsOn(s),
    sources: areSourcesOn(s),
    disorders: areDisordersOn(s),
  }));

  return (
    <Router>
      <UnderPanels>
        <div
          data-testid="psyche-area"
          className={css({
            ...absoluteCover,
            overflow: "auto",
            padding: "0.5em",
            display: "flex",
            flexDirection: "column",
            gap: "1.5em",
          })}
        >
          {show.bonds && <BondsSection actor={actor} />}
          {show.adaptations && <AdaptationTracker actor={actor} />}
          {show.pillars && (
            <SupportsSection actor={actor} type={constants.pillarOfSanity} />
          )}
          {show.sources && (
            <SupportsSection actor={actor} type={constants.sourceOfStability} />
          )}
          {show.disorders && <DisordersSection actor={actor} />}
        </div>
      </UnderPanels>
      <SlideInNestedPanelRoute direction={establish}>
        <EstablishBondPanel actor={actor} />
      </SlideInNestedPanelRoute>
      <SlideInNestedPanelRoute direction={crisis}>
        <NestedTeamCrisisPanel actor={actor} />
      </SlideInNestedPanelRoute>
    </Router>
  );
});

PsycheArea.displayName = "PsycheArea";
