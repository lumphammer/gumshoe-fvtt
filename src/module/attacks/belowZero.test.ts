import { describe, expect, it } from "vitest";

import { getBelowZeroRuleIn, getDiesBelowZero } from "./belowZero";

describe("getDiesBelowZero", () => {
  it.each([
    ["default", true, true],
    ["default", false, false],
    ["dies", false, true],
    ["wounded", true, false],
    // PCs
    [null, true, false],
  ] as const)("%s, world %s: %s", (rule, world, expected) => {
    expect(getDiesBelowZero(rule, world)).toBe(expected);
  });
});

describe("getBelowZeroRuleIn", () => {
  it("is an NPC's own, or the default", () => {
    expect(
      getBelowZeroRuleIn({ type: "npc", system: { belowZeroHealth: "dies" } }),
    ).toBe("dies");
    expect(getBelowZeroRuleIn({ type: "npc", system: {} })).toBe("default");
  });

  it("is null for anyone else", () => {
    expect(
      getBelowZeroRuleIn({ type: "pc", system: { belowZeroHealth: "dies" } }),
    ).toBeNull();
  });
});
