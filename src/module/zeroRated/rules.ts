// Using a General ability you have a rating of 0 in. Pure functions: keep
// Foundry out of this file.
//
// The GUMSHOE SRD (p. 55) offers a choice: "forgiving" (anyone can test
// anything) or "unforgiving" (you can't test an ability you have no rating
// in). Most games pick unforgiving, but let anyone fight badly ("Fighting
// Without Abilities": -2 damage, and with a firearm a 1 hits an ally), and
// many soften it: +2 Difficulty (TimeWatch), -2 to the roll (Mutant City
// Blues), or a 1 being a damaging failure (Night's Black Agents, Fall of DELTA
// GREEN). So the world has rules for tests and for attacks, and an ability can
// have its own.

import type { ZeroRatedRules } from "@lumphammer/investigator-fvtt-types";

export type { ZeroRatedRules };

/** what the ability is being used for */
export type ZeroRatedUse = "test" | "attack";

/** The forgiving rule: anyone can use anything, with no penalty */
export const forgivingZeroRatedRules: ZeroRatedRules = {
  needsRating: false,
  difficultyModifier: 0,
  oneIsDamagingFailure: false,
  damageModifier: 0,
};

/** An ability's own setting: the world's rules, or its own */
export type AbilityZeroRatedSetting = ZeroRatedRules & {
  useWorldRules: boolean;
};

/** The world's rules, as settings */
export type ZeroRatedSettings = {
  readonly zeroRatedTests: Readonly<ZeroRatedRules>;
  readonly zeroRatedAttacks: Readonly<ZeroRatedRules>;
};

/** Is this a rating of 0 (a rating, not a pool)? */
export function isZeroRated(rating: number): boolean {
  return rating <= 0;
}

/**
 * The rules for using an ability for something, ignoring its rating: its own,
 * or the world's. A test never changes damage, and an ability which needs a
 * rating has no other rules to follow.
 */
export function getZeroRatedRulesFor(
  zeroRated: Readonly<AbilityZeroRatedSetting> | undefined,
  use: ZeroRatedUse,
  s: ZeroRatedSettings,
): ZeroRatedRules {
  const rules =
    zeroRated === undefined || zeroRated.useWorldRules
      ? use === "test"
        ? s.zeroRatedTests
        : s.zeroRatedAttacks
      : zeroRated;
  if (rules.needsRating) {
    return { ...forgivingZeroRatedRules, needsRating: true };
  }
  return {
    needsRating: false,
    difficultyModifier: rules.difficultyModifier,
    oneIsDamagingFailure: rules.oneIsDamagingFailure,
    damageModifier: use === "test" ? 0 : rules.damageModifier,
  };
}

/**
 * The rules for using an ability for something: null if it has a rating, so
 * none apply
 */
export function getZeroRatedRules(
  system: {
    readonly rating: number;
    readonly zeroRated?: Readonly<AbilityZeroRatedSetting>;
  },
  use: ZeroRatedUse,
  s: ZeroRatedSettings,
): ZeroRatedRules | null {
  return isZeroRated(system.rating)
    ? getZeroRatedRulesFor(system.zeroRated, use, s)
    : null;
}

/** Can the ability be used for this at all? */
export function canUseAbility(
  system: Parameters<typeof getZeroRatedRules>[0],
  use: ZeroRatedUse,
  s: ZeroRatedSettings,
): boolean {
  return getZeroRatedRules(system, use, s)?.needsRating !== true;
}

/** As Foundry's `BooleanField` reads a value: some packs stored the flag as 1 */
function castToBoolean(value: unknown): boolean {
  if (typeof value === "string") return value === "true";
  if (typeof value === "object") return false;
  return Boolean(value);
}

/**
 * General abilities used to have a `hideIfZeroRated` flag, which only hid them
 * on the sheet. An ability with it set now needs a rating; one without it
 * follows the world's rules. Every key `zeroRated` is missing is filled in from
 * it, so this works on stored data, which keeps the old flag (Foundry never
 * removes it) next to whatever parts of `zeroRated` have been saved since. A
 * partial update without the old flag is left alone.
 */
export function migrateHideIfZeroRated(source: Record<string, unknown>): void {
  if (!("hideIfZeroRated" in source)) return;
  const hide = castToBoolean(source["hideIfZeroRated"]);
  const stored = source["zeroRated"];
  const legacy: AbilityZeroRatedSetting = {
    ...forgivingZeroRatedRules,
    useWorldRules: !hide,
    needsRating: hide,
  };
  source["zeroRated"] = {
    ...legacy,
    ...(typeof stored === "object" && stored !== null ? stored : {}),
  };
  delete source["hideIfZeroRated"];
}

/** Do these rules make the roll any worse (so the tester should be warned)? */
export function hasZeroRatedPenalties(
  rules: ZeroRatedRules | null,
): rules is ZeroRatedRules {
  return (
    rules !== null &&
    !rules.needsRating &&
    (rules.difficultyModifier !== 0 ||
      rules.oneIsDamagingFailure ||
      rules.damageModifier !== 0)
  );
}
