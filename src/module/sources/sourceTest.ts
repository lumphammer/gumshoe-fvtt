// What a PC's Stability test with a Source would be (see `rules.ts`), from
// their data as it is

import type { SettingsView } from "../../settings/settingsView";
import { liveSettings } from "../../settings/settingsView";
import type { DifficultyModifier } from "../abilityTests/outcome";
import { getTestDifficulty } from "../abilityTests/outcome";
import type { PCView, StabilityView } from "../actors/pcDerived";
import {
  getRatedAbilitiesInCategory,
  getSpendConditionsIn,
  getStabilityAbilityIn,
  getStabilityViewIn,
  getTestConditionsIn,
} from "../actors/pcDerived";
import type { ZeroRatedRules } from "../zeroRated/rules";
import { getZeroRatedRules } from "../zeroRated/rules";
import { getMaxUsefulSpend, sourceTestDifficulty } from "./rules";

export type SourceTest = {
  stability: StabilityView;
  /** testing it is a choice, so the rules for zero-rated abilities apply */
  zeroRated: ZeroRatedRules | null;
  /** with everything that changes it */
  difficulty: number;
  /** what's changed it, apart from being zero-rated */
  conditions: DifficultyModifier[];
  /** Stability points past this make no difference */
  maxUsefulSpend: number;
  /** what the point can come from. Some may have none left. */
  abilities: { id: string; name: string; pool: number }[];
  /** too Shaken or Hurt to spend Investigative points, unless the GM says */
  isInNoStateToSpend: boolean;
};

/** Null if they have no Stability ability */
export function getSourceTestIn(
  pc: PCView & { readonly type: "pc" },
  s: SettingsView = liveSettings,
): SourceTest | null {
  const ability = getStabilityAbilityIn(pc.items, s);
  const stability = getStabilityViewIn(pc.items, s);
  if (ability === undefined || stability === null) return null;
  const zeroRated = getZeroRatedRules(
    { rating: stability.rating, zeroRated: ability.system.zeroRated },
    "test",
    s,
  );
  const conditions = getTestConditionsIn(pc, stability.id, s);
  const difficulty =
    getTestDifficulty(sourceTestDifficulty, conditions) +
    (zeroRated?.difficultyModifier ?? 0);
  return {
    stability,
    zeroRated,
    difficulty,
    conditions,
    maxUsefulSpend: getMaxUsefulSpend({
      difficulty,
      oneAlwaysFails: zeroRated?.oneIsDamagingFailure ?? false,
    }),
    abilities: getRatedAbilitiesInCategory(
      pc.items,
      s.sourceTestSpendCategory,
    ).map(({ _id, name, system }) => ({
      id: _id ?? "",
      name,
      pool: system.pool ?? 0,
    })),
    isInNoStateToSpend: getSpendConditionsIn(pc, s).length > 0,
  };
}
