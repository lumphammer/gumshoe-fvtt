// What a PC's Stability test with a Source would be (see `rules.ts`), from
// their data as it is

import type { SettingsView } from "../../settings/settingsView";
import { liveSettings } from "../../settings/settingsView";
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
import { sourceTestDifficulty } from "./rules";

export type SourceTest = {
  stability: StabilityView;
  /** testing it is a choice, so the rules for zero-rated abilities apply */
  zeroRated: ZeroRatedRules | null;
  /** with everything that changes it */
  difficulty: number;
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
  return {
    stability,
    zeroRated,
    difficulty:
      getTestDifficulty(
        sourceTestDifficulty,
        getTestConditionsIn(pc, stability.id, s),
      ) + (zeroRated?.difficultyModifier ?? 0),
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
