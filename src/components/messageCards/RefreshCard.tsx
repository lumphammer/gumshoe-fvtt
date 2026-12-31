import { useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { systemLogger } from "../../functions/utilities";
import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import { canUser } from "../../module/permissions";
import { canUndoRefresh, undoRefresh } from "../../module/refreshes/refreshes";
import type { RefreshMessage } from "../../module/refreshes/RefreshMessageModel";
import { css, cx } from "../../styled-system/css";
import { nativeStatus } from "../native/nativeStatus";
import { signed } from "../../functions/signed";
import { Translate } from "../Translate";
import { CardFrame } from "./CardFrame";
import { DieFace } from "./DiceTerms";

type RefreshCardProps = {
  msg: RefreshMessage;
  /** plain data, as it was when the card was rendered */
  refresh: RefreshMessage["system"];
  /** null if they're gone */
  actor: Actor.Implementation | null;
};

/**
 * Someone getting some points back, a few at a time or in a safe haven: see
 * `module/refreshes`
 */
export const RefreshCard = ({ msg, refresh, actor }: RefreshCardProps) => {
  // how many points they have is theirs (and the GM's) to know
  const { canSeePools, canUndo } = useActorSnapshot(actor, (snapshot) => ({
    canSeePools: snapshot !== null && canUser(actor, "OBSERVER"),
    // (who owns them can change, so it's worked out here)
    canUndo: snapshot !== null && canUndoRefresh(msg),
  }));
  const [busy, setBusy] = useState(false);
  const { status, kind, actorName, img, reason, die, abilities } = refresh;

  const onUndo = () => {
    setBusy(true);
    undoRefresh(msg)
      .catch((error: unknown) => {
        systemLogger.error("Failed to undo a refresh", error);
        ui.notifications?.error(getTranslated("RefreshFailed"));
      })
      .finally(() => setBusy(false));
  };

  return (
    <CardFrame testId="refresh-card" imageUrl={img} headline={actorName}>
      <div>
        {kind === "haven" ? (
          <Translate>RefreshedInHaven</Translate>
        ) : (
          reason || (
            <Translate>
              {kind === "full" ? "Full Refresh" : "Points regained"}
            </Translate>
          )
        )}
      </div>
      {die !== null && (
        <div data-testid="refresh-die">
          <DieFace value={die} />
        </div>
      )}
      <div
        data-testid="refreshed-pools"
        className={cx(
          status !== "done" && css({ textDecoration: "line-through" }),
        )}
      >
        {abilities.map(({ id, name, before, after }) => (
          <div
            key={id}
            className={cx(
              status === "done" &&
                after !== before &&
                nativeStatus({ tone: after < before ? "danger" : "success" }),
            )}
          >
            {name} {signed(after - before)}
            {canSeePools && ` (${before} → ${after})`}
          </div>
        ))}
      </div>
      {status === "undone" && <Translate>Undone</Translate>}
      {canUndo && (
        <button
          type="button"
          disabled={busy}
          onClick={onUndo}
          title={getTranslated(kind === "haven" ? "UndoHavenTooltip" : "Undo")}
          className={css({ marginTop: "0.3em" })}
        >
          <i className="fas fa-undo" /> <Translate>Undo</Translate>
        </button>
      )}
    </CardFrame>
  );
};

RefreshCard.displayName = "RefreshCard";
