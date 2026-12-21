import { describe, expect, it } from "vitest";

import { getHitThresholdForRatingChange } from "./rules";

describe("getHitThresholdForRatingChange", () => {
  it.each([
    [7, 8, 4],
    [0, 12, 4],
    [8, 7, 3],
    [10, 0, 3],
  ])("a rating going from %i to %i makes it %i", (before, after, expected) => {
    expect(getHitThresholdForRatingChange(before, after, 3)).toBe(expected);
  });

  it.each([
    [0, 7],
    [7, 3],
    [8, 9],
    [12, 8],
    [8, 8],
  ])("a rating going from %i to %i leaves it alone", (before, after) => {
    expect(getHitThresholdForRatingChange(before, after, 3)).toBeNull();
  });

  it("is relative to the normal Hit Threshold", () => {
    expect(getHitThresholdForRatingChange(7, 8, 5)).toBe(6);
    expect(getHitThresholdForRatingChange(8, 7, 5)).toBe(5);
  });
});
