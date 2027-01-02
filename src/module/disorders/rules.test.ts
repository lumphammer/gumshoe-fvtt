import { describe, expect, it } from "vitest";

import type { ResistTestRecord } from "./rules";
import {
  getMaxUsefulResistSpend,
  getResistDifficulty,
  isResisted,
  parseResistTestRecord,
  serializeResistTestRecord,
} from "./rules";

describe("getResistDifficulty", () => {
  it("is 4, with the disorder's modifier", () => {
    expect(getResistDifficulty(0, [])).toBe(4);
    expect(getResistDifficulty(2, [])).toBe(6);
    expect(getResistDifficulty(-1, [])).toBe(3);
  });

  it("is harder when Shaken, like any General test", () => {
    expect(
      getResistDifficulty(1, [
        { kind: "stabilityState", state: "shaken", amount: 1 },
        { kind: "hurt", amount: 1 },
      ]),
    ).toBe(7);
  });
});

it("offers no more points than could help", () => {
  expect(getMaxUsefulResistSpend(4)).toBe(3);
  expect(getMaxUsefulResistSpend(0)).toBe(0);
});

it("is resisted by meeting the Difficulty", () => {
  expect(isResisted({ total: 4, difficulty: 4 })).toBe(true);
  expect(isResisted({ total: 3, difficulty: 4 })).toBe(false);
});

describe("the record", () => {
  const record: ResistTestRecord = {
    disorderName: "Shell Shock",
    stabilityName: "Stability",
    difficulty: 5,
    conditions: [
      { kind: "stabilityState", state: "shaken", amount: 1 },
      { kind: "hurt", state: null, amount: 1 },
    ],
    die: 2,
    total: 3,
    spends: [{ name: "Stability", spend: 1 }],
    episode: "Freezes",
  };

  it("survives a round trip", () => {
    expect(parseResistTestRecord(serializeResistTestRecord(record))).toEqual(
      record,
    );
  });

  it.each([
    null,
    "",
    "{",
    "[]",
    JSON.stringify({ ...record, die: "2" }),
    JSON.stringify({ ...record, conditions: [{ kind: "bored", amount: 1 }] }),
  ])("is null for %j", (text) => {
    expect(parseResistTestRecord(text)).toBeNull();
  });
});
