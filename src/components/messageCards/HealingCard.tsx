import type { ReactNode } from "react";
import { useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { systemLogger } from "../../functions/utilities";
import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import {
  describeHealingProblem,
  undoHealing,
} from "../../module/healing/healing";
import type { HealingMessage } from "../../module/healing/HealingMessageModel";
import type { AbilityItem } from "../../module/items/exports";
import { canUser } from "../../module/permissions";
import { css, cx } from "../../styled-system/css";
import { clickable } from "../clickable";
import { nativeStatus } from "../native/nativeStatus";
import { Translate } from "../Translate";
import { useAbilityCardHeader } from "./useAbilityCardHeader";

type HealingCardProps = {
  msg: HealingMessage;
  /** plain data, as it was when the card was rendered */
  healing: HealingMessage["system"];
  ability: AbilityItem | undefined;
  /** null if they're gone */
  patient: Actor.Implementation | null;
  isGM: boolean;
};

/**
 * Someone spending points to heal (or stabilise, or calm) someone: see
 * `module/healing`. The GM can undo it.
 */
export const HealingCard = ({
  msg,
  healing,
  ability,
  patient,
  isGM,
}: HealingCardProps) => {
  const { header, openSheet } = useAbilityCardHeader(ability);
  // plain text if it's gone (Foundry gives every <a> a pointer)
  const AbilityName = openSheet ? "a" : "span";
  // how many points they have is theirs (and the GM's) to know
  const canSeePool = useActorSnapshot(
    patient,
    (snapshot) => snapshot !== null && canUser(patient, "OBSERVER"),
  );
  const [busy, setBusy] = useState(false);

  const {
    status,
    kind,
    isHealth,
    spend,
    restored,
    problem,
    patientName,
    poolName,
  } = healing;
  const values = { PatientName: patientName, PoolName: poolName };

  const onUndo = () => {
    setBusy(true);
    undoHealing(msg)
      .catch((error: unknown) => {
        systemLogger.error("Failed to undo healing", error);
        ui.notifications?.error(getTranslated("HealingFailed", values));
      })
      .finally(() => setBusy(false));
  };

  let outcome: ReactNode = null;
  if (status === "pending") {
    outcome = <Translate values={values}>HealingPending</Translate>;
  } else if (problem !== null) {
    outcome = describeHealingProblem(problem, {
      ...values,
      AbilityName: healing.abilityName,
    });
  } else if (kind === "steady") {
    outcome = (
      <Translate values={values}>
        {isHealth ? "HealingStabilised" : "HealingLucid"}
      </Translate>
    );
  } else if (restored !== null) {
    outcome = (
      <>
        <Translate
          values={{ ...values, N: String(restored.after - restored.before) }}
        >
          HealingRestored
        </Translate>
        {canSeePool && (
          <>
            {" "}
            <span className={css({ whiteSpace: "nowrap" })}>
              {`(${restored.before} → ${restored.after})`}
            </span>
          </>
        )}
      </>
    );
  }

  return (
    <div
      className={cx(
        "dice-roll",
        css({
          display: "grid",
          gridTemplateColumns: "max-content 1fr",
          gridTemplateAreas: '"image headline" "image body"',
          alignItems: "center",
        }),
      )}
      data-testid="healing-card"
    >
      <div
        className={css({
          height: "4em",
          width: "4em",
          gridArea: "image",
          backgroundSize: "cover",
          backgroundRepeat: "no-repeat",
          backgroundPosition: "center",
          transform: "scale(0.9) rotate(-5deg)",
          boxShadow: "[0 0 0.5em black]",
          marginRight: "1em",
          alignSelf: "start",
        })}
        style={{ backgroundImage: `url(${header?.img ?? healing.abilityImg})` }}
      />
      <b className={css({ gridArea: "headline" })}>
        <AbilityName {...clickable(openSheet)}>
          {healing.abilityName}
        </AbilityName>
        {" → "}
        {patientName}
      </b>
      <div className={css({ gridArea: "body" })}>
        {status !== "refused" && (
          <div data-testid="healing-spend">
            <Translate>Spent</Translate> {spend}
          </div>
        )}
        <div
          data-testid="healing-outcome"
          className={cx(
            status === "done" && nativeStatus({ tone: "success" }),
            status === "undone" && css({ textDecoration: "line-through" }),
          )}
        >
          {outcome}
        </div>
        {status === "undone" && <Translate>Undone</Translate>}
        {status === "done" && isGM && (
          <button
            type="button"
            disabled={busy}
            onClick={onUndo}
            className={css({ marginTop: "0.3em" })}
          >
            <i className="fas fa-undo" /> <Translate>Undo</Translate>
          </button>
        )}
      </div>
    </div>
  );
};

HealingCard.displayName = "HealingCard";
