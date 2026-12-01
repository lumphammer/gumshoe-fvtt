import { describe, expect, it } from "vitest";

import type { AbilityZeroRatedSetting, ZeroRatedSettings } from "./rules";
import {
  canUseAbility,
  forgivingZeroRatedRules,
  getZeroRatedRules,
  hasZeroRatedPenalties,
  migrateHideIfZeroRated,
} from "./rules";

// Trail of Cthulhu: you can't test without a rating, but anyone can fight,
// badly
const settings: ZeroRatedSettings = {
  zeroRatedTests: { ...forgivingZeroRatedRules, needsRating: true },
  zeroRatedAttacks: {
    ...forgivingZeroRatedRules,
    oneIsDamagingFailure: true,
    damageModifier: -2,
  },
};

const worldRules: AbilityZeroRatedSetting = {
  ...forgivingZeroRatedRules,
  useWorldRules: true,
};

describe("getZeroRatedRules", () => {
  it("has none for a rated ability, even with an empty pool", () => {
    expect(
      getZeroRatedRules({ rating: 1, zeroRated: worldRules }, "test", settings),
    ).toBeNull();
  });

  it("follows the world's rules for tests and for attacks", () => {
    const ability = { rating: 0, zeroRated: worldRules };
    expect(getZeroRatedRules(ability, "test", settings)).toEqual({
      ...forgivingZeroRatedRules,
      needsRating: true,
    });
    expect(getZeroRatedRules(ability, "attack", settings)).toEqual({
      ...forgivingZeroRatedRules,
      oneIsDamagingFailure: true,
      damageModifier: -2,
    });
  });

  it("follows an ability's own rules, for tests and attacks alike", () => {
    const ability = {
      rating: 0,
      zeroRated: {
        useWorldRules: false,
        needsRating: false,
        difficultyModifier: 2,
        oneIsDamagingFailure: false,
        damageModifier: -1,
      },
    };
    expect(getZeroRatedRules(ability, "attack", settings)).toEqual({
      needsRating: false,
      difficultyModifier: 2,
      oneIsDamagingFailure: false,
      damageModifier: -1,
    });
    // a test doesn't do damage
    expect(getZeroRatedRules(ability, "test", settings)).toEqual({
      needsRating: false,
      difficultyModifier: 2,
      oneIsDamagingFailure: false,
      damageModifier: 0,
    });
  });

  it("ignores the penalties of rules which need a rating", () => {
    const ability = {
      rating: 0,
      zeroRated: {
        useWorldRules: false,
        needsRating: true,
        difficultyModifier: 2,
        oneIsDamagingFailure: true,
        damageModifier: -2,
      },
    };
    expect(getZeroRatedRules(ability, "attack", settings)).toEqual({
      ...forgivingZeroRatedRules,
      needsRating: true,
    });
    expect(canUseAbility(ability, "attack", settings)).toBe(false);
  });

  it("uses the world's rules for an ability without any", () => {
    expect(canUseAbility({ rating: 0 }, "test", settings)).toBe(false);
    expect(canUseAbility({ rating: 0 }, "attack", settings)).toBe(true);
  });
});

describe("hasZeroRatedPenalties", () => {
  it("is true only for usable rules which make the roll worse", () => {
    expect(hasZeroRatedPenalties(null)).toBe(false);
    expect(hasZeroRatedPenalties(forgivingZeroRatedRules)).toBe(false);
    expect(
      hasZeroRatedPenalties({ ...forgivingZeroRatedRules, needsRating: true }),
    ).toBe(false);
    expect(
      hasZeroRatedPenalties({
        ...forgivingZeroRatedRules,
        difficultyModifier: 2,
      }),
    ).toBe(true);
    expect(
      hasZeroRatedPenalties({
        ...forgivingZeroRatedRules,
        oneIsDamagingFailure: true,
      }),
    ).toBe(true);
    expect(
      hasZeroRatedPenalties({ ...forgivingZeroRatedRules, damageModifier: -2 }),
    ).toBe(true);
  });
});

describe("migrateHideIfZeroRated", () => {
  it("makes an ability which hid itself need a rating", () => {
    const source: Record<string, unknown> = { rating: 0, hideIfZeroRated: 1 };
    migrateHideIfZeroRated(source);
    expect(source).toEqual({
      rating: 0,
      zeroRated: {
        ...forgivingZeroRatedRules,
        useWorldRules: false,
        needsRating: true,
      },
    });
  });

  it("makes one which didn't follow the world's rules", () => {
    const source: Record<string, unknown> = { hideIfZeroRated: false };
    migrateHideIfZeroRated(source);
    expect(source).toEqual({ zeroRated: worldRules });
  });

  it("keeps what's been saved of the new rules since", () => {
    // stored data keeps the old flag next to a partial update's changes
    const source: Record<string, unknown> = {
      hideIfZeroRated: true,
      zeroRated: { difficultyModifier: 2 },
    };
    migrateHideIfZeroRated(source);
    expect(source).toEqual({
      zeroRated: {
        ...forgivingZeroRatedRules,
        useWorldRules: false,
        needsRating: true,
        difficultyModifier: 2,
      },
    });
  });

  it("leaves data without the old flag alone, such as a partial update", () => {
    const source: Record<string, unknown> = {
      zeroRated: { needsRating: false },
    };
    migrateHideIfZeroRated(source);
    expect(source).toEqual({ zeroRated: { needsRating: false } });
  });
});
