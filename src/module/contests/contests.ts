// Foundry glue for contests (see `rules.ts`). As with continuing challenges,
// players only make ordinary ability tests, which say which contest, and which
// turn, they're for. The active GM's client writes each one's result on the
// contest's card, and that says whose turn it is.

import { createKeyedQueue } from "../../functions/createKeyedQueue";
import { assertGame } from "../../functions/isGame";
import type { AbilityTestMessage } from "../abilityTests/AbilityTestMessageModel";
import { isAbilityTestMessage } from "../abilityTests/AbilityTestMessageModel";
import {
  isTestGenuine,
  isTestSecret,
  readTestResult,
} from "../abilityTests/readTest";
import type { ContestMessage } from "./ContestMessageModel";
import { isContestMessage } from "./ContestMessageModel";
import type { ContestState, SideIndex, TestContest } from "./rules";
import {
  getMargin,
  getRaises,
  getSideOfTurn,
  getSideToTest,
  recordTest,
} from "./rules";

type ContestSystem = ContestMessage["system"];

/** A card's contest, for `rules.ts` */
export const toContestState = ({
  kind,
  tests,
  tieWinner,
}: Pick<ContestSystem, "kind" | "tests" | "tieWinner">): ContestState => ({
  kind,
  tests,
  tieWinner: tieWinner === 0 || tieWinner === 1 ? tieWinner : null,
});

function getContest(messageId: string): ContestMessage | null {
  const message = game.messages?.get(messageId);
  return message && isContestMessage(message) ? message : null;
}

/** Every test that says it's part of a contest, in turn (oldest first) */
const getTestsFor = (contestId: string): AbilityTestMessage[] =>
  (game.messages?.contents ?? [])
    .filter(
      (message): message is AbilityTestMessage & ChatMessage.Stored =>
        isAbilityTestMessage(message) && message.system.contestId === contestId,
    )
    .sort((a, b) => a.system.contestTurn - b.system.contestTurn);

/** Whether a test's by whoever's turn it says it was */
const isBySide = (system: ContestSystem, test: AbilityTestMessage): boolean =>
  system.sides[getSideOfTurn(test.system.contestTurn)]?.abilityUuid ===
    test.system.abilityUuid && isTestGenuine(test);

/**
 * The turn a contest is waiting for, if it's this ability's, and nobody's
 * tested for it already (the GM's client may not have counted it yet)
 */
export function getContestTurn(
  messageId: string,
  abilityUuid: string,
): TestContest | null {
  const system = getContest(messageId)?.system;
  if (system?.status !== "open") return null;
  const state = toContestState(system);
  const index = getSideToTest(state);
  const side = index === null ? undefined : system.sides[index];
  const turn = system.tests.length;
  if (
    side?.abilityUuid !== abilityUuid ||
    getTestsFor(messageId).some(
      (test) => test.system.contestTurn === turn && isBySide(system, test),
    )
  ) {
    return null;
  }
  return {
    messageId,
    turn,
    difficulty: side.difficulty + getRaises(state),
    hidden: system.hidden,
  };
}

/** the contest's tests with this one, if it counts */
function withTest(
  system: ContestSystem,
  tests: readonly ContestSystem["tests"][number][],
  test: AbilityTestMessage,
) {
  const { contestTurn, difficulty, difficultyModifiers } = test.system;
  const side = system.sides[getSideOfTurn(contestTurn)];
  const state = { ...toContestState(system), tests };
  // a contest can't do without a Difficulty: if the GM takes a test's away,
  // it stands as it was
  if (
    difficulty.base === null &&
    tests.some(({ testId }) => testId === test.id)
  ) {
    return tests;
  }
  const result = readTestResult(
    test,
    (side?.difficulty ?? 0) + getRaises(state),
  );
  if (result === null) return tests;
  return recordTest(
    tests,
    contestTurn,
    {
      testId: test.id ?? "",
      ...getMargin(result),
      isRaised: difficultyModifiers.some(({ kind }) => kind === "raised"),
      // (the margin would give a hidden Difficulty away)
      isSecret: isTestSecret(test) || difficulty.hidden,
    },
    isBySide(system, test) && getSideToTest(state) !== null,
  );
}

/** one at a time, as each writes the whole list */
const runExclusive = createKeyedQueue();

/**
 * Count a contest's tests, if this is the active GM's client. It's always all
 * of them, as correcting one can make another count: the next side may have
 * tested just as the GM made the one before a failure, and then a success
 * again. One that was already being made when the GM ended the contest still
 * counts, but it stays ended.
 */
async function countTests(messageId: string): Promise<void> {
  assertGame(game);
  if (!game.user.isActiveGM) return;
  await runExclusive(messageId, async () => {
    const message = getContest(messageId);
    if (message === null) return;
    const before = message.system.tests;
    const tests = getTestsFor(messageId).reduce(
      (current, test) => withTest(message.system, current, test),
      before as readonly (typeof before)[number][],
    );
    if (tests !== before) {
      await message.update({ system: { tests: [...tests] } });
    }
  });
}

/** Count a test that was just made, or changed, if it's in a contest */
export async function countContestTest(message: ChatMessage): Promise<void> {
  if (isAbilityTestMessage(message) && message.system.contestId !== "") {
    await countTests(message.system.contestId);
  }
}

/** Count every test that was made while there was no GM around to do it */
export async function countMissedContestTests(): Promise<void> {
  assertGame(game);
  for (const message of game.messages.contents) {
    if (isContestMessage(message)) await countTests(message.id);
  }
}

/** Set a contestant's Difficulty, as it is with any raises (GMs only) */
export async function setSideDifficulty(
  message: ContestMessage,
  index: SideIndex,
  difficulty: number,
): Promise<void> {
  const { sides } = message.system;
  const raises = getRaises(toContestState(message.system));
  await message.update({
    system: {
      sides: sides.map((side, i) =>
        i === index ? { ...side, difficulty: difficulty - raises } : side,
      ),
    },
  });
}

/** Say who won a tied quick contest (GMs only) */
export async function pickTieWinner(
  message: ContestMessage,
  tieWinner: SideIndex,
): Promise<void> {
  await message.update({ system: { tieWinner } });
}

/** Call an end to a contest, or carry on with it (GMs only) */
export async function setContestEnded(
  message: ContestMessage,
  ended: boolean,
): Promise<void> {
  await message.update({ system: { status: ended ? "ended" : "open" } });
}
