import { describe, expect, it } from "vitest";

import { canBuyExtraDie, getTestDice } from "./rules";

describe("canBuyExtraDie", () => {
  const on = { useMastery: true, stabilityAbility: "Stability" };

  it.each([
    // [ability, rating, owner, can]
    ["Scuffling", 8, "pc", true],
    ["Scuffling", 12, "pc", true],
    ["Scuffling", 7, "pc", false],
    ["Stability", 10, "pc", false],
    ["Scuffling", 12, "npc", false],
    ["Scuffling", 12, undefined, false],
  ])("%s %i, for %s: %s", (name, rating, ownerType, can) => {
    expect(canBuyExtraDie({ name, rating }, ownerType, on)).toBe(can);
  });

  it("goes by whichever ability is the world's Stability", () => {
    expect(
      canBuyExtraDie({ name: "Composure", rating: 8 }, "pc", {
        ...on,
        stabilityAbility: "Composure",
      }),
    ).toBe(false);
  });

  it("never can with the rule off", () => {
    expect(
      canBuyExtraDie({ name: "Scuffling", rating: 8 }, "pc", {
        ...on,
        useMastery: false,
      }),
    ).toBe(false);
  });
});

describe("getTestDice", () => {
  it("keeps the higher of two with an extra die", () => {
    expect(getTestDice(false)).toBe("1d6");
    expect(getTestDice(true)).toBe("2d6kh");
  });
});
