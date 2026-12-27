import { useState } from "react";
import { signed } from "../../functions/signed";

import { getTranslated } from "../../functions/getTranslated";
import { systemLogger } from "../../functions/utilities";

import { useSettings } from "../../hooks/useSettings";
import { getDifficultyModifierName } from "../../module/abilityTests/difficultyModifierName";
import type { AbilityTestEdit } from "../../module/abilityTests/abilityTestEdits";
import { editAbilityTest } from "../../module/abilityTests/editAbilityTest";
import type {
  DifficultyModifier,
  TestOutcome,
} from "../../module/abilityTests/outcome";
import {
  difficultyChoices,
  getTestDifficulty,
  getTestOutcome,
  isSuccessfulOutcome,
  standardDifficulty,
} from "../../module/abilityTests/outcome";
import { blockingCost } from "../../module/fleeing/rules";
import { nativeStatus } from "../native/nativeStatus";
import { Translate } from "../Translate";
import { css, cx } from "../../styled-system/css";

const outcomeText: Record<TestOutcome, string> = {
  successful6: "Successful 6",
  success: "Success",
  failure: "Failure",
  failed1: "Failed 1",
};

/** the GM's choice to take a test's Difficulty away */
const noDifficulty = "none";

/** what a modifier's called, following the Stability states being renamed */
const useModifierName = (modifier: DifficultyModifier): string =>
  useSettings((s) => getDifficultyModifierName(modifier, s));

const ModifierLabel = ({ modifier }: { modifier: DifficultyModifier }) => {
  const name = useModifierName(modifier);
  return (
    <span
      data-testid="difficulty-modifier"
      className={css({ whiteSpace: "nowrap" })}
    >
      {name} {signed(modifier.amount)}
    </span>
  );
};

/**
 * What changed a test's Difficulty, and what it came to: on a line of its own,
 * which wraps, as there can be any number of them
 */
const DifficultySum = ({
  modifiers,
  total,
}: {
  modifiers: readonly DifficultyModifier[];
  /** null without a Difficulty */
  total: number | null;
}) =>
  modifiers.length > 0 && (
    <div
      data-testid="difficulty-sum"
      className={css({
        display: "flex",
        flexWrap: "wrap",
        columnGap: "0.75em",
      })}
    >
      {modifiers.map((modifier, i) => (
        <ModifierLabel key={i} modifier={modifier} />
      ))}
      {total !== null && (
        <span className={css({ whiteSpace: "nowrap" })}>
          = <b>{total}</b>
        </span>
      )}
    </div>
  );

/**
 * What changes the Difficulty, as a reminder: on a request, and on cards from
 * before tests had a Difficulty
 */
export const DifficultyReminder = ({
  modifier,
}: {
  modifier: DifficultyModifier;
}) => {
  const name = useModifierName(modifier);
  return (
    <div data-testid="shaken-reminder">
      <Translate values={{ Name: name, Modifier: signed(modifier.amount) }}>
        DifficultyModifierReminder
      </Translate>
    </div>
  );
};

/**
 * A 1 on a zero-rated ability whose rules make it an automatic, damaging
 * failure: what the damage is is up to the GM
 */
export const DamagingFailureNotice = () => (
  <div data-testid="damaging-failure">
    <i className="fas fa-exclamation-circle" />{" "}
    <b>
      <Translate>Damaging failure</Translate>!
    </b>{" "}
    <Translate>DamagingFailureNotice</Translate>
  </div>
);

const columnClass = css({
  display: "flex",
  flexDirection: "column",
  gap: "0.25em",
  marginTop: "0.25em",
});

/** Make an edit, with the buttons disabled until it's been sent */
const useEdit = (msg: ChatMessage) => {
  const [busy, setBusy] = useState(false);
  const edit = (edit: AbilityTestEdit) => {
    setBusy(true);
    editAbilityTest(msg, edit).then(
      (result) => {
        // "requested" settles when the card changes, which remounts it
        if (result === "failed") setBusy(false);
      },
      (error: unknown) => {
        setBusy(false);
        systemLogger.error(error);
        ui.notifications?.error(String(error));
      },
    );
  };
  return { busy, edit };
};

type TestRequestProps = {
  msg: ChatMessage;
  /** the GM: sets the Difficulty */
  isGM: boolean;
  /** whoever asked: can roll without a Difficulty, or withdraw */
  isRequester: boolean;
  /** the GM's client is rolling it: nothing to do but wait */
  rolling: boolean;
};

/** A test waiting for the GM to set its Difficulty */
export const TestRequest = ({
  msg,
  isGM,
  isRequester,
  rolling,
}: TestRequestProps) => {
  // if the default is to ask, start from the usual
  const defaultDifficulty = useSettings(
    (s) => s.defaultTestDifficulty ?? standardDifficulty,
  );
  const [base, setBase] = useState(defaultDifficulty);
  const { busy: sending, edit } = useEdit(msg);
  const busy = sending || rolling;

  return (
    <div className={columnClass}>
      {rolling ? (
        <div data-testid="test-rolling">
          <i className="fas fa-dice" /> <Translate>Rolling</Translate>
        </div>
      ) : (
        <div data-testid="test-requested">
          <i className="fas fa-hourglass-half" />{" "}
          <Translate>Waiting for the GM's Difficulty</Translate>
        </div>
      )}
      {isGM && (
        <div
          className={css({
            display: "flex",
            gap: "0.25em",
            alignItems: "center",
          })}
        >
          <Translate>Difficulty</Translate>
          <select
            value={base}
            onChange={(e) => setBase(Number(e.currentTarget.value))}
            disabled={busy}
            aria-label="Difficulty"
            data-testid="test-request-difficulty"
            className={css({ flex: "1", minWidth: "0", width: "auto" })}
          >
            {difficultyChoices(base).map((difficulty) => (
              <option key={difficulty} value={difficulty}>
                {difficulty}
              </option>
            ))}
          </select>
        </div>
      )}
      {isGM && (
        <button
          type="button"
          // Foundry's primary button
          className="bright"
          disabled={busy}
          onClick={() => edit({ kind: "roll", base })}
        >
          <i className="fas fa-dice" /> <Translate>Roll</Translate>
        </button>
      )}
      {(isGM || isRequester) && (
        <>
          <button
            type="button"
            disabled={busy}
            onClick={() => edit({ kind: "roll", base: null })}
          >
            <i className="fas fa-dice-d6" />{" "}
            <Translate>Roll without a Difficulty</Translate>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => edit({ kind: "cancel" })}
          >
            <i className="fas fa-ban" /> <Translate>Cancel test</Translate>
          </button>
        </>
      )}
    </div>
  );
};

type TestResolutionProps = {
  msg: ChatMessage;
  /** base is null if it was rolled without one */
  difficulty: { base: number | null; hidden: boolean };
  modifiers: readonly DifficultyModifier[];
  /** the GM: always sees the Difficulty, and can change it */
  isGM: boolean;
  /**
   * a zero-rated ability whose rules make a 1 an automatic, damaging failure
   */
  oneIsDamagingFailure?: boolean;
  /** running away from a fight: failing it has a price */
  isFleeing?: boolean;
};

/**
 * A rolled test's Difficulty and whether it succeeded. With the Difficulty
 * hidden, players only see whether it succeeded.
 */
export const TestResolution = ({
  msg,
  difficulty,
  modifiers,
  isGM,
  oneIsDamagingFailure = false,
  isFleeing = false,
}: TestResolutionProps) => {
  const roll = msg.rolls?.[0];
  const die = roll?.dice[0]?.total ?? 0;
  const total = roll?.total ?? 0;
  const finalDifficulty =
    difficulty.base === null
      ? null
      : getTestDifficulty(difficulty.base, modifiers);
  const outcome =
    finalDifficulty === null
      ? null
      : getTestOutcome({
          die,
          total,
          difficulty: finalDifficulty,
          oneAlwaysFails: oneIsDamagingFailure,
        });
  const showNumber = isGM || !difficulty.hidden;

  const onChangeBase = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const picked = e.currentTarget.value;
    const base = picked === noDifficulty ? null : Number(picked);
    if (base !== difficulty.base) {
      void editAbilityTest(msg, { kind: "setDifficulty", base });
    }
  };

  return (
    <div className={columnClass}>
      {isGM ? (
        <div
          data-testid="test-difficulty"
          className={css({
            display: "flex",
            gap: "0.25em",
            alignItems: "center",
          })}
        >
          <Translate>Difficulty</Translate>{" "}
          <select
            value={difficulty.base ?? noDifficulty}
            onChange={onChangeBase}
            aria-label="Difficulty"
            data-testid="test-difficulty-input"
            className={css({ flex: "1", minWidth: "0", width: "auto" })}
          >
            <option value={noDifficulty}>
              {getTranslated("No Difficulty")}
            </option>
            {difficultyChoices(difficulty.base ?? undefined).map((choice) => (
              <option key={choice} value={choice}>
                {choice}
              </option>
            ))}
          </select>
        </div>
      ) : (
        showNumber &&
        difficulty.base !== null && (
          <div data-testid="test-difficulty">
            <Translate>Difficulty</Translate> {difficulty.base}
          </div>
        )
      )}
      {(isGM || (showNumber && difficulty.base !== null)) && (
        <DifficultySum modifiers={modifiers} total={finalDifficulty} />
      )}
      {outcome === null ? (
        <div data-testid="test-no-difficulty">
          <Translate>No Difficulty</Translate>
        </div>
      ) : (
        <div
          data-testid="test-outcome"
          className={cx(
            nativeStatus({
              tone: isSuccessfulOutcome(outcome) ? "success" : "danger",
            }),
            css({ fontWeight: "bold", fontSize: "1.2em" }),
          )}
        >
          <Translate>{outcomeText[outcome]}</Translate>
        </div>
      )}
      {isFleeing && outcome !== null && !isSuccessfulOutcome(outcome) && (
        <div data-testid="fleeing-failed">
          <Translate values={{ N: String(blockingCost) }}>
            RunningAwayFailed
          </Translate>
        </div>
      )}
      {oneIsDamagingFailure && die === 1 && <DamagingFailureNotice />}
    </div>
  );
};
