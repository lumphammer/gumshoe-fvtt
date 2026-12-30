import { describe, expect, it } from "vitest";

import { canFireTwoPistols, isPairOfPistols } from "./twoPistols";

describe("canFireTwoPistols", () => {
  it("takes a rating of 5, and the rule", () => {
    expect(canFireTwoPistols(5, { useTwoPistols: true })).toBe(true);
    expect(canFireTwoPistols(4, { useTwoPistols: true })).toBe(false);
    expect(canFireTwoPistols(5, { useTwoPistols: false })).toBe(false);
  });
});

describe("isPairOfPistols", () => {
  const pistol = { isPistol: true, ability: "Firearms", fireModes: "single" };

  it("takes two pistols, which use the same ability", () => {
    expect(isPairOfPistols(pistol, pistol)).toBe(true);
    const rifle = { ...pistol, isPistol: false };
    expect(isPairOfPistols(pistol, rifle)).toBe(false);
    expect(isPairOfPistols(rifle, pistol)).toBe(false);
    expect(isPairOfPistols(pistol, { ...pistol, ability: "Archery" })).toBe(
      false,
    );
    expect(
      isPairOfPistols(pistol, { ...pistol, fireModes: "alwaysAuto" }),
    ).toBe(false);
  });
});
