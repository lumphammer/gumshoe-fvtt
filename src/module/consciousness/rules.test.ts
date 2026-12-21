import { describe, expect, it } from "vitest";

import {
  canTestConsciousness,
  getMaxStrain,
  needsConsciousnessTest,
  parseConsciousnessCall,
  parseConsciousnessTestRecord,
  resolveConsciousnessTest,
} from "./rules";

describe("needsConsciousnessTest", () => {
  it.each([
    [5, -3, "dropping below 0"],
    [0, -2, "dropping below 0 from 0"],
    [-3, -7, "becoming Seriously Wounded"],
    [5, -8, "both at once"],
    [-1, -6, "becoming Seriously Wounded from -1"],
    [5, -11, "the lowest you can be alive"],
  ])("%i to %i needs one: %s", (before, after) => {
    expect(needsConsciousnessTest(before, after)).toBe(true);
  });

  it.each([
    [8, 3, "still up"],
    [3, 0, "0 isn't below 0"],
    [3, -1, "Difficulty 1 can't be failed"],
    [-2, -5, "already below 0"],
    [-6, -9, "already Seriously Wounded"],
    [3, -12, "dead"],
    [-7, -3, "healing"],
    [-12, -8, "no longer dead"],
    [-3, -3, "no change"],
  ])("%i to %i doesn't: %s", (before, after) => {
    expect(needsConsciousnessTest(before, after)).toBe(false);
  });
});

describe("canTestConsciousness", () => {
  it.each([
    [0, false],
    [-1, false],
    [-2, true],
    [-11, true],
    [-12, false],
  ])("on %i Health is %s", (health, expected) => {
    expect(canTestConsciousness(health)).toBe(expected);
  });
});

describe("getMaxStrain", () => {
  it.each([
    [-3, 8],
    [-10, 1],
    [-11, 0],
    [-15, 0],
  ])("on %i Health is %i", (health, max) => {
    expect(getMaxStrain(health)).toBe(max);
  });
});

describe("resolveConsciousnessTest", () => {
  // PG p. 90: Father Micah, on -3, strains by 2 and rolls a 6
  it("matches the book's example", () => {
    expect(resolveConsciousnessTest({ health: -3, strain: 2, die: 6 })).toEqual(
      {
        difficulty: 3,
        die: 6,
        strain: 2,
        succeeded: true,
        healthBefore: -3,
        healthAfter: -5,
      },
    );
  });

  it.each([
    [-3, 0, 2, false],
    [-3, 0, 3, true],
    [-3, 1, 1, false],
    [-8, 2, 5, false],
    [-8, 2, 6, true],
  ])("Health %i, strain %i, die %i: %s", (health, strain, die, succeeded) => {
    expect(resolveConsciousnessTest({ health, strain, die }).succeeded).toBe(
      succeeded,
    );
  });
});

describe("parsing chat cards", () => {
  const call = { actorUuid: "Actor.abc", actorName: "Micah", testId: "xyz" };
  const record = {
    ...resolveConsciousnessTest({ health: -3, strain: 2, die: 6 }),
    healthName: "Health",
  };

  it("reads back what was written", () => {
    expect(parseConsciousnessCall(JSON.stringify(call))).toEqual(call);
    expect(parseConsciousnessTestRecord(JSON.stringify(record))).toEqual(
      record,
    );
  });

  it.each([null, "", "{", "null", "[]", '{"testId":3}'])(
    "refuses %j",
    (text) => {
      expect(parseConsciousnessCall(text)).toBeNull();
      expect(parseConsciousnessTestRecord(text)).toBeNull();
    },
  );
});
