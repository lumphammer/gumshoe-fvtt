import { describe, expect, it } from "vitest";

import {
  doesPoolChangeExhaust,
  doesSpendExhaust,
  getExhaustedRefreshGain,
} from "./rules";

describe("getExhaustedRefreshGain", () => {
  it.each([
    // [spent, regained]
    [0, 0],
    [1, 1],
    [2, 1],
    [5, 3],
    [6, 3],
    [10, 5],
    // nothing is spent from a pool above its rating
    [-2, 0],
  ])("%i spent regains %i", (spent, expected) => {
    expect(getExhaustedRefreshGain(spent)).toBe(expected);
  });
});

describe("doesPoolChangeExhaust", () => {
  it.each([
    // [before, after, exhausts]
    [1, 0, true],
    [3, 0, true],
    [2, -1, true],
    [3, 1, false],
    // already empty
    [0, 0, false],
    [0, -1, false],
    [-1, 0, false],
    // going up
    [0, 2, false],
  ])("%i to %i: %s", (before, after, expected) => {
    expect(doesPoolChangeExhaust(before, after)).toBe(expected);
  });
});

describe("doesSpendExhaust", () => {
  it.each([
    // [pool, spend, exhausts]
    [3, 3, true],
    [3, 2, false],
    // spending more than there is (a pool can't go below 0 anyway)
    [3, 5, true],
    [1, 1, true],
    // nothing spent yet
    [3, 0, false],
    // already empty: the owner was exhausted when it emptied
    [0, 1, false],
  ])("pool %i, spending %i: %s", (pool, spend, expected) => {
    expect(doesSpendExhaust(pool, spend)).toBe(expected);
  });

  it("counts a refund (a Boosted simple spend)", () => {
    expect(doesSpendExhaust(3, 3, 1)).toBe(false);
    expect(doesSpendExhaust(1, 1, 1)).toBe(false);
  });
});
