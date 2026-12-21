import { getTranslated } from "../functions/getTranslated";
import { systemLogger } from "../functions/utilities";
import { isPCActor } from "../module/actors/pc";
import { getHealth } from "../module/attacks/health";
import {
  strainOption,
  updateConsciousnessTest,
} from "../module/consciousness/consciousnessTest";
import { settings } from "../settings/settings";
import { watchHealth } from "./watchHealth";

/**
 * With the rule on, call for a consciousness test when a PC's Health first
 * drops below 0, or first leaves them Seriously Wounded (see
 * `module/consciousness`). NPCs' are up to the GM.
 */
export function installConsciousnessHandler(): void {
  watchHealth({
    key: "investigatorConsciousnessHealthBefore",
    isWatched: (actor, options) =>
      isPCActor(actor) &&
      // (with the rule off, a test still to be made is dropped)
      (settings.useConsciousnessTests.get() ||
        actor.system.consciousnessTestId !== null) &&
      !(options as Record<string, unknown>)[strainOption],
    onChange: (actor, before) => {
      const after = getHealth(actor);
      if (!isPCActor(actor) || after === null) return;
      updateConsciousnessTest(actor, before, after).catch((error: unknown) => {
        systemLogger.error("Failed to call for a consciousness test", error);
        ui.notifications?.error(
          getTranslated("ConsciousnessTestFailed", {
            ActorName: actor.name ?? "",
          }),
        );
      });
    },
  });
}
