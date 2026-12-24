import { systemId } from "../constants";
import { assertGame } from "../functions/isGame";
import { systemLogger } from "../functions/utilities";
import { countMissedTests, countTest } from "../module/challenges/challenges";
import { startChallengeOrWarn } from "../module/challenges/startChallenge";
import { settings } from "../settings/settings";

const report = (error: unknown) => {
  systemLogger.error("Failed to change a continuing challenge", error);
  ui.notifications?.error(String(error));
};

/**
 * Continuing challenges (see `module/challenges`): the GM's button to start
 * one, with the token controls, and counting the tests made towards them, on
 * the active GM's client.
 */
export function installChallengeHandler(): void {
  Hooks.on("getSceneControlButtons", (controls) => {
    assertGame(game);
    const tools = controls["tokens"]?.tools;
    if (!tools) return;
    tools[`${systemId}Challenge`] = {
      name: `${systemId}Challenge`,
      title: "investigator.StartAContinuingChallenge",
      icon: "fa-solid fa-mountain",
      order: Object.keys(tools).length + 1,
      button: true,
      // Moribund World's tests don't have a margin
      visible: game.user.isGM && !settings.useMwStyleAbilities.get(),
      onChange: () => startChallengeOrWarn(),
    };
  });

  Hooks.once("ready", () => {
    const countMissed = () => {
      countMissedTests().catch(report);
    };
    const count = (message: ChatMessage) => {
      countTest(message).catch(report);
    };
    countMissed();
    // (this may be the active GM now)
    Hooks.on("userConnected", countMissed);
    Hooks.on("createChatMessage", count);
    Hooks.on("updateChatMessage", count);
  });
}
