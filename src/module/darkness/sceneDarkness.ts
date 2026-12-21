import { systemId } from "../../constants";
import { settings } from "../../settings/settings";
import type { Darkness } from "./rules";
import { isDarkness } from "./rules";

/** The scene flag for how dark it is, set in the scene's own config */
export const darknessFlag = "darkness";

/**
 * How dark a scene is for attacks made there, or "none" if the rule's off.
 * This is the GM's to say: Foundry's own darkness level is about how the map
 * looks.
 */
export function getSceneDarkness(scene: Scene | null | undefined): Darkness {
  if (!settings.useDarkness.get()) return "none";
  const flags = scene?.flags as
    | Record<string, Record<string, unknown> | undefined>
    | undefined;
  const darkness = flags?.[systemId]?.[darknessFlag];
  return isDarkness(darkness) ? darkness : "none";
}

/** Whether a token gives off light, so it can be seen in the dark */
export function isGivingOffLight(token: TokenDocument): boolean {
  const { bright, dim, negative } = token.light;
  return !negative && Math.max(bright, dim) > 0;
}
