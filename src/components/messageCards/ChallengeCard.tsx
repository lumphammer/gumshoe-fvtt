import { useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { signed } from "../../functions/signed";
import { systemLogger } from "../../functions/utilities";
import { usePlayableActors } from "../../hooks/usePlayableActors";
import type { ChallengeMessage } from "../../module/challenges/ChallengeMessageModel";
import {
  adjustChallengeTotal,
  setChallengeEnded,
} from "../../module/challenges/challenges";
import { openChallengeTest } from "../../module/challenges/ChallengeTestApp";
import { getChallengeTotal, isOvercome } from "../../module/challenges/rules";
import { css, cx } from "../../styled-system/css";
import { nativeStatus } from "../native/nativeStatus";
import { Translate } from "../Translate";
import { CardFrame } from "./CardFrame";

const imageUrl =
  "icons/environment/wilderness/cave-entrance-mountain-blue.webp";

const rowClass = css({
  display: "flex",
  justifyContent: "space-between",
  gap: "0.5em",
});

type ChallengeCardProps = {
  msg: ChallengeMessage;
  /** plain data, as it was when the card was rendered */
  challenge: ChallengeMessage["system"];
  isGM: boolean;
  /** tests this user can't see the result of */
  secretTestIds: readonly string[];
};

/** A continuing challenge, and how it's going: see `module/challenges` */
export const ChallengeCard = ({
  msg,
  challenge,
  isGM,
  secretTestIds,
}: ChallengeCardProps) => {
  const {
    status,
    name,
    challengeDifficulty,
    testDifficulty,
    abilityNames,
    hidden,
    contributions,
    adjustment,
  } = challenge;
  const [busy, setBusy] = useState(false);
  const [change, setChange] = useState("");
  const canTest = usePlayableActors().length > 0;
  const isSecret = (testId: string) => secretTestIds.includes(testId);
  const hasSecrets = secretTestIds.length > 0;
  // without anything this user can't see, which the total would give away
  const total = getChallengeTotal({
    contributions: contributions.filter(({ testId }) => !isSecret(testId)),
    adjustment,
  });
  const overcome = isOvercome(challenge);
  const showNumbers = isGM || !hidden;
  const by = Math.round(Number(change)) || 0;

  const run = (promise: Promise<unknown>) => {
    setBusy(true);
    promise
      .catch((error: unknown) => {
        systemLogger.error("Failed to change a continuing challenge", error);
        ui.notifications?.error(String(error));
      })
      .finally(() => setBusy(false));
  };
  const adjust = () => {
    if (by !== 0) run(adjustChallengeTotal(msg, by));
  };

  return (
    <CardFrame
      testId="challenge-card"
      imageUrl={imageUrl}
      headline={
        <span className={css({ overflowWrap: "anywhere" })}>{name}</span>
      }
    >
      <div>
        {abilityNames.length === 0 ? (
          <Translate>AnyGeneralAbility</Translate>
        ) : (
          new Intl.ListFormat(game.i18n?.lang, { type: "disjunction" }).format(
            abilityNames,
          )
        )}
      </div>
      {showNumbers && (
        <>
          <div>
            <Translate values={{ Difficulty: String(testDifficulty) }}>
              EachTestDifficultyN
            </Translate>
          </div>
          <div
            className={css({
              display: "flex",
              alignItems: "center",
              gap: "0.5em",
              marginTop: "0.3em",
            })}
          >
            <progress
              value={Math.min(total, challengeDifficulty)}
              max={challengeDifficulty}
              aria-label={name}
              className={css({ flex: "1", minWidth: "0" })}
            />
            <b
              data-testid="challenge-total"
              className={css({ whiteSpace: "nowrap" })}
            >
              <Translate
                values={{
                  N: hasSecrets ? `${total} + ?` : String(total),
                  Total: String(challengeDifficulty),
                }}
              >
                NOfTotal
              </Translate>
            </b>
          </div>
        </>
      )}
      {contributions.map(({ testId, actorName, abilityName, amount }) => (
        <div
          key={testId}
          data-testid="challenge-contribution"
          className={rowClass}
        >
          <span>
            {abilityNames.length === 1 ? (
              actorName
            ) : (
              <Translate
                values={{ ActorName: actorName, AbilityName: abilityName }}
              >
                ContributionName
              </Translate>
            )}
          </span>
          <span>
            {isSecret(testId) ? (
              <Translate>Secret</Translate>
            ) : amount === 0 ? (
              <Translate>Failure</Translate>
            ) : showNumbers ? (
              signed(amount)
            ) : (
              <Translate>Success</Translate>
            )}
          </span>
        </div>
      ))}
      {showNumbers && adjustment !== 0 && (
        <div data-testid="challenge-adjustment" className={rowClass}>
          <Translate>AdjustedByTheGM</Translate>
          <span>{signed(adjustment)}</span>
        </div>
      )}
      {overcome && status === "open" ? (
        <div
          data-testid="challenge-outcome"
          className={cx(
            nativeStatus({ tone: "success" }),
            css({ fontWeight: "bold", fontSize: "1.2em", marginTop: "0.3em" }),
          )}
        >
          <Translate>ChallengeOvercome</Translate>
        </div>
      ) : (
        status === "ended" && (
          <div
            data-testid="challenge-outcome"
            className={css({ fontWeight: "bold", marginTop: "0.3em" })}
          >
            <Translate>ChallengeEnded</Translate>
          </div>
        )
      )}
      <div
        className={css({
          display: "flex",
          flexDirection: "column",
          gap: "0.25em",
          marginTop: "0.3em",
        })}
      >
        {status === "open" && !overcome && canTest && (
          <button
            type="button"
            // Foundry's primary button
            className="bright"
            onClick={() => run(openChallengeTest(msg))}
            disabled={busy}
          >
            <i className="fas fa-dice" /> <Translate>MakeATest</Translate>
          </button>
        )}
        {isGM && status === "open" && (
          <div className={css({ display: "flex", gap: "0.25em" })}>
            <input
              type="number"
              step={1}
              value={change}
              placeholder="±"
              aria-label={getTranslated("AdjustTheTotalBy")}
              onChange={(e) => setChange(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") adjust();
              }}
              className={css({ width: "4em" })}
            />
            <button
              type="button"
              disabled={busy || by === 0}
              onClick={adjust}
              className={css({ flex: "1" })}
            >
              <Translate>Adjust</Translate>
            </button>
          </div>
        )}
        {isGM && !(overcome && status === "open") && (
          <button
            type="button"
            disabled={busy}
            onClick={() => run(setChallengeEnded(msg, status === "open"))}
          >
            <Translate>
              {status === "open" ? "EndChallenge" : "ReopenChallenge"}
            </Translate>
          </button>
        )}
      </div>
    </CardFrame>
  );
};

ChallengeCard.displayName = "ChallengeCard";
