import { useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { systemLogger } from "../../functions/utilities";
import { useActorAndSettings } from "../../hooks/useActorSnapshot";
import { useSnapshotSelector } from "../../hooks/useSnapshot";
import type { PCActor } from "../../module/actors/pc";
import { refreshInHaven } from "../../module/refreshes/refreshes";
import { getHavenOptionsIn } from "../../module/refreshes/rules";
import { getHavenTimesStore } from "../../module/snapshots/gameStores";
import { css } from "../../styled-system/css";
import { Callout } from "../Callout";
import { Button } from "../inputs/Button";
import { Checkbox } from "../inputs/Checkbox";
import { GridField } from "../inputs/GridField";
import { InputGrid } from "../inputs/InputGrid";
import { Panel } from "../Panel";
import { Translate } from "../Translate";

type SafeHavenPanelProps = {
  actor: PCActor;
  onDone: () => void;
};

/**
 * Pick a few General abilities to refresh in a safe haven (see
 * `module/refreshes`). It can't tell when a session starts, so it only says
 * when they last did it.
 */
export const SafeHavenPanel = ({ actor, onDone }: SafeHavenPanelProps) => {
  const { options, max } = useActorAndSettings(actor, (pc, settings) => ({
    options: getHavenOptionsIn(pc, settings),
    max: settings.havenRefreshCount,
  }));
  const actorUuid = actor.uuid ?? "";
  const lastTime = useSnapshotSelector(
    getHavenTimesStore(),
    (times) => times[actorUuid] ?? null,
  );
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [busy, setBusy] = useState(false);

  // one may have been refreshed some other way since it was picked
  const chosen = picked
    .filter((id) => options.some((option) => option.id === id))
    .slice(0, max);

  const toggle = (id: string, checked: boolean) =>
    setPicked(
      checked
        ? chosen.length < max
          ? [...chosen, id]
          : chosen
        : chosen.filter((other) => other !== id),
    );

  const onRefresh = () => {
    setBusy(true);
    refreshInHaven(actor, chosen)
      .then(onDone)
      .catch((error: unknown) => {
        systemLogger.error("Failed to refresh in a safe haven", error);
        ui.notifications?.error(getTranslated("RefreshFailed"));
      })
      .finally(() => setBusy(false));
  };

  return (
    <Panel
      data-testid="safe-haven-panel"
      className={css({ marginBottom: "0.5em" })}
    >
      <p className={css({ marginTop: 0 })}>
        <Translate values={{ Max: String(max) }}>SafeHavenHint</Translate>
      </p>
      {lastTime !== null && (
        <Callout tone="info" className={css({ marginBlock: "0.5em" })}>
          <Translate
            values={{ Ago: foundry.utils.timeSince(new Date(lastTime)) }}
          >
            SafeHavenLastUsed
          </Translate>
        </Callout>
      )}
      {options.length === 0 ? (
        <i>
          <Translate>NothingToRefresh</Translate>
        </i>
      ) : (
        <InputGrid>
          {options.map(({ id, name, before, after }) => (
            <GridField key={id} label={name} noTranslate>
              <div
                className={css({
                  display: "flex",
                  gap: "0.5em",
                  alignItems: "center",
                })}
              >
                <Checkbox
                  checked={chosen.includes(id)}
                  onChange={(checked) => toggle(id, checked)}
                />
                {/* level with the box, which sits low on its line */}
                <span className={css({ paddingTop: "0.25em" })}>
                  {before} → {after}
                </span>
              </div>
            </GridField>
          ))}
        </InputGrid>
      )}
      <div
        className={css({
          display: "flex",
          gap: "0.5em",
          marginTop: "0.5em",
        })}
      >
        <Button onClick={onDone}>
          <Translate>Cancel</Translate>
        </Button>
        <Button onClick={onRefresh} disabled={busy || chosen.length === 0}>
          <Translate values={{ N: String(chosen.length), Max: String(max) }}>
            RefreshNOfMax
          </Translate>
        </Button>
      </div>
    </Panel>
  );
};

SafeHavenPanel.displayName = "SafeHavenPanel";
