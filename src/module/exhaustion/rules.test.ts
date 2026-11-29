import { describe, expect, it } from "vitest";

import { doesPoolChangeExhaust, getExhaustedRefreshGain } from "./rules";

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
