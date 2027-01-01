import { defaultSystemPreset } from "../constants";
import { choosePreset } from "../components/settings/directions";
import { getTranslated, getTranslatedHtml } from "../functions/getTranslated";
import { openSystemSettings } from "../module/SettingsClass";
import { runtimeConfig } from "../runtime";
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
        <button type="button" class="${buttonClass}">
          ${getTranslatedHtml("ChooseYourGame")}
        </button>
      `,
    });
  } catch (error) {
    systemLogger.error("Could not post the message for a new world", error);
  }
};

/** Make the button in the message work. */
export const installNewWorldMessageHandler = () => {
  Hooks.on(
    "renderChatMessageHTML",
    (_message: ChatMessage, html: HTMLElement) => {
      html
        .querySelector(`button.${buttonClass}`)
        ?.addEventListener("click", () => {
          void openSystemSettings(choosePreset());
        });
    },
  );
};
