import { describe, expect, it } from "vitest";

import type { ContestState, ContestTest } from "./rules";
import {
  getFirstToAct,
  getMargin,
  getRaises,
  getSideToTest,
  getTestsOf,
  getTotalMargin,
  getWinner,
  isTied,
  recordTest,
} from "./rules";

const test = (margin: number, isRaised = false): ContestTest => ({
  testId: `test ${margin}`,
  isSuccess: margin >= 0,
  margin,
  isRaised,
  isSecret: false,
});

const state = (
  kind: ContestState["kind"],
  tests: ContestTest[],
  tieWinner: ContestState["tieWinner"] = null,
): ContestState => ({ kind, tests, tieWinner });

describe("a basic contest", () => {
  it("goes on, turn by turn, until someone fails (PG p. 87)", () => {
    // Martin gets 5, and the cultist 4; then Martin gets 3
    const tests = [test(1), test(0)];
    expect(getSideToTest(state("basic", []))).toBe(0);
    expect(getSideToTest(state("basic", tests.slice(0, 1)))).toBe(1);
    expect(getSideToTest(state("basic", tests))).toBe(0);
    expect(getWinner(state("basic", tests))).toBe(null);
    const over = state("basic", [...tests, test(-1)]);
    expect(getWinner(over)).toBe(1);
    expect(getSideToTest(over)).toBe(null);
  });
});

describe("a quick contest", () => {
  it("goes to the better total margin after three tests each (PG p. 89)", () => {
    // Martin's margins are 0, 1 and 4; Shifty's are 2, 1 and 1
    const tests = [0, 2, 1, 1, 4, 1].map((margin) => test(margin));
    expect(getTotalMargin(getTestsOf(tests, 0))).toBe(5);
    expect(getTotalMargin(getTestsOf(tests, 1))).toBe(4);
    expect(getWinner(state("quick", tests))).toBe(0);
    expect(getWinner(state("quick", tests.slice(0, 5)))).toBe(null);
    expect(getSideToTest(state("quick", tests.slice(0, 5)))).toBe(1);
  });

  it("carries on after a failure", () => {
    expect(getSideToTest(state("quick", [test(-3)]))).toBe(1);
  });

  it("leaves a tie to the GM", () => {
    const tests = [0, 1, 1, 0, -1, -1].map((margin) => test(margin));
    expect(isTied(state("quick", tests))).toBe(true);
    expect(getSideToTest(state("quick", tests))).toBe(null);
    expect(getWinner(state("quick", tests))).toBe(null);
    expect(getWinner(state("quick", tests, 1))).toBe(1);
    expect(isTied(state("quick", tests, 1))).toBe(false);
  });
});

describe("raises", () => {
  it("stay for both sides once they've succeeded (PG p. 88)", () => {
    expect(getRaises({ tests: [test(2, true), test(0)] })).toBe(1);
    expect(getRaises({ tests: [test(2, true), test(0, true)] })).toBe(2);
    expect(getRaises({ tests: [test(-1, true)] })).toBe(0);
  });
});

describe("getMargin", () => {
  it("is how far a test was from its Difficulty", () => {
    const at = (total: number, die = 3, oneAlwaysFails = false) =>
      getMargin({ die, total, difficulty: 4, oneAlwaysFails });
    expect(at(6)).toEqual({ isSuccess: true, margin: 2 });
    expect(at(2)).toEqual({ isSuccess: false, margin: -2 });
    expect(at(9, 1, true)).toEqual({ isSuccess: false, margin: -1 });
  });
});

describe("recordTest", () => {
  const tests = [test(1)];

  it("only takes the test for this turn", () => {
    expect(recordTest(tests, 1, test(2), true)).toHaveLength(2);
    // a second go at the first turn, and one that isn't allowed
    expect(recordTest(tests, 0, test(2), true)).toBe(tests);
    expect(recordTest(tests, 1, test(2), false)).toBe(tests);
  });

  it("corrects one it has", () => {
    const corrected = { ...test(1), isSuccess: false, margin: -1 };
    expect(recordTest(tests, 0, corrected, false)).toEqual([corrected]);
    expect(recordTest(tests, 0, test(1), false)).toBe(tests);
  });
});

describe("getFirstToAct", () => {
  it("is the lower rating, or on a tie the GM's character", () => {
    const pc = (rating: number) => ({ rating, isPC: true });
    const npc = (rating: number) => ({ rating, isPC: false });
    expect(getFirstToAct([pc(8), npc(4)])).toBe(1);
    expect(getFirstToAct([pc(4), npc(8)])).toBe(0);
    expect(getFirstToAct([pc(4), npc(4)])).toBe(1);
    expect(getFirstToAct([pc(4), pc(4)])).toBe(0);
  });
});
