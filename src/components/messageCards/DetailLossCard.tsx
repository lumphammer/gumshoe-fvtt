import { useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { systemLogger } from "../../functions/utilities";
import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import { useSettings } from "../../hooks/useSettings";
import { isPCActor } from "../../module/actors/pc";
import type { DetailLossMessage } from "../../module/pillars/DetailLossMessageModel";
import {
  canActOnDetailLoss,
  getRemainingLosses,
  getTestsOwed,
  editDetailLoss,
  smashedTestLoss,
} from "../../module/pillars/detailLoss";
import type { SupportEntry } from "../../module/pillars/rules";
import { getStandingEntries } from "../../module/pillars/rules";
import { getTraumaTypesFrom } from "../../module/stability/settings";
import { css } from "../../styled-system/css";
import { AbilityRollPanel } from "../characters/AbilityRollPanel";
import { RollPopover } from "../characters/RollPopover";
import { Translate } from "../Translate";
import { CardFrame } from "./CardFrame";

type DetailLossCardProps = {
  msg: DetailLossMessage;
  /** plain data, as it was when the card was rendered */
  loss: DetailLossMessage["system"];
  /** null if they're gone */
  actor: Actor.Implementation | null;
};

/**
 * A rating has dropped below a multiple of 3, so some of what it supports has
 * to go: which crumbles, and which is smashed (Pillars of Sanity: Trail of
 * Cthulhu 2e, PG pp. 110–111). See `module/pillars`.
 */
export const DetailLossCard = ({ msg, loss, actor }: DetailLossCardProps) => {
  const { standing, canAct } = useActorSnapshot(actor, (snapshot) => ({
    // the live ones, which may have changed since the card was posted
    standing: getStandingEntries(
      (
        snapshot?.items.find((item) => item._id === loss.abilityId)?.system as
          | { supports?: { entries?: readonly SupportEntry[] } }
          | undefined
      )?.supports?.entries ?? [],
    ).map(({ id, name }) => ({ id, name })),
    // (who owns them can change, so it's worked out here)
    canAct: snapshot !== null && canActOnDetailLoss(msg),
  }));
  const [busy, setBusy] = useState(false);
  const remaining = getRemainingLosses(msg);
  const testsOwed = getTestsOwed(msg);
  const stability = isPCActor(actor)
    ? actor.system.getStabilityAbility()
    : undefined;

  const onLose = (entryId: string, smashed: boolean) => {
    setBusy(true);
    editDetailLoss(msg, { kind: "lose", entryId, smashed })
      .catch((error: unknown) => {
        systemLogger.error("Failed to lose one", error);
        ui.notifications?.error(getTranslated("DetailLossFailed"));
      })
      .finally(() => setBusy(false));
  };

  // the test's against trauma: without any, it's made by hand
  const canTestTrauma = useSettings((s) => getTraumaTypesFrom(s).length > 0);
  const recordTest = () => {
    editDetailLoss(msg, { kind: "testMade" }).catch((error: unknown) => {
      systemLogger.error("Failed to record a test", error);
    });
  };
  const testLabel = getTranslated("StabilityTestN", {
    Loss: String(smashedTestLoss),
  });

  return (
    <CardFrame
      testId="detail-loss-card"
      imageUrl={loss.img}
      headline={loss.actorName}
    >
      <div>
        {loss.abilityName} {loss.before} → {loss.after}
      </div>
      <div data-testid="detail-loss-remaining">
        <Translate
          values={{ DetailName: loss.label, Count: String(remaining) }}
        >
          DetailNameToLose
        </Translate>
      </div>
      {loss.lost.map(({ id, name, smashed }) => (
        <div
          key={id}
          data-testid="detail-lost"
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
          data-testid="detail-loss-test-by-hand"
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

DetailLossCard.displayName = "DetailLossCard";
