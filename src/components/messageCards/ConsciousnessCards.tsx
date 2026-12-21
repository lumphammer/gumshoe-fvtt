import type { PropsWithChildren, ReactNode } from "react";
import { useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { systemLogger } from "../../functions/utilities";
import { useActorAndSettings } from "../../hooks/useActorSnapshot";
import type { PCActor } from "../../module/actors/pc";
import { getHealthIn } from "../../module/actors/pcDerived";
import { makeConsciousnessTest } from "../../module/consciousness/consciousnessTest";
import type {
  ConsciousnessCall,
  ConsciousnessTestRecord,
} from "../../module/consciousness/rules";
import {
  canTestConsciousness,
  getConsciousnessDifficulty,
  getMaxStrain,
} from "../../module/consciousness/rules";
import { canUser } from "../../module/permissions";
import { css, cx } from "../../styled-system/css";
import { NativeButton } from "../native/NativeButton";
import { nativeStatus } from "../native/nativeStatus";
import { Translate } from "../Translate";
import { DieFace } from "./DiceTerms";

const CardLayout = ({
  imageUrl,
  headline,
  isRoll = false,
  testId,
  children,
}: PropsWithChildren<{
  imageUrl: string | null;
  headline: ReactNode;
  isRoll?: boolean;
  testId: string;
}>) => (
  <div
    data-testid={testId}
    className={cx(
      isRoll && "dice-roll",
      css({
        display: "grid",
        gridTemplateColumns: "max-content 1fr",
        gridTemplateAreas: '"image headline" "image body"',
        alignItems: "center",
      }),
    )}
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
      style={{ backgroundImage: imageUrl ? `url(${imageUrl})` : undefined }}
    />
    <b className={css({ gridArea: "headline" })}>{headline}</b>
    <div className={css({ gridArea: "body" })}>{children}</div>
  </div>
);

type ConsciousnessCallCardProps = {
  call: ConsciousnessCall;
  /** null if they're gone */
  actor: PCActor | null;
  imageUrl: string | null;
};

/**
 * A PC has to test to stay conscious: whoever plays them picks how much to
 * strain, and rolls. The Difficulty follows their Health until then.
 */
export const ConsciousnessCallCard = ({
  call,
  actor,
  imageUrl,
}: ConsciousnessCallCardProps) => {
  const { isPending, health, isOwner } = useActorAndSettings(
    actor,
    (snapshot, s) => ({
      isPending:
        s.useConsciousnessTests &&
        snapshot?.system.consciousnessTestId === call.testId,
      health: snapshot ? getHealthIn(snapshot) : null,
      isOwner: snapshot !== null && canUser(actor, "OWNER"),
    }),
  );
  const [chosenStrain, setChosenStrain] = useState(0);
  const [busy, setBusy] = useState(false);

  const headline = (
    <Translate values={{ ActorName: call.actorName }}>
      ActorNameConsciousnessTest
    </Translate>
  );
  if (!isPending || health === null || !canTestConsciousness(health)) {
    return (
      <CardLayout
        testId="consciousness-call-card"
        imageUrl={imageUrl}
        headline={headline}
      >
        <Translate>Made, or no longer needed</Translate>
      </CardLayout>
    );
  }

  const maxStrain = getMaxStrain(health);
  const strain = Math.min(chosenStrain, maxStrain);
  const onRoll = () => {
    if (actor === null) return;
    setBusy(true);
    makeConsciousnessTest(actor, call.testId, strain)
      .catch((error: unknown) => {
        systemLogger.error("Failed to make a consciousness test", error);
        ui.notifications?.error(
          getTranslated("ConsciousnessTestFailed", {
            ActorName: call.actorName,
          }),
        );
      })
      .finally(() => setBusy(false));
  };

  return (
    <CardLayout
      testId="consciousness-call-card"
      imageUrl={imageUrl}
      headline={headline}
    >
      <div>
        <Translate>Health</Translate> {health}{" "}
        <Translate
          values={{ Difficulty: String(getConsciousnessDifficulty(health)) }}
        >
          DifficultyN
        </Translate>
      </div>
      {isOwner && (
        <div
          className={css({
            display: "flex",
            flexDirection: "column",
            gap: "0.25em",
            marginTop: "0.25em",
          })}
        >
          {maxStrain > 0 && (
            <label>
              <Translate>Strain to stay conscious</Translate>
              <select
                value={strain}
                disabled={busy}
                onChange={(e) => setChosenStrain(Number(e.currentTarget.value))}
              >
                {Array.from({ length: maxStrain + 1 }, (_, i) => (
                  <option key={i} value={i}>
                    {i === 0
                      ? getTranslated("Don't strain")
                      : getTranslated("StrainBonus", {
                          Bonus: String(i),
                          Health: String(health - i),
                        })}
                  </option>
                ))}
              </select>
            </label>
          )}
          <NativeButton disabled={busy} onClick={onRoll}>
            <i className="fas fa-dice" /> <Translate>Make the test</Translate>
          </NativeButton>
        </div>
      )}
    </CardLayout>
  );
};

ConsciousnessCallCard.displayName = "ConsciousnessCallCard";

/** The chat card for a consciousness test once it's made: just the record */
export const ConsciousnessTestCard = ({
  record,
  imageUrl,
}: {
  record: ConsciousnessTestRecord;
  imageUrl: string | null;
}) => (
  <CardLayout
    testId="consciousness-test-card"
    imageUrl={imageUrl}
    headline={<Translate>Consciousness test</Translate>}
    isRoll
  >
    <div>
      <DieFace value={record.die} />
      {record.strain > 0 && ` + ${record.strain}`}
      {" = "}
      <b>{record.die + record.strain}</b>{" "}
      <Translate values={{ Difficulty: String(record.difficulty) }}>
        DifficultyN
      </Translate>
    </div>
    <div
      data-testid="consciousness-outcome"
      className={cx(
        nativeStatus({ tone: record.succeeded ? "success" : "danger" }),
        css({ fontWeight: "bold", fontSize: "1.2em", margin: "0.25em 0" }),
      )}
    >
      {record.succeeded ? (
        <Translate>Stays conscious</Translate>
      ) : (
        <Translate>Falls unconscious</Translate>
      )}
    </div>
    {record.strain > 0 && (
      <div data-testid="consciousness-strain">
        <Translate>Strained</Translate>
        {`. ${record.healthName}: ${record.healthBefore} → ${record.healthAfter}`}
      </div>
    )}
  </CardLayout>
);

ConsciousnessTestCard.displayName = "ConsciousnessTestCard";
