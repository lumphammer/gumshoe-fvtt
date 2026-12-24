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

const isTestOf = (message: ChatMessage, contestId: string, turn: number) =>
  isAbilityTestMessage(message) &&
  message.system.contestId === contestId &&
  message.system.contestTurn === turn;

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
    game.messages?.contents.some((test) => isTestOf(test, messageId, turn))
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
  const { contestTurn, abilityUuid, difficultyModifiers } = test.system;
  const side = system.sides[getSideOfTurn(contestTurn)];
  const result = readTestResult(test, side?.difficulty ?? 0);
  if (side === undefined || result === null) return tests;
  return recordTest(
    tests,
    contestTurn,
    {
      testId: test.id ?? "",
      ...getMargin(result),
      isRaised: difficultyModifiers.some(({ kind }) => kind === "raised"),
      isSecret: isTestSecret(test),
    },
    side.abilityUuid === abilityUuid &&
      isTestGenuine(test) &&
      getSideToTest({ ...toContestState(system), tests }) !== null,
  );
}

/** one at a time, as each writes the whole list */
const runExclusive = createKeyedQueue();

/**
 * Count these tests in a contest, if this is the active GM's client. One that
 * was already being made when the GM ended it still counts, but it stays ended.
 */
async function countTests(
  messageId: string,
  messages: readonly AbilityTestMessage[],
): Promise<void> {
  assertGame(game);
  if (!game.user.isActiveGM) return;
  await runExclusive(messageId, async () => {
    const message = getContest(messageId);
    if (message === null) return;
    const before = message.system.tests;
    const tests = messages.reduce(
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
    await countTests(message.system.contestId, [message]);
  }
}

/** Count every test that was made while there was no GM around to do it */
export async function countMissedContestTests(): Promise<void> {
  assertGame(game);
  const tests = game.messages.contents.filter(
    (message): message is AbilityTestMessage & ChatMessage.Stored =>
      isAbilityTestMessage(message) && message.system.contestId !== "",
  );
  for (const [id, ours] of Map.groupBy(
    tests,
    (test) => test.system.contestId,
  )) {
    await countTests(
      id,
      ours.toSorted((a, b) => a.system.contestTurn - b.system.contestTurn),
    );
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
