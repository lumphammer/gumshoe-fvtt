// Resolving an ability test against a Difficulty. Pure functions: keep Foundry
// out of this file.

import type { StabilityState } from "../stability/states";
import { isShakenOrWorse, shakenDifficultyPenalty } from "../stability/states";
import { exhaustedDifficultyPenalty } from "../exhaustion/rules";
import { hurtDifficultyPenalty } from "../hurt/rules";
import { surprisedDifficultyPenalty } from "../surprise/rules";
import type { ZeroRatedRules } from "../zeroRated/rules";

/** The usual Difficulty of a test */
export const standardDifficulty = 4;

/**
 * The Difficulties to choose from: the book's run from 2 to 8, with some room
 * above. 0 and 1 can't be failed, so they're not offered. A current value from
 * elsewhere (an imported setting) is kept, even if it's out of range.
 */
export function difficultyChoices(current?: number): number[] {
  const choices = Array.from({ length: 11 }, (_, i) => i + 2);
  return current === undefined || choices.includes(current)
    ? choices
    : [...choices, current].sort((a, b) => a - b);
}

export type TestOutcome = "successful6" | "success" | "failure" | "failed1";

export const testOutcomes: readonly TestOutcome[] = [
  "successful6",
  "success",
  "failure",
  "failed1",
];

/** A test succeeds if its total meets the Difficulty */
export function doesTestSucceed(total: number, difficulty: number): boolean {
  return total >= difficulty;
}

/**
 * A successful 6 is a success where the die shows 6; a failed 1 is a failure
 * where it shows 1 (Fall of DELTA GREEN, p. 080). With `oneAlwaysFails` (a
 * zero-rated ability, under some games' rules), a 1 fails whatever the total.
 */
export function getTestOutcome({
  die,
  total,
  difficulty,
  oneAlwaysFails = false,
}: {
  die: number;
  total: number;
  difficulty: number;
  oneAlwaysFails?: boolean;
}): TestOutcome {
  if (oneAlwaysFails && die === 1) {
    return "failed1";
  }
  if (doesTestSucceed(total, difficulty)) {
    return die === 6 ? "successful6" : "success";
  }
  return die === 1 ? "failed1" : "failure";
}

export function isSuccessfulOutcome(outcome: TestOutcome): boolean {
  return outcome === "successful6" || outcome === "success";
}

/**
 * Something which changes a test's Difficulty, recorded with its reason so the
 * card can say where the number came from.
 */
export type DifficultyModifier =
  | {
      /** a Stability state: Shaken or worse (Fall of DELTA GREEN, p. 113) */
      kind: "stabilityState";
      state: StabilityState;
      amount: number;
    }
  | {
      /** Exhausted (Trail of Cthulhu 2e, PG p. 101) */
      kind: "exhausted";
      amount: number;
    }
  | {
      /** Hurt, or worse (Trail of Cthulhu 2e, PG p. 90) */
      kind: "hurt";
      amount: number;
    }
  | {
      /** surprised (GUMSHOE SRD; Trail of Cthulhu 2e, PG p. 84) */
      kind: "surprised";
      amount: number;
    }
  | {
      /**
       * others came along who couldn't pay (Trail of Cthulhu 2e, PG p. 85):
       * see `groupTests/rules.ts`
       */
      kind: "piggybacking";
      amount: number;
    }
  | {
      /**
       * they chose to make it harder, in a contest (Trail of Cthulhu 2e, PG
       * p. 88): see `contests/rules.ts`
       */
      kind: "raised";
      amount: number;
    }
  | {
      /** testing an ability with a rating of 0 (see `zeroRated/rules.ts`) */
      kind: "zeroRated";
      amount: number;
    };

export type DifficultyModifierKind = DifficultyModifier["kind"];

export const difficultyModifierKinds = [
  "stabilityState",
  "exhausted",
  "hurt",
  "surprised",
  "piggybacking",
  "raised",
  "zeroRated",
] as const satisfies readonly DifficultyModifierKind[];

/**
 * A modifier as a message stores it: every kind has a `state`, null for those
 * which aren't about a Stability state
 */
export type StoredDifficultyModifier = {
  kind: DifficultyModifierKind;
  state: StabilityState | null;
  amount: number;
};

export function toStoredDifficultyModifier(
  modifier: DifficultyModifier,
): StoredDifficultyModifier {
  return modifier.kind === "stabilityState"
    ? modifier
    : { ...modifier, state: null };
}

/**
 * A stored modifier as a `DifficultyModifier`, or null if it doesn't make
 * sense (a Stability state modifier without a state)
 */
export function fromStoredDifficultyModifier({
  kind,
  state,
  amount,
}: StoredDifficultyModifier): DifficultyModifier | null {
  if (kind !== "stabilityState") return { kind, amount };
  return state === null ? null : { kind, state, amount };
}

/**
 * Stored modifiers as `DifficultyModifier`s, leaving out any which don't make
 * sense
 */
export function fromStoredDifficultyModifiers(
  stored: readonly StoredDifficultyModifier[],
): DifficultyModifier[] {
  return stored.flatMap((modifier) => {
    const parsed = fromStoredDifficultyModifier(modifier);
    return parsed === null ? [] : [parsed];
  });
}

export function getTestDifficulty(
  base: number,
  modifiers: readonly Pick<DifficultyModifier, "amount">[],
): number {
  return modifiers.reduce((total, { amount }) => total + amount, base);
}

/**
 * What changes the Difficulty of a test with a General ability, given the
 * tester's Stability state (null if they don't have one) and whether they're
 * Exhausted, Hurt or surprised: +1 while Shaken or worse (Fall of DELTA GREEN, p. 113),
 * +1 while Exhausted (Trail of Cthulhu 2e, PG p. 101), and +1 while Hurt or
 * worse (PG p. 90), and +2 while surprised (PG p. 84)
 */
export function getGeneralTestDifficultyModifiers(
  state: StabilityState | null,
  {
    exhausted = false,
    hurt = false,
    surprised = false,
  }: { exhausted?: boolean; hurt?: boolean; surprised?: boolean } = {},
): DifficultyModifier[] {
  return [
    ...(state !== null && isShakenOrWorse(state)
      ? [
          {
            kind: "stabilityState" as const,
            state,
            amount: shakenDifficultyPenalty,
          },
        ]
      : []),
    ...(exhausted
      ? [{ kind: "exhausted" as const, amount: exhaustedDifficultyPenalty }]
      : []),
    ...(hurt ? [{ kind: "hurt" as const, amount: hurtDifficultyPenalty }] : []),
    ...(surprised
      ? [{ kind: "surprised" as const, amount: surprisedDifficultyPenalty }]
      : []),
  ];
}

/**
 * What testing a zero-rated ability does to the Difficulty, under the rules
 * that apply to it (null if it has a rating)
 */
export function getZeroRatedDifficultyModifiers(
  rules: Pick<ZeroRatedRules, "difficultyModifier"> | null,
): DifficultyModifier[] {
  return rules === null || rules.difficultyModifier === 0
    ? []
    : [{ kind: "zeroRated", amount: rules.difficultyModifier }];
}
