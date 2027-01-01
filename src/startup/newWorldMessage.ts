import { defaultSystemPreset } from "../constants";
import { choosePreset } from "../components/settings/directions";
import { getInactivePresetModules } from "../functions/getInactivePresetModules";
import { getTranslated, getTranslatedHtml } from "../functions/getTranslated";
import { openSystemSettings } from "../module/SettingsClass";
import { runtimeConfig } from "../runtime";
import { assertGame } from "../functions/isGame";
import { systemLogger } from "../functions/utilities";

const buttonClass = "investigator-choose-your-game";

/**
 * Tell a new world's GMs where to choose their game, next to Foundry's own
 * tips for new worlds. Never throws: it's only a tip.
 */
export const postNewWorldMessage = async () => {
  try {
    await ChatMessage.implementation.create({
      whisper: ChatMessage.implementation
        .getWhisperRecipients("GM")
        .map(({ id }) => id),
      speaker: { alias: getTranslated("SystemName") },
      content: `
        <h4>${getTranslatedHtml("ChooseYourGame")}</h4>
        <p>${getTranslatedHtml("NewWorldMessage", {
          PresetName: runtimeConfig.presets[defaultSystemPreset].displayName,
        })}</p>
        ${
          getInactivePresetModules().length > 0
            ? `<p>${getTranslatedHtml("NewWorldInactiveModules")}</p>`
            : ""
        }
        <button type="button" class="${buttonClass}">
          ${getTranslatedHtml("ChooseYourGame")}
        </button>
      `,
    });
  } catch (error) {
    systemLogger.error("Could not post the message for a new world", error);
  }
};

const canChangeSettings = () => {
  assertGame(game);
  return game.user?.can("SETTINGS_MODIFY") ?? false;
};

/** Make the button in the message work. */
export const installNewWorldMessageHandler = () => {
  Hooks.on(
    "renderChatMessageHTML",
    (_message: ChatMessage, html: HTMLElement) => {
      const button = html.querySelector<HTMLElement>(`button.${buttonClass}`);
      if (!button) return;
      // it's whispered to assistants too, who may not be allowed
      // or Foundry takes the keyboard's Space and Tab for itself
      Object.assign(button.dataset, { keyboardFocus: "" });
      button.hidden = !canChangeSettings();
      button.addEventListener("click", () => {
        if (canChangeSettings()) void openSystemSettings(choosePreset());
      });
    },
  );
};
