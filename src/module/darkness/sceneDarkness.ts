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

/**
 * Whether a token gives off light, so it can be seen in the dark. The same
 * rules as Foundry's `Token#emitsLight`, but that needs the token's scene to be
 * on this client's canvas, and the GM adding a player's targets may be
 * looking at another.
 */
export function isGivingOffLight(token: TokenDocument): boolean {
  const { bright, dim, negative, darkness } = token.light;
  const level = token.parent?.environment.darknessLevel ?? 0;
  return (
    !token.hidden &&
    !negative &&
    Math.max(bright, dim) > 0 &&
    level >= darkness.min &&
    level <= darkness.max &&
    !token.hasStatusEffect(CONFIG.specialStatusEffects.BURROW)
  );
}
