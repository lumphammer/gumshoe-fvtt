import { describe, expect, it } from "vitest";

import {
  compareSupports,
  getLossCount,
  getSupportedCount,
  ratingPerPillar,
} from "./rules";

describe("getSupportedCount", () => {
  it.each([
    [10, 3],
    [9, 3],
    [8, 2],
    [3, 1],
    [2, 0],
    [0, 0],
    [-1, 0],
  ])("a rating of %i supports %i", (rating, expected) => {
    expect(getSupportedCount(rating, ratingPerPillar)).toBe(expected);
  });

  it("doesn't go by the rating at 0 points each", () => {
    expect(getSupportedCount(9, 0)).toBeNull();
  });
});

describe("getLossCount", () => {
  it.each([
    // the professor's 10 → 8 (PG p. 110)
    [10, 8, 1],
    [10, 9, 0],
    [9, 8, 1],
    [10, 5, 2],
    [8, 5, 1],
    [8, 6, 0],
    [3, 0, 1],
    [10, -2, 3],
    // going up loses nothing
    [5, 9, 0],
    [7, 7, 0],
  ])("%i → %i loses %i", (before, after, expected) => {
    expect(getLossCount(before, after)).toBe(expected);
  });
});

describe("compareSupports", () => {
  it("sorts by name, with the lost ones last", () => {
    const names = [
      { name: "Boston University", isLost: true },
      { name: "Scientific progress", isLost: false },
      { name: "Alma mater", isLost: true },
      { name: "Human dignity", isLost: false },
    ]
      .toSorted(compareSupports)
      .map(({ name }) => name);
    expect(names).toEqual([
      "Human dignity",
      "Scientific progress",
      "Alma mater",
      "Boston University",
    ]);
  });
});
