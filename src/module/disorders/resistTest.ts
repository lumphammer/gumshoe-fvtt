// What a PC's Stability test to resist a disorder would be (see `rules.ts`),
// from their data as it is

import type { SettingsView } from "../../settings/settingsView";
import { liveSettings } from "../../settings/settingsView";
import type { DifficultyModifier } from "../abilityTests/outcome";
import type { PCView, StabilityView } from "../actors/pcDerived";
import {
  getBondPointsOf,
  getBondsIn,
  getStabilityViewIn,
  getTestConditionsIn,
} from "../actors/pcDerived";
import { areBondsOn } from "../stability/settings";
import { getMaxUsefulResistSpend, getResistDifficulty } from "./rules";

export type ResistTest = {
  stability: StabilityView;
  /** with everything that changes it */
  difficulty: number;
  /** what's changed it, apart from the disorder itself */
  conditions: DifficultyModifier[];
  /** Stability points past this make no difference */
  maxUsefulSpend: number;
  /**
   * Bond points can go on any Stability test (Fall of DELTA GREEN, p. 120).
   * Broken ones are here too, so nobody goes looking for them.
   */
  bonds: { id: string; name: string; points: number; isBroken: boolean }[];
};

/**
 * Null if they have no Stability ability. The test's imposed, not a choice, so
 * the rules for zero-rated abilities don't apply.
 */
export function getResistTestIn(
  pc: PCView & { readonly type: "pc" },
  /** the disorder's own, unless the GM says otherwise this time */
  difficultyModifier: number,
  s: SettingsView = liveSettings,
): ResistTest | null {
  const stability = getStabilityViewIn(pc.items, s);
  if (stability === null) return null;
  const conditions = getTestConditionsIn(pc, stability.id, s);
  const difficulty = getResistDifficulty(difficultyModifier, conditions);
  return {
    stability,
    difficulty,
    conditions,
    maxUsefulSpend: getMaxUsefulResistSpend(difficulty),
    bonds: areBondsOn(s)
      ? getBondsIn(pc.items).map((bond) => ({
          id: bond._id ?? "",
          name: bond.name,
          ...getBondPointsOf(bond),
        }))
      : [],
  };
}
