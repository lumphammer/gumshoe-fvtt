import { getTranslated } from "../../functions/getTranslated";
import type { SettingsView } from "../../settings/settingsView";
import { liveSettings } from "../../settings/settingsView";
import { getStabilityStateName } from "../stability/settings";
import type { DifficultyModifier } from "./outcome";

/** What a Difficulty modifier is called on a card: "Shaken", "Exhausted" */
export function getDifficultyModifierName(
  modifier: DifficultyModifier,
  s: SettingsView = liveSettings,
): string {
  return modifier.kind === "stabilityState"
    ? getStabilityStateName(modifier.state, s)
    : getTranslated("Exhausted");
}
