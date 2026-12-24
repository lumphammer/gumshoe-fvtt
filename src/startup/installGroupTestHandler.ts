import * as constants from "../constants";
import { assertGame } from "../functions/isGame";
import { systemLogger } from "../functions/utilities";
import {
  performGroupTestRequest,
  warnGroupTestFailed,
} from "../module/groupTests/groupTests";
import type { RequestGroupTestArgs } from "../types";

/**
 * On the active GM's client: post and change group test cards for everyone
 * else (see `module/groupTests`).
 */
export function installGroupTestHandler(): void {
  Hooks.once("ready", () => {
    Hooks.on(
      constants.requestGroupTest,
      ({ request }: RequestGroupTestArgs, requestingUserId: string) => {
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
        performGroupTestRequest(request, user).catch((error: unknown) => {
          systemLogger.error("Failed to change a group test", error);
          warnGroupTestFailed();
        });
      },
    );
  });
}
