// Contests (Trail of Cthulhu 2e, PG pp. 87-89; every GUMSHOE game has them):
// two characters testing against each other in turn. Everything about how one's
// going comes from the tests made so far. Pure functions: keep Foundry out of
// this file.

import { getTestOutcome, isSuccessfulOutcome } from "../abilityTests/outcome";

/**
 * - basic: until one side fails a test, and loses
 * - quick: three tests each, and the better total margin wins
 */
export const contestKinds = ["basic", "quick"] as const;

export type ContestKind = (typeof contestKinds)[number];

/** How many tests each side makes in a quick contest */
export const quickContestTests = 3;

/** What a raise adds to a contestant's own Difficulty, and then the other's */
export const raiseAmount = 1;

/** Which contestant: the first acts first */
export type SideIndex = 0 | 1;

export const sideIndexes: readonly SideIndex[] = [0, 1];

export const getOtherSide = (side: SideIndex): SideIndex =>
  side === 0 ? 1 : 0;

/** A test made in a contest. Its place in the list says whose it was */
export type ContestTest = {
  /** its `abilityTest` message */
  testId: string;
  isSuccess: boolean;
  /** how much it succeeded by, or (below 0) failed by */
  margin: number;
  /** made at a raised Difficulty */
  isRaised: boolean;
  /** private, blind, or at a hidden Difficulty: not everyone may know the margin */
  isSecret: boolean;
};

export type ContestState = {
  kind: ContestKind;
  tests: readonly Pick<ContestTest, "isSuccess" | "margin" | "isRaised">[];
  /** the GM's pick, if a quick contest's tied */
  tieWinner: SideIndex | null;
};

/** A turn in a contest that a test's being made for, from its card */
export type TestContest = {
  messageId: string;
  /** which test it is, counting from 0 */
  turn: number;
  /** before any raise they make now */
  difficulty: number;
  /** players don't see the numbers */
  hidden: boolean;
};

export const getSideOfTurn = (turn: number): SideIndex =>
  turn % 2 === 0 ? 0 : 1;

/** One side's tests, out of both's */
export function getTestsOf<T>(tests: readonly T[], side: SideIndex): T[] {
  return tests.filter((_, turn) => getSideOfTurn(turn) === side);
}

export function getTotalMargin(
  tests: readonly Pick<ContestTest, "margin">[],
): number {
  return tests.reduce((total, { margin }) => total + margin, 0);
}

/**
 * What raises have added to both sides' Difficulties. One that succeeds makes
 * it harder for the other side too, and it stays that way. (One that fails
 * only made that test harder.)
 */
export function getRaises({ tests }: Pick<ContestState, "tests">): number {
  return (
    tests.filter(({ isRaised, isSuccess }) => isRaised && isSuccess).length *
    raiseAmount
  );
}

const isQuickContestDone = ({ kind, tests }: ContestState) =>
  kind === "quick" && tests.length >= quickContestTests * 2;

/** Whether all the tests are made, and neither side did better */
function isEven({ tests }: ContestState): boolean {
  return (
    getTotalMargin(getTestsOf(tests, 0)) ===
    getTotalMargin(getTestsOf(tests, 1))
  );
}

/** Whether it's waiting for the GM to say who won */
export function isTied(state: ContestState): boolean {
  return isQuickContestDone(state) && isEven(state) && state.tieWinner === null;
}

/** Who's won, or null if nobody has (yet) */
export function getWinner(state: ContestState): SideIndex | null {
  const { kind, tests, tieWinner } = state;
  if (kind === "basic") {
    const lost = tests.findIndex(({ isSuccess }) => !isSuccess);
    return lost === -1 ? null : getOtherSide(getSideOfTurn(lost));
  }
  if (!isQuickContestDone(state)) return null;
  if (isEven(state)) return tieWinner;
  const [first, second] = sideIndexes.map((side) =>
    getTotalMargin(getTestsOf(tests, side)),
  );
  return first > second ? 0 : 1;
}

/** Whose turn it is, or null if all the tests have been made */
export function getSideToTest(state: ContestState): SideIndex | null {
  return getWinner(state) !== null || isTied(state)
    ? null
    : getSideOfTurn(state.tests.length);
}

/** How a test went, against its whole Difficulty */
export function getMargin(test: {
  die: number;
  total: number;
  difficulty: number;
  oneAlwaysFails: boolean;
}): Pick<ContestTest, "isSuccess" | "margin"> {
  const isSuccess = isSuccessfulOutcome(getTestOutcome(test));
  const margin = test.total - test.difficulty;
  return {
    isSuccess,
    // (a 1 can be a failure whatever the total)
    margin: isSuccess ? margin : Math.min(margin, -1),
  };
}

/**
 * Record the test for a turn, or correct one that's been recorded. The same
 * list if there's nothing to change, or it isn't the test we're waiting for
 * (e.g. a second one for the same turn).
 */
export function recordTest<T extends ContestTest>(
  tests: readonly T[],
  turn: number,
  test: T,
  canBeNew: boolean,
): readonly T[] {
  const index = tests.findIndex(({ testId }) => testId === test.testId);
  if (index === -1) {
    return canBeNew && turn === tests.length ? [...tests, test] : tests;
  }
  const { isSuccess, margin, isSecret } = tests[index];
  return isSuccess === test.isSuccess &&
    margin === test.margin &&
    isSecret === test.isSecret
    ? tests
    : tests.with(index, test);
}

/**
 * Who acts first, unless the GM says: whoever has the lower rating, then a GM
 * character before an Investigator, then the first
 */
export function getFirstToAct(
  sides: readonly [
    { rating: number; isPC: boolean },
    { rating: number; isPC: boolean },
  ],
): SideIndex {
  const [first, second] = sides;
  if (first.rating !== second.rating) {
    return first.rating < second.rating ? 0 : 1;
  }
  return first.isPC && !second.isPC ? 1 : 0;
}
