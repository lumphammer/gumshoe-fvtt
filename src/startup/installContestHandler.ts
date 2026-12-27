import { systemId } from "../constants";
import { assertGame } from "../functions/isGame";
import { systemLogger } from "../functions/utilities";
import {
  countContestTest,
  countMissedContestTests,
} from "../module/contests/contests";
import { startContestOrWarn } from "../module/contests/startContest";
import { settings } from "../settings/settings";

const report = (error: unknown) => {
  systemLogger.error("Failed to change a contest", error);
  ui.notifications?.error(String(error));
};

/**
 * Contests (see `module/contests`): the GM's button to start one, with the
 * token controls, and counting the tests made in them, on the active GM's
 * client.
 */
export function installContestHandler(): void {
  Hooks.on("getSceneControlButtons", (controls) => {
    assertGame(game);
    const tools = controls["tokens"]?.tools;
    if (!tools) return;
    tools[`${systemId}Contest`] = {
      name: `${systemId}Contest`,
      title: "investigator.StartAContest",
      icon: "fa-solid fa-person-running",
      order: Object.keys(tools).length + 1,
      button: true,
      // Moribund World's tests don't have a margin
      visible: game.user.isGM && !settings.useMwStyleAbilities.get(),
      onChange: () => startContestOrWarn(),
    };
  });

  Hooks.once("ready", () => {
    const countMissed = () => {
      countMissedContestTests().catch(report);
    };
    const count = (message: ChatMessage) => {
      countContestTest(message).catch(report);
    };
    countMissed();
    // (this may be the active GM now)
    Hooks.on("userConnected", countMissed);
    Hooks.on("createChatMessage", count);
    Hooks.on("updateChatMessage", count);
  });
}
