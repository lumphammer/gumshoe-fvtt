import * as constants from "../constants";
import { assertGame } from "../functions/isGame";
import { systemLogger } from "../functions/utilities";
import { isAbilityTestMessage } from "../module/abilityTests/AbilityTestMessageModel";
import {
  performGroupTestRequest,
  settleAllGroupTests,
  settleGroupTest,
  warnGroupTestFailed,
} from "../module/groupTests/groupTests";
import type { RequestGroupTestArgs } from "../types";

/**
 * On the active GM's client: post and change group test cards for everyone
 * else, and keep them in line with the tests made from them (see
 * `module/groupTests`).
 */
export function installGroupTestHandler(): void {
  const report = (error: unknown) => {
    systemLogger.error("Failed to change a group test", error);
    warnGroupTestFailed();
  };

  Hooks.once("ready", () => {
    // a test was made, or withdrawn: a withdrawal may have been while there
    // was no GM around, so a GM looks at them all on arriving
    const settleAll = (isArriving: boolean) => {
      settleAllGroupTests(isArriving).catch(report);
    };
    const settle = (message: ChatMessage, userId: string) => {
      if (isAbilityTestMessage(message) && message.system.groupTestId !== "") {
        settleGroupTest(message.system.groupTestId, userId).catch(report);
      }
    };
    settleAll(true);
    Hooks.on("userConnected", (_user: User, connected: boolean) => {
      if (!connected) settleAll(false);
    });
    Hooks.on(
      "createChatMessage",
      (message: ChatMessage, _options: unknown, userId: string) =>
        settle(message, userId),
    );
    Hooks.on(
      "updateChatMessage",
      (
        message: ChatMessage,
        _change: unknown,
        _options: unknown,
        userId: string,
      ) => settle(message, userId),
    );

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
        performGroupTestRequest(request, user).catch(report);
      },
    );
  });
}
