import * as constants from "../constants";
import { getTranslated } from "../functions/getTranslated";
import { assertGame } from "../functions/isGame";
import { systemLogger } from "../functions/utilities";
import { performHealing } from "../module/healing/healing";
import type { RequestHealingArgs } from "../types";

/**
 * On the active GM's client: heal people (or undo it) for everyone else (see
 * `module/healing`).
 */
export function installHealingHandler(): void {
  Hooks.once("ready", () => {
    Hooks.on(
      constants.requestHealing,
      ({ request }: RequestHealingArgs, requestingUserId: string) => {
        assertGame(game);
        const user = game.users.get(requestingUserId);
        // the GM's own don't come this way
        if (
          !game.user.isActiveGM ||
          requestingUserId === game.userId ||
          !user
        ) {
          return;
        }
        performHealing(request, user).catch((error: unknown) => {
          systemLogger.error("Failed to heal someone", error);
          ui.notifications?.error(getTranslated("HealingFailed"));
        });
      },
    );
  });
}
