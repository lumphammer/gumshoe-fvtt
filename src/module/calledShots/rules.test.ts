import { describe, expect, it } from "vitest";

import { canCallShot, getCalledShot, isUnarmedAbility } from "./rules";

const throat = {
  name: "Throat",
  hitThreshold: 3,
  weaponDamage: 2,
  unarmedDamage: 2,
};
const heart = {
  name: "Heart",
  hitThreshold: 3,
  weaponDamage: 3,
  unarmedDamage: 0,
};
const eye = { name: "Eye", hitThreshold: 4, weaponDamage: 0, unarmedDamage: 3 };

const pistol = { isUnarmed: false, isGunfire: true, usesLethality: false };
const knife = { isUnarmed: false, isGunfire: false, usesLethality: false };
const fist = { isUnarmed: true, isGunfire: false, usesLethality: false };

describe("getCalledShot", () => {
  it("adds a weapon's damage", () => {
    expect(
      getCalledShot(heart, { ...pistol, rangeName: "close range" }),
    ).toEqual({ name: "Heart", hitThresholdModifier: 3, damageModifier: 3 });
  });

  it("adds an unarmed blow's damage, in different places", () => {
    const at = { ...fist, rangeName: "point blank" };
    expect(getCalledShot(eye, at).damageModifier).toBe(3);
    expect(getCalledShot(throat, at).damageModifier).toBe(2);
    expect(getCalledShot(heart, at).damageModifier).toBe(0);
  });

  it("does no more damage with a gun at point blank, but is still harder", () => {
    expect(
      getCalledShot(heart, { ...pistol, rangeName: "point blank" }),
    ).toEqual({ name: "Heart", hitThresholdModifier: 3, damageModifier: 0 });
  });

  it("does no more damage with Lethality, which only uses the die", () => {
    expect(
      getCalledShot(heart, {
        ...pistol,
        usesLethality: true,
        rangeName: "close range",
      }),
    ).toEqual({ name: "Heart", hitThresholdModifier: 3, damageModifier: 0 });
  });

  it("does more damage with a blade at point blank", () => {
    expect(
      getCalledShot(heart, { ...knife, rangeName: "point blank" })
        .damageModifier,
    ).toBe(3);
  });
});

describe("isUnarmedAbility", () => {
  it("matches the name, whatever its case", () => {
    expect(isUnarmedAbility("Hand-to-Hand", "hand-to-hand ")).toBe(true);
    expect(isUnarmedAbility("Weapons", "Hand-to-Hand")).toBe(false);
  });

  it("matches nothing when there isn't one", () => {
    expect(isUnarmedAbility("", "")).toBe(false);
  });
});

it("only aims single shots", () => {
  expect(canCallShot("single")).toBe(true);
  expect(canCallShot("burst")).toBe(false);
  expect(canCallShot("fullAuto")).toBe(false);
});
