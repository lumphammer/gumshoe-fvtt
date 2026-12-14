import { createDirection, Router } from "@lumphammer/minirouter";
import { memo, useCallback, useRef, useState } from "react";

import { confirmADoodleDo } from "../../functions/confirmADoodleDo";
import { getTranslated } from "../../functions/getTranslated";
import { sortEntitiesByName } from "../../functions/utilities";
import * as c from "../../constants";
import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import { useActorSheetContext } from "../../hooks/useSheetContexts";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import { assertPCActor } from "../../module/actors/pc";
import { absoluteCover } from "../absoluteCover";
import { ToolbarButton } from "../inputs/Button";
import { ArrowLink } from "../nestedPanels/ArrowLink";
import { SlideInNestedPanelRoute } from "../nestedPanels/SlideInNestedPanelRoute";
import { CardsAreaSettingsSheet } from "./CardsAreaSettings";
import { CategorizedCardArray } from "./CategorizedCardArray";
import { CardsAreaSettingsContext } from "./contexts";
import type { CardLayoutView } from "./functions";
import type { CardsAreaSettings } from "./types";
import { UncategorizedCardArray } from "./UncategorizedCardArray";
import { css, cx } from "../../styled-system/css";
import { UnderPanels } from "../nestedPanels/UnderPanels";

const settingsDirection = createDirection("settings");

/**
 * The PC's cards. Reads the actor through a snapshot, selecting what decides
 * the layout and the categories' counts (each card's name, whether it's
 * active, and its categories), and the tab's own settings. Each card reads
 * its own data (`CardArrayCard`), and the lists read the categories.
 */
export const CardsArea = memo(function CardsArea() {
  const { actor } = useActorSheetContext();
  assertPCActor(actor);
  const { allCards, savedSettings } = useActorSnapshot(actor, (snapshot) => ({
    allCards: snapshot.items
      .filter((item) => item.type === c.card)
      .map((item): CardLayoutView => ({
        id: item._id ?? "",
        name: item.name,
        system: {
          active: item.system.active,
          cardCategoryMemberships: item.system.cardCategoryMemberships,
        },
      })),
    savedSettings: snapshot.system.cardsAreaSettings,
  }));
  const methods = useSystemMethods(actor);

  // settings changed here but not saved yet, shown instead of the actor's
  // until every save in flight has finished, so an earlier change's save
  // arriving can't undo a later one
  const [pending, setPending] = useState<{
    settings: CardsAreaSettings;
    inFlight: number;
  } | null>(null);
  const cardsAreaSettings = pending?.settings ?? savedSettings;

  const updateCardsAreaSettings = useCallback(
    (update: Partial<CardsAreaSettings>) => {
      const newSettings = { ...cardsAreaSettings, ...update };
      setPending((p) => ({
        settings: newSettings,
        inFlight: (p?.inFlight ?? 0) + 1,
      }));
      // the update has been applied here by the time it settles; if it
      // failed, the actor's settings are the ones to show
      void methods.setCardsAreaSettings(newSettings).finally(() => {
        setPending((p) =>
          p === null || p.inFlight <= 1
            ? null
            : { ...p, inFlight: p.inFlight - 1 },
        );
      });
    },
    [cardsAreaSettings, methods],
  );

  const handleClickCreateCard = useCallback(() => {
    void methods.createCard();
  }, [methods]);

  const handleClickEndScenario = useCallback(async () => {
    const cardsCount = actor.system.getNonContinuityCards().length;
    const yes = await confirmADoodleDo({
      message: "EndScenarioDiscardCountNonContinuityCards",
      confirmText: "EndScenario",
      cancelText: "Cancel",
      confirmIconClass: "fa-fire",
      resolveFalseOnCancel: true,
      values: {
        ActorName: actor.name ?? "",
        Count: cardsCount.toString(),
      },
    });
    if (yes) {
      void methods.endScenario();
    }
  }, [actor, methods]);

  let cards =
    cardsAreaSettings.sortOrder === "atoz" ||
    cardsAreaSettings.sortOrder === "ztoa"
      ? sortEntitiesByName(allCards)
      : [...allCards];

  if (
    cardsAreaSettings.sortOrder === "newest" ||
    cardsAreaSettings.sortOrder === "ztoa"
  ) {
    cards = cards.reverse();
  }

  const containerRef = useRef<HTMLDivElement>(null);

  return (
    <CardsAreaSettingsContext.Provider value={cardsAreaSettings}>
      <Router>
        <UnderPanels>
          <div
            className={css({
              ...absoluteCover,
              display: "flex",
              flexDirection: "column",
              padding: "0.5em",
            })}
          >
            <div
              className={css({
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "end",
                flexDirection: "row",
                flexBasis: "",
                gap: "0.5em",
              })}
            >
              <ToolbarButton onClick={handleClickCreateCard}>
                {getTranslated("Create card")}
              </ToolbarButton>
              <ToolbarButton onClick={handleClickEndScenario}>
                {getTranslated("End scenario")}
              </ToolbarButton>
              <div className={css({ flex: "[1]" })} />
              <ArrowLink to={settingsDirection()}>Settings</ArrowLink>
            </div>
            <div
              className={cx(
                "container-ref-haver",
                css({
                  flex: "[1]",
                  overflow: "auto",
                }),
              )}
              ref={containerRef}
            >
              {cardsAreaSettings.category === "categorized" ? (
                <CategorizedCardArray cards={cards} />
              ) : (
                <UncategorizedCardArray cards={cards} />
              )}
            </div>
          </div>
        </UnderPanels>
        <SlideInNestedPanelRoute
          margin={"10em"}
          direction={settingsDirection}
          className={css({ display: "flex", flexDirection: "column" })}
          closeOnClickOutside
        >
          <CardsAreaSettingsSheet
            settings={cardsAreaSettings}
            onChangeSettings={updateCardsAreaSettings}
          />
        </SlideInNestedPanelRoute>
      </Router>
    </CardsAreaSettingsContext.Provider>
  );
});
//
