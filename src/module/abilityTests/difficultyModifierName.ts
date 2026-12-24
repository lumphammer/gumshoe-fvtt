import { getTranslated } from "../../functions/getTranslated";
import type { SettingsView } from "../../settings/settingsView";
import { liveSettings } from "../../settings/settingsView";
import { getStabilityStateName } from "../stability/settings";
import type { DifficultyModifier } from "./outcome";

/**
 * What a Difficulty modifier is called on a card: "Shaken", "Exhausted",
 * "Hurt", "Surprised", "Piggybacking", "Raised",
 * "Zero-rated"
 */
export function getDifficultyModifierName(
  modifier: DifficultyModifier,
  s: SettingsView = liveSettings,
): string {
  switch (modifier.kind) {
    case "stabilityState":
      return getStabilityStateName(modifier.state, s);
    case "exhausted":
      return getTranslated("Exhausted");
    case "hurt":
      return getTranslated("WoundStateHurt");
    case "surprised":
      return getTranslated("Surprised");
    case "piggybacking":
      return getTranslated("Piggybacking");
    case "raised":
      return getTranslated("Raised");
    case "zeroRated":
      return getTranslated("Zero-rated");
  }
}
