import { useState } from "react";

import { generalAbilityIcon } from "../../constants";
import { getTranslated } from "../../functions/getTranslated";
import { signed } from "../../functions/signed";
import { systemLogger } from "../../functions/utilities";
import { useActorByUuid } from "../../hooks/useActorByUuid";
import { useOwnedUuids } from "../../hooks/useOwnedUuids";
import { useSnapshot } from "../../hooks/useSnapshot";
import {
  difficultyChoices,
  getTestDifficulty,
} from "../../module/abilityTests/outcome";
import type { ContestMessage } from "../../module/contests/ContestMessageModel";
import {
  pickTieWinner,
  setContestEnded,
  setSideDifficulty,
  toContestState,
} from "../../module/contests/contests";
import type { SideIndex } from "../../module/contests/rules";
import {
  getRaises,
  getSideToTest,
  getTestsOf,
  getTotalMargin,
  getWinner,
  isTied,
  sideIndexes,
} from "../../module/contests/rules";
import type { AbilityItem } from "../../module/items/exports";
import { getHasActiveGMStore } from "../../module/snapshots/gameStores";
import { css, cx } from "../../styled-system/css";
import { AbilityRollPanel } from "../characters/AbilityRollPanel";
import { RollPopover } from "../characters/RollPopover";
import { nativeStatus } from "../native/nativeStatus";
import { Translate } from "../Translate";
import { CardFrame } from "./CardFrame";

type ContestSystem = ContestMessage["system"];

type ContestCardProps = {
  msg: ContestMessage;
  /** plain data, as it was when the card was rendered */
  contest: ContestSystem;
  isGM: boolean;
  /** tests this user can't see the result of */
  secretTestIds: readonly string[];
  /** each side's: undefined if it's gone */
  abilities: readonly (AbilityItem | undefined)[];
};

type SideProps = {
  side: ContestSystem["sides"][number];
  /** with any raises */
  difficulty: number;
  tests: ContestSystem["tests"];
  /** show how much each test was won or lost by, and the total */
  withMargins: boolean;
  showNumbers: boolean;
  secretTestIds: readonly string[];
  /** null: this user can't change it */
  onChangeDifficulty: ((difficulty: number) => void) | null;
};

/** One contestant: their ability and Difficulty, and how their tests went */
const Side = ({
  side,
  difficulty,
  tests,
  withMargins,
  showNumbers,
  secretTestIds,
  onChangeDifficulty,
}: SideProps) => {
  const hasSecrets = tests.some(({ testId }) => secretTestIds.includes(testId));
  const total = getTotalMargin(
    tests.filter(({ testId }) => !secretTestIds.includes(testId)),
  );
  return (
    <div data-testid="contest-side" className={css({ marginTop: "0.3em" })}>
      <b className={css({ overflowWrap: "anywhere" })}>{side.name}</b>
      <div
        className={css({
          display: "flex",
          gap: "0.25em",
          alignItems: "center",
        })}
      >
        <span>
          {side.abilityName}
          {showNumbers && (
            <>
              {", "}
              <Translate>Difficulty</Translate>{" "}
              {onChangeDifficulty === null && difficulty}
            </>
          )}
        </span>
        {onChangeDifficulty !== null && (
          <select
            value={difficulty}
            aria-label={`${side.name}: ${getTranslated("Difficulty")}`}
            onChange={(e) => onChangeDifficulty(Number(e.currentTarget.value))}
            className={css({ width: "auto" })}
          >
            {difficultyChoices(difficulty).map((choice) => (
              <option key={choice} value={choice}>
                {choice}
              </option>
            ))}
          </select>
        )}
      </div>
      {tests.length > 0 && (
        <div
          data-testid="contest-tests"
          className={css({
            display: "flex",
            flexWrap: "wrap",
            columnGap: "0.6em",
          })}
        >
          {tests.map(({ testId, isSuccess, margin }) => (
            <span
              key={testId}
              className={cx(
                nativeStatus({ tone: isSuccess ? "success" : "danger" }),
                css({ whiteSpace: "nowrap" }),
              )}
            >
              <i
                className={`fas ${isSuccess ? "fa-check" : "fa-xmark"}`}
                role="img"
                aria-label={getTranslated(isSuccess ? "Success" : "Failure")}
              />
              {withMargins &&
                showNumbers &&
                ` ${secretTestIds.includes(testId) ? "?" : signed(margin)}`}
            </span>
          ))}
          {withMargins && showNumbers && (
            <b className={css({ whiteSpace: "nowrap" })}>
              {"= "}
              {signed(total)}
              {hasSecrets && " + ?"}
            </b>
          )}
        </div>
      )}
    </div>
  );
};

/** Two characters testing against each other: see `module/contests` */
export const ContestCard = ({
  msg,
  contest,
  isGM,
  secretTestIds,
  abilities,
}: ContestCardProps) => {
  const { status, kind, sides, hidden, tests } = contest;
  const [busy, setBusy] = useState(false);
  const hasActiveGM = useSnapshot(getHasActiveGMStore());
  const state = toContestState(contest);
  const isOpen = status === "open";
  const winner = getWinner(state);
  const tied = isTied(state);
  const raises = getRaises(state);
  const sideToTest = getSideToTest(state);
  const next = sideToTest === null ? null : sides[sideToTest];
  const nextAbility = sideToTest === null ? undefined : abilities[sideToTest];
  const nextActor = useActorByUuid(next?.actorUuid ?? null);
  const ownsNext = useOwnedUuids(next ? [next.actorUuid] : []).length > 0;
  const showNumbers = isGM || !hidden;

  const run = (promise: Promise<unknown>) => {
    setBusy(true);
    promise
      .catch((error: unknown) => {
        systemLogger.error("Failed to change a contest", error);
        ui.notifications?.error(String(error));
      })
      .finally(() => setBusy(false));
  };
  const getDifficulty = (index: SideIndex) =>
    getTestDifficulty(sides[index].difficulty, [{ amount: raises }]);
  const turnLabel =
    next === null ? "" : getTranslated("TestForName", { Name: next.name });

  return (
    <CardFrame
      testId="contest-card"
      imageUrl={generalAbilityIcon}
      headline={
        <Translate>{kind === "quick" ? "QuickContest" : "Contest"}</Translate>
      }
    >
      {sideIndexes.map((index) => (
        <Side
          key={index}
          side={sides[index]}
          difficulty={getDifficulty(index)}
          tests={getTestsOf(tests, index)}
          withMargins={kind === "quick"}
          showNumbers={showNumbers}
          secretTestIds={secretTestIds}
          onChangeDifficulty={
            isGM && isOpen && sideToTest !== null
              ? (difficulty) => run(setSideDifficulty(msg, index, difficulty))
              : null
          }
        />
      ))}
      {!isOpen ? (
        <div
          data-testid="contest-outcome"
          className={css({ fontWeight: "bold", marginTop: "0.3em" })}
        >
          <Translate>ContestEnded</Translate>
        </div>
      ) : winner !== null ? (
        <div
          data-testid="contest-outcome"
          className={css({
            fontWeight: "bold",
            fontSize: "1.2em",
            marginTop: "0.3em",
            overflowWrap: "anywhere",
          })}
        >
          <Translate values={{ Name: sides[winner].name }}>NameWins</Translate>
        </div>
      ) : (
        tied && (
          <div
            data-testid="contest-outcome"
            className={css({ fontWeight: "bold", marginTop: "0.3em" })}
          >
            <Translate>{isGM ? "TiedWhoWins" : "Tied"}</Translate>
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
        {isOpen &&
          tied &&
          isGM &&
          sideIndexes.map((index) => (
            <button
              key={index}
              type="button"
              disabled={busy}
              onClick={() => run(pickTieWinner(msg, index))}
            >
              {sides[index].name}
            </button>
          ))}
        {isOpen &&
          next !== null &&
          sideToTest !== null &&
          (ownsNext &&
          hasActiveGM &&
          nextAbility !== undefined &&
          nextActor !== null ? (
            <RollPopover
              trigger={
                <>
                  <i className="fas fa-dice" /> {turnLabel}
                </>
              }
              triggerProps={{
                // Foundry's primary button
                className: `bright ${css({ width: "100%" })}`,
                disabled: busy,
              }}
              label={turnLabel}
              themeActor={nextActor}
            >
              {(close) => (
                <AbilityRollPanel
                  ability={nextAbility}
                  onClose={close}
                  contest={{
                    messageId: msg.id ?? "",
                    turn: tests.length,
                    difficulty: getDifficulty(sideToTest),
                    hidden,
                  }}
                />
              )}
            </RollPopover>
          ) : (
            <div data-testid="contest-waiting">
              <i className="fas fa-hourglass-half" />{" "}
              <Translate values={{ Name: next.name }}>WaitingForName</Translate>
            </div>
          ))}
        {isGM && !(isOpen && winner !== null) && (
          <button
            type="button"
            disabled={busy}
            onClick={() => run(setContestEnded(msg, isOpen))}
          >
            <Translate>{isOpen ? "EndContest" : "ReopenChallenge"}</Translate>
          </button>
        )}
      </div>
    </CardFrame>
  );
};

ContestCard.displayName = "ContestCard";
