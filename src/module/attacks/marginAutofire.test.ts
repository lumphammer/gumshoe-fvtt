import { describe, expect, it } from "vitest";

import {
  getAutofireRules,
  getExtraTargetPayments,
  getFullAutoPoolLeft,
  getMarginInstances,
  shareInstances,
} from "./marginAutofire";

describe("getAutofireRules", () => {
  const off = {
    useDamageApplication: true,
    useLethalityAndAutofire: false,
    useMarginAutofire: false,
  };
  it("needs damage application", () => {
    expect(
      getAutofireRules({
        ...off,
        useDamageApplication: false,
        useMarginAutofire: true,
      }),
    ).toBe("none");
  });
  it("prefers Lethality, if both are on", () => {
    expect(getAutofireRules(off)).toBe("none");
    expect(getAutofireRules({ ...off, useMarginAutofire: true })).toBe(
      "margin",
    );
    expect(
      getAutofireRules({
        ...off,
        useMarginAutofire: true,
        useLethalityAndAutofire: true,
      }),
    ).toBe("lethality");
  });
});

it.each([
  [0, 1],
  [2, 1],
  [3, 2],
  // Letitia's 10 against 6 (PG p. 96)
  [4, 2],
  [6, 3],
  [12, 5],
])("a margin of %i does %i instances of damage", (margin, instances) => {
  expect(getMarginInstances(margin)).toBe(instances);
});

it.each([
  [3, [], [3]],
  [3, [1], [2, 1]],
  [3, [2], [1, 2]],
  [3, [1, 1], [1, 1, 1]],
  // the first target always takes one
  [3, [3], [1, 2]],
  [2, [1, 1], [1, 1, 0]],
  [1, [1], [1, 0]],
  // a miss
  [0, [1], [0, 0]],
])("%i instances, with others taking %j: %j", (total, wanted, expected) => {
  expect(shareInstances(total, wanted)).toEqual(expected);
});

describe("getFullAutoPoolLeft", () => {
  const gun = { size: 3, used: null, combatId: "c1", rating: 4 };
  it("is all there to start with, for someone with a rating", () => {
    expect(getFullAutoPoolLeft(gun)).toBe(3);
    expect(getFullAutoPoolLeft({ ...gun, rating: 0 })).toBe(0);
  });
  it("is used up for the fight, and back for the next", () => {
    const used = { combatId: "c1", points: 2 };
    expect(getFullAutoPoolLeft({ ...gun, used })).toBe(1);
    expect(getFullAutoPoolLeft({ ...gun, used, combatId: "c2" })).toBe(3);
    expect(getFullAutoPoolLeft({ ...gun, used, combatId: null })).toBe(3);
  });
  it("stays used outside combat", () => {
    const used = { combatId: null, points: 3 };
    expect(getFullAutoPoolLeft({ ...gun, used, combatId: null })).toBe(0);
  });
  it("is never less than none, if the weapon's changed", () => {
    const used = { combatId: "c1", points: 3 };
    expect(getFullAutoPoolLeft({ ...gun, size: 2, used })).toBe(0);
  });
});

describe("getExtraTargetPayments", () => {
  it("costs a point of the weapon's ability", () => {
    expect(
      getExtraTargetPayments({ weaponPool: 0, stabilityName: null }),
    ).toEqual([{ weaponSpend: 1, other: null, affordable: false }]);
  });
  it("can always be paid for in a killing fever", () => {
    expect(
      getExtraTargetPayments({ weaponPool: 1, stabilityName: "Stability" }),
    ).toEqual([
      { weaponSpend: 1, other: null, affordable: true },
      {
        weaponSpend: 0,
        other: { name: "Stability", spend: 2 },
        affordable: true,
      },
    ]);
  });
});
