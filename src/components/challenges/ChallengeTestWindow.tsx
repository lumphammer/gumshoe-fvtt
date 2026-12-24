import { FoundryAppContext } from "@lumphammer/shared-fvtt-bits/src/FoundryAppContext";
import { useContext, useState } from "react";

import { useActorByUuid } from "../../hooks/useActorByUuid";
import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import { useActorTheme } from "../../hooks/useActorTheme";
import { usePlayableActors } from "../../hooks/usePlayableActors";
import type { TestChallenge } from "../../module/challenges/rules";
import { isAbilityAllowed } from "../../module/challenges/rules";
import { isAbilityItem } from "../../module/items/exports";
import {
  findGeneralAbility,
  getGeneralAbilityNamesIn,
} from "../../module/items/findGeneralAbility";
import { css } from "../../styled-system/css";
import { AbilityRollPanel } from "../characters/AbilityRollPanel";
import { CSSReset } from "../CSSReset";
import { GridField } from "../inputs/GridField";
import { inputGridClassName } from "../inputs/InputGrid";
import { Select } from "../inputs/Select";
import { Translate } from "../Translate";

/** What the window gives its content (see `ChallengeTestApp`) */
export type ChallengeTestWindowApp = {
  challenge: TestChallenge;
  challengeName: string;
  abilityNames: readonly string[];
  close: () => Promise<unknown>;
};

/** Who's testing towards a challenge, with what, and the test itself */
export const ChallengeTestWindow = () => {
  const app = useContext(
    FoundryAppContext,
  ) as unknown as ChallengeTestWindowApp;
  const { challenge, challengeName, abilityNames } = app;
  const actors = usePlayableActors();
  const [pickedActor, setPickedActor] = useState<string | null>(
    () => game.user?.character?.uuid ?? null,
  );
  const [pickedAbility, setPickedAbility] = useState<string | null>(null);
  const picked = actors.find(({ uuid }) => uuid === pickedActor) ?? actors[0];
  const actor = useActorByUuid(picked?.uuid ?? null);
  const theme = useActorTheme(actor);
  const abilities = useActorSnapshot(actor, (snapshot) =>
    getGeneralAbilityNamesIn(snapshot?.items ?? [])
      .filter((name) => isAbilityAllowed(abilityNames, name))
      .sort((a, b) => a.localeCompare(b, game.i18n?.lang)),
  );
  const abilityName =
    abilities.find((name) => name === pickedAbility) ?? abilities[0];
  const ability =
    abilityName === undefined
      ? undefined
      : findGeneralAbility(actor, abilityName);

  return (
    <CSSReset
      theme={theme}
      sheet="freeform"
      clearsTitlebar
      className={css({
        position: "absolute",
        inset: 0,
        overflow: "auto",
        padding: "1em",
        // below the full-frame layout's see-through titlebar, not as well
        // (`CSSReset`)
        paddingTop: "[max(1em, var(--inv-titlebar-clearance))]",
      })}
    >
      {/* some themes' windows don't show their title */}
      <h2 className={css({ overflowWrap: "anywhere" })}>{challengeName}</h2>
      <div className={inputGridClassName}>
        {actors.length > 1 && (
          <GridField label="WhosTesting">
            <Select
              value={picked?.uuid}
              onChange={(e) => setPickedActor(e.currentTarget.value)}
              className={css({ width: "100%" })}
            >
              {actors.map(({ uuid, name }) => (
                <option key={uuid} value={uuid}>
                  {name}
                </option>
              ))}
            </Select>
          </GridField>
        )}
        {abilities.length > 1 && (
          <GridField label="Ability">
            <Select
              value={abilityName}
              onChange={(e) => setPickedAbility(e.currentTarget.value)}
              className={css({ width: "100%" })}
            >
              {abilities.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Select>
          </GridField>
        )}
      </div>
      {isAbilityItem(ability) ? (
        <div className={css({ marginTop: "0.5em" })}>
          <AbilityRollPanel
            // someone else's spends mustn't carry over
            key={ability.uuid}
            ability={ability}
            onClose={() => void app.close()}
            challenge={challenge}
          />
        </div>
      ) : (
        <p>
          <Translate values={{ ActorName: picked?.name ?? "" }}>
            ActorNameHasNoSuitableAbility
          </Translate>
        </p>
      )}
    </CSSReset>
  );
};

ChallengeTestWindow.displayName = "ChallengeTestWindow";
