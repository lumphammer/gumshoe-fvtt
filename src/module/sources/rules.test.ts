import { describe, expect, it } from "vitest";

import type { SourceTestRecord } from "./rules";
import {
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
