import { describe, expect, it } from "vitest";

import {
  getDetailPlaces,
  getLossCount,
  getSupportedCount,
  moveEntry,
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
    expect(getSupportedCount(rating)).toBe(expected);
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

describe("getDetailPlaces", () => {
  it("puts the standing ones on 3, 6, 9", () => {
    expect(getDetailPlaces(10, 3)).toEqual([
      { value: 3, index: 0 },
      { value: 6, index: 1 },
      { value: 9, index: 2 },
    ]);
  });

  it("leaves room where there are too few", () => {
    expect(getDetailPlaces(8, 1)).toEqual([
      { value: 3, index: 0 },
      { value: 6, index: null },
    ]);
  });

  it("has no place for ones past what the rating supports", () => {
    expect(getDetailPlaces(5, 3)).toEqual([{ value: 3, index: 0 }]);
  });

  it("has none below 3", () => {
    expect(getDetailPlaces(2, 1)).toEqual([]);
  });
});

describe("moveEntry", () => {
  const entries = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const ids = (list: { id: string }[]) => list.map(({ id }) => id);

  it.each([
    ["a", 1, ["b", "a", "c"]],
    ["a", 2, ["b", "c", "a"]],
    ["c", 0, ["c", "a", "b"]],
    ["b", -1, ["b", "a", "c"]],
    ["b", 9, ["a", "c", "b"]],
    ["x", 0, ["a", "b", "c"]],
  ])("%s to %i: %j", (id, to, expected) => {
    expect(ids(moveEntry(entries, id, to))).toEqual(expected);
  });
});
