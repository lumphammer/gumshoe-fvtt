import { describe, expect, it } from "vitest";

import {
  difficultyChoices,
  fromStoredDifficultyModifier,
  fromStoredDifficultyModifiers,
  getGeneralTestDifficultyModifiers,
  getTestDifficulty,
  getTestOutcome,
  getZeroRatedDifficultyModifiers,
  isSuccessfulOutcome,
  toStoredDifficultyModifier,
} from "./outcome";

describe("getTestOutcome", () => {
  it.each([
    // die, total, difficulty
    [6, 6, 4, "successful6"],
    // a 6 that only succeeds with points spent is still a successful 6
    [6, 9, 8, "successful6"],
    // a 6 that fails isn't
    [6, 7, 8, "failure"],
    [4, 4, 4, "success"],
    // a total of 6 or more without a 6 on the die is an ordinary success
    [5, 8, 4, "success"],
    [3, 3, 4, "failure"],
    [1, 1, 4, "failed1"],
    // a 1 that succeeds with points spent isn't a failed 1
    [1, 4, 4, "success"],
    [1, 1, 1, "success"],
  ] as const)(
    "die %i, total %i, Difficulty %i: %s",
    (die, total, difficulty, expected) => {
      expect(getTestOutcome({ die, total, difficulty })).toBe(expected);
    },
  );

  it("fails a 1 whatever the total, under rules which say so", () => {
    expect(
      getTestOutcome({ die: 1, total: 4, difficulty: 4, oneAlwaysFails: true }),
    ).toBe("failed1");
    expect(
      getTestOutcome({ die: 2, total: 4, difficulty: 4, oneAlwaysFails: true }),
    ).toBe("success");
  });
});

describe("getZeroRatedDifficultyModifiers", () => {
  it("adds the zero-rated modifier, if there is one", () => {
    expect(getZeroRatedDifficultyModifiers(null)).toEqual([]);
    expect(getZeroRatedDifficultyModifiers({ difficultyModifier: 0 })).toEqual(
      [],
    );
    expect(getZeroRatedDifficultyModifiers({ difficultyModifier: 2 })).toEqual([
      { kind: "zeroRated", amount: 2 },
    ]);
  });
});

describe("isSuccessfulOutcome", () => {
  it.each([
    ["successful6", true],
    ["success", true],
    ["failure", false],
    ["failed1", false],
  ] as const)("%s: %s", (outcome, expected) => {
    expect(isSuccessfulOutcome(outcome)).toBe(expected);
  });
});

describe("getTestDifficulty", () => {
  it("is the base with no modifiers", () => {
    expect(getTestDifficulty(4, [])).toBe(4);
  });
  it("adds the modifiers", () => {
    expect(getTestDifficulty(4, [{ amount: 1 }, { amount: -2 }])).toBe(3);
  });
});

describe("getGeneralTestDifficultyModifiers", () => {
  it.each([null, "steady"] as const)("none when %s", (state) => {
    expect(getGeneralTestDifficultyModifiers(state)).toEqual([]);
  });
  it.each(["shaken", "shattered", "gone"] as const)("+1 when %s", (state) => {
    expect(getGeneralTestDifficultyModifiers(state)).toEqual([
      { kind: "stabilityState", state, amount: 1 },
    ]);
  });
  it("+1 when Exhausted", () => {
    expect(
      getGeneralTestDifficultyModifiers(null, { exhausted: true }),
    ).toEqual([{ kind: "exhausted", amount: 1 }]);
    expect(
      getGeneralTestDifficultyModifiers("steady", { exhausted: true }),
    ).toEqual([{ kind: "exhausted", amount: 1 }]);
  });
  it("+1 when Hurt", () => {
    expect(getGeneralTestDifficultyModifiers(null, { hurt: true })).toEqual([
      { kind: "hurt", amount: 1 },
    ]);
  });
  it("+2 when surprised", () => {
    expect(
      getGeneralTestDifficultyModifiers(null, { surprised: true }),
    ).toEqual([{ kind: "surprised", amount: 2 }]);
  });
  it("adds up Shaken, Exhausted and Hurt", () => {
    const modifiers = getGeneralTestDifficultyModifiers("shaken", {
      exhausted: true,
      hurt: true,
    });
    expect(modifiers.map(({ kind }) => kind)).toEqual([
      "stabilityState",
      "exhausted",
      "hurt",
    ]);
    expect(getTestDifficulty(4, modifiers)).toBe(7);
  });
  it("+2 when Shaken and Exhausted, with both reasons", () => {
    const modifiers = getGeneralTestDifficultyModifiers("shaken", {
      exhausted: true,
    });
    expect(modifiers).toEqual([
      { kind: "stabilityState", state: "shaken", amount: 1 },
      { kind: "exhausted", amount: 1 },
    ]);
    expect(getTestDifficulty(4, modifiers)).toBe(6);
  });
});

describe("stored difficulty modifiers", () => {
  it("store a Hurt modifier, and read it back", () => {
    const hurt = { kind: "hurt", amount: 1 } as const;
    expect(
      fromStoredDifficultyModifier(toStoredDifficultyModifier(hurt)),
    ).toEqual(hurt);
  });
  it("store an Exhausted modifier with no state, and read it back", () => {
    const stored = toStoredDifficultyModifier({ kind: "exhausted", amount: 1 });
    expect(stored).toEqual({ kind: "exhausted", state: null, amount: 1 });
    expect(fromStoredDifficultyModifier(stored)).toEqual({
      kind: "exhausted",
      amount: 1,
    });
  });
  it("store a zero-rated modifier with no state, and read it back", () => {
    const stored = toStoredDifficultyModifier({ kind: "zeroRated", amount: 2 });
    expect(stored).toEqual({ kind: "zeroRated", state: null, amount: 2 });
    expect(fromStoredDifficultyModifier(stored)).toEqual({
      kind: "zeroRated",
      amount: 2,
    });
  });
  it("store a Stability state modifier as it is", () => {
    const modifier = {
      kind: "stabilityState",
      state: "shaken",
      amount: 1,
    } as const;
    expect(toStoredDifficultyModifier(modifier)).toEqual(modifier);
    expect(fromStoredDifficultyModifier(modifier)).toEqual(modifier);
  });
  it("leave out a Stability state modifier without a state", () => {
    expect(
      fromStoredDifficultyModifiers([
        { kind: "stabilityState", state: null, amount: 1 },
        { kind: "exhausted", state: null, amount: 1 },
      ]),
    ).toEqual([{ kind: "exhausted", amount: 1 }]);
  });
});

describe("difficultyChoices", () => {
  it("runs from 2 to 12", () => {
    expect(difficultyChoices()).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });
  it("keeps a current value outside that", () => {
    expect(difficultyChoices(1)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);
    expect(difficultyChoices(4)).toHaveLength(11);
  });
});
