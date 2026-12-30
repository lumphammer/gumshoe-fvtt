import { describe, expect, it } from "vitest";

import { isFoundEmpty, runsOutOnOne } from "./emptyGunRules";

describe("runsOutOnOne", () => {
  const gun = { usesAmmo: true, isGunfire: true };

  it("is only for guns which use ammo, with the rule on", () => {
    const on = { useEmptyGuns: true };
    expect(runsOutOnOne(gun, on)).toBe(true);
    expect(runsOutOnOne(gun, { useEmptyGuns: false })).toBe(false);
    expect(runsOutOnOne({ ...gun, usesAmmo: false }, on)).toBe(false);
    // a bow
    expect(runsOutOnOne({ ...gun, isGunfire: false }, on)).toBe(false);
  });
});

describe("isFoundEmpty", () => {
  const attack = {
    hitDie: 1,
    loadState: "used",
    oneCanJam: false,
    oneIsDamagingFailure: false,
  } as const;

  it("is on a 1", () => {
    expect(isFoundEmpty(attack)).toBe(true);
    expect(isFoundEmpty({ ...attack, hitDie: 2 })).toBe(false);
  });

  it("isn't on the first shot", () => {
    expect(isFoundEmpty({ ...attack, loadState: "full" })).toBe(false);
  });

  it("isn't when a 1 does something else", () => {
    expect(isFoundEmpty({ ...attack, oneCanJam: true })).toBe(false);
    expect(isFoundEmpty({ ...attack, oneIsDamagingFailure: true })).toBe(false);
  });
});
