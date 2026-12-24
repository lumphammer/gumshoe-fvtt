import { describe, expect, it } from "vitest";

import type { SourceTestRecord } from "./rules";
import {
  getMaxUsefulSpend,
  getSourceTestMargin,
  getStabilityAfterSourceTest,
  parseSourceTestRecord,
  serializeSourceTestRecord,
} from "./rules";

describe("getSourceTestMargin", () => {
  it.each([
    ["successful6", 6, 2, 4],
    ["success", 5, 2, 3],
    // just made it: nothing lost, or gained
    ["success", 2, 2, 0],
    ["failed1", 1, 2, 0],
    // zero-rated, where a 1 fails whatever the total
    ["failed1", 4, 2, 0],
  ] as const)("%s, %i against %i: %i", (outcome, total, difficulty, margin) => {
    expect(getSourceTestMargin({ outcome, total, difficulty })).toBe(margin);
  });
});

describe("getMaxUsefulSpend", () => {
  it.each([
    [2, false, 1],
    [3, false, 2],
    // a 1 fails anyway, and a 2 already makes it
    [2, true, 0],
    [4, true, 2],
    [1, false, 0],
  ])(
    "Difficulty %i, 1 always fails %s: %i",
    (difficulty, oneAlwaysFails, n) => {
      expect(getMaxUsefulSpend({ difficulty, oneAlwaysFails })).toBe(n);
    },
  );

  it("changes nothing on a roll which succeeds, and more is no better", () => {
    const net = (die: number, spend: number) =>
      getStabilityAfterSourceTest({
        pool: 10,
        spend,
        margin: die + spend - 3,
        target: 20,
      });
    for (const die of [3, 4, 5, 6]) {
      expect([1, 2, 3, 4].map((spend) => net(die, spend))).toEqual(
        Array(4).fill(net(die, 0)),
      );
    }
  });
});

describe("getStabilityAfterSourceTest", () => {
  it.each([
    [3, 0, 4, 8, 7],
    // spent first, so what's spent makes room
    [7, 2, 4, 8, 8],
    // only up to the target
    [6, 0, 4, 8, 8],
    // already over it
    [9, 0, 4, 8, 9],
    // failed
    [3, 1, 0, 8, 2],
  ])(
    "%i, spending %i, margin %i, target %i: %i",
    (pool, spend, margin, target, after) => {
      expect(getStabilityAfterSourceTest({ pool, spend, margin, target })).toBe(
        after,
      );
    },
  );
});

describe("parseSourceTestRecord", () => {
  const record: SourceTestRecord = {
    sourceName: "Alice",
    stabilityName: "Stability",
    difficulty: 2,
    die: 5,
    total: 5,
    outcome: "success",
    regained: 3,
    spends: [{ name: "Reassurance", spend: 1 }],
  };

  it("reads back what was written", () => {
    expect(parseSourceTestRecord(serializeSourceTestRecord(record))).toEqual(
      record,
    );
  });

  it.each([null, "", "{", "null", JSON.stringify({ ...record, die: "5" })])(
    "is null for %j",
    (text) => {
      expect(parseSourceTestRecord(text)).toBeNull();
    },
  );
});
