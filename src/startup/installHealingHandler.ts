import { getTranslated } from "../functions/getTranslated";
import { systemLogger } from "../functions/utilities";
import { performHealing } from "../module/healing/healing";
import { isHealingMessage } from "../module/healing/HealingMessageModel";

/** Do what healing cards ask, on the GM's client (see `module/healing`) */
export function installHealingHandler(): void {
  Hooks.on("createChatMessage", (message: ChatMessage) => {
    if (!isHealingMessage(message)) return;
    performHealing(message).catch((error: unknown) => {
      systemLogger.error("Failed to heal someone", error);
      ui.notifications?.error(
        getTranslated("HealingFailed", {
          PatientName: message.system.patientName,
        }),
      );
    });
  });
}
