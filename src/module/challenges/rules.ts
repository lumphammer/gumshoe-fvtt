// Continuing challenges (Trail of Cthulhu 2e, PG p. 85; the GUMSHOE SRD and
// most of its games have them): a task too big for one test. Each success adds
// its margin, and 1 more, to a running total, until that reaches the Challenge
// Difficulty. Pure functions: keep Foundry out of this file.

import { getTestOutcome, isSuccessfulOutcome } from "../abilityTests/outcome";

/** What the book's example has ("this generally exceeds 8") */
export const defaultChallengeDifficulty = 12;

/** Added to the margin of each success, so just making it counts */
export const successBonus = 1;

/** A test made towards a challenge */
export type Contribution = {
  /** its `abilityTest` message */
  testId: string;
  /** snapshots, in case they go away */
  actorName: string;
  abilityName: string;
  /** what it added: 0 for a failure (a success always adds something) */
  amount: number;
  /** a private or blind roll: only those who can see it may know the amount */
  isSecret: boolean;
};

/** The state of a challenge that its total comes from */
export type ChallengeProgress = {
  challengeDifficulty: number;
  contributions: readonly Pick<Contribution, "amount">[];
  /** what the GM's added, or (for a setback) taken off */
  adjustment: number;
};

/** A challenge that a test's being made towards, from its card */
export type TestChallenge = {
  messageId: string;
  /** each test's Difficulty */
  difficulty: number;
  /** players don't see the numbers */
  hidden: boolean;
};

/** What a test adds to the running total */
export function getContributionAmount(test: {
  die: number;
  total: number;
  difficulty: number;
  oneAlwaysFails: boolean;
}): number {
  return isSuccessfulOutcome(getTestOutcome(test))
    ? test.total - test.difficulty + successBonus
    : 0;
}

const getTestedTotal = ({
  contributions,
}: Pick<ChallengeProgress, "contributions">) =>
  contributions.reduce((total, { amount }) => total + amount, 0);

/** The running total. It can't go below 0 */
export function getChallengeTotal(
  challenge: Pick<ChallengeProgress, "contributions" | "adjustment">,
): number {
  return Math.max(0, getTestedTotal(challenge) + challenge.adjustment);
}

export function isOvercome(challenge: ChallengeProgress): boolean {
  return getChallengeTotal(challenge) >= challenge.challengeDifficulty;
}

/**
 * The adjustment after the GM changes the total by this much: no further than
 * down to 0, or the next success would first have to make up the difference
 */
export function adjustChallenge(
  challenge: Pick<ChallengeProgress, "contributions" | "adjustment">,
  by: number,
): number {
  return (
    Math.max(0, getTestedTotal(challenge) + challenge.adjustment + by) -
    getTestedTotal(challenge)
  );
}

/**
 * Record a test, or correct it if its Difficulty was changed, or it was
 * revealed or concealed, since. The same list if there's nothing to change.
 */
export function recordContribution<T extends Contribution>(
  contributions: readonly T[],
  contribution: T,
): readonly T[] {
  const index = contributions.findIndex(
    ({ testId }) => testId === contribution.testId,
  );
  if (index === -1) return [...contributions, contribution];
  const { amount, isSecret } = contributions[index];
  return amount === contribution.amount && isSecret === contribution.isSecret
    ? contributions
    : contributions.with(index, contribution);
}

/** Whether an ability can be used: any can if none are named */
export function isAbilityAllowed(
  abilityNames: readonly string[],
  name: string,
): boolean {
  return abilityNames.length === 0 || abilityNames.includes(name);
}
