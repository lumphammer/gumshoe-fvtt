import { useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { systemLogger } from "../../functions/utilities";
import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import { useSettings } from "../../hooks/useSettings";
import { isPCActor } from "../../module/actors/pc";
import type { PillarLossMessage } from "../../module/pillars/PillarLossMessageModel";
import {
  canActOnPillarLoss,
  getRemainingLosses,
  getTestsOwed,
  editPillarLoss,
  smashedTestLoss,
} from "../../module/pillars/pillarLoss";
import { getSupportsIn } from "../../module/actors/pcDerived";
import * as constants from "../../constants";
import { getTraumaTypesFrom } from "../../module/stability/settings";
import { css } from "../../styled-system/css";
import { AbilityRollPanel } from "../characters/AbilityRollPanel";
import { RollPopover } from "../characters/RollPopover";
import { Translate } from "../Translate";
import { CardFrame } from "./CardFrame";

type PillarLossCardProps = {
  msg: PillarLossMessage;
  /** plain data, as it was when the card was rendered */
  loss: PillarLossMessage["system"];
  /** null if they're gone */
  actor: Actor.Implementation | null;
};

/**
 * Sanity's rating has dropped below a multiple of 3, so a Pillar of Sanity has
 * to go: which crumbles, or is smashed (Trail of Cthulhu 2e, PG pp. 110–111). See `module/pillars`.
 */
export const PillarLossCard = ({ msg, loss, actor }: PillarLossCardProps) => {
  const { standing, canAct } = useActorSnapshot(actor, (snapshot) => ({
    // the live ones, which may have changed since the card was posted
    standing: getSupportsIn(snapshot?.items ?? [], constants.pillarOfSanity)
      .filter(({ system }) => !system.isLost)
      .map(({ _id, name }) => ({ id: _id ?? "", name })),
    // (who owns them can change, so it's worked out here)
    canAct: snapshot !== null && canActOnPillarLoss(msg),
  }));
  const [busy, setBusy] = useState(false);
  const remaining = getRemainingLosses(msg);
  const testsOwed = getTestsOwed(msg);
  const stability = isPCActor(actor)
    ? actor.system.getStabilityAbility()
    : undefined;

  const onLose = (pillarId: string, smashed: boolean) => {
    setBusy(true);
    editPillarLoss(msg, { kind: "lose", pillarId, smashed })
      .catch((error: unknown) => {
        systemLogger.error("Failed to lose one", error);
        ui.notifications?.error(getTranslated("PillarLossFailed"));
      })
      .finally(() => setBusy(false));
  };

  // the test's against trauma: without any, it's made by hand
  const canTestTrauma = useSettings((s) => getTraumaTypesFrom(s).length > 0);
  const recordTest = () => {
    editPillarLoss(msg, { kind: "testMade" }).catch((error: unknown) => {
      systemLogger.error("Failed to record a test", error);
    });
  };
  const testLabel = getTranslated("StabilityTestN", {
    Loss: String(smashedTestLoss),
  });

  return (
    <CardFrame
      testId="pillar-loss-card"
      imageUrl={loss.img}
      headline={loss.actorName}
    >
      <div>
        {loss.abilityName} {loss.before} → {loss.after}
      </div>
      <div data-testid="pillar-loss-remaining">
        <Translate values={{ Count: String(remaining) }}>
          PillarsToLose
        </Translate>
      </div>
      {loss.lost.map(({ id, name, smashed }) => (
        <div
          key={id}
          data-testid="pillar-lost"
          className={css({ textDecoration: "line-through" })}
        >
          {name}: <Translate>{smashed ? "WasSmashed" : "Crumbled"}</Translate>
        </div>
      ))}
      {remaining > 0 &&
        canAct &&
        standing.map(({ id, name }) => (
          <div
            key={id}
            className={css({
              display: "flex",
              flexWrap: "wrap",
              gap: "0.25em",
              alignItems: "center",
              marginTop: "0.25em",
            })}
          >
            {/* the buttons go under it when it's long */}
            <span
              className={css({
                flex: "[1 1 8em]",
                overflowWrap: "normal",
                wordBreak: "normal",
              })}
            >
              {name}
            </span>
            <span className={css({ display: "flex", gap: "0.25em" })}>
              <button
                type="button"
                disabled={busy}
                aria-label={`${name}: ${getTranslated("Crumbles")}`}
                onClick={() => onLose(id, false)}
              >
                <Translate>Crumbles</Translate>
              </button>
              <button
                type="button"
                disabled={busy}
                aria-label={`${name}: ${getTranslated("Smashed")}`}
                title={getTranslated("SmashedHint")}
                onClick={() => onLose(id, true)}
              >
                <Translate>Smashed</Translate>
              </button>
            </span>
          </div>
        ))}
      {testsOwed > 0 && canAct && stability !== undefined && canTestTrauma && (
        <div className={css({ marginTop: "0.3em" })}>
          <RollPopover
            trigger={testLabel}
            triggerProps={{
              className: css({ width: "100%" }),
            }}
            label={testLabel}
          >
            {(close) => (
              <AbilityRollPanel
                ability={stability}
                onClose={close}
                initialPotentialLoss={smashedTestLoss}
                onTraumaTest={recordTest}
              />
            )}
          </RollPopover>
        </div>
      )}
      {testsOwed > 0 && canAct && !canTestTrauma && (
        <div
          data-testid="pillar-loss-test-by-hand"
          className={css({ marginTop: "0.3em" })}
        >
          <Translate values={{ Loss: String(smashedTestLoss) }}>
            MakeStabilityTestByHand
          </Translate>{" "}
          <button type="button" onClick={recordTest}>
            <Translate>ItsMade</Translate>
          </button>
        </div>
      )}
    </CardFrame>
  );
};

PillarLossCard.displayName = "PillarLossCard";
