import { systemId } from "../constants";
import { getTranslated } from "../functions/getTranslated";
import { darknessText } from "../module/darkness/darknessText";
import { darknessValues } from "../module/darkness/rules";
import {
  darknessFlag,
  getSceneDarkness,
} from "../module/darkness/sceneDarkness";
import { settings } from "../settings/settings";

const fieldName = `flags.${systemId}.${darknessFlag}`;

/**
 * With the darkness rule on, add how dark a scene is to the Environment tab
 * of its config. It's named after a flag, so the form saves it.
 */
export function installSceneDarknessField(): void {
  Hooks.on("renderSceneConfig", (app, element) => {
    const tab = element.querySelector('.tab[data-tab="environment"]');
    if (
      !settings.useDarkness.get() ||
      tab === null ||
      tab.querySelector(`[name="${fieldName}"]`) !== null
    ) {
      return;
    }
    const current = getSceneDarkness(app.document);
    const select = foundry.applications.fields.createSelectInput({
      name: fieldName,
      value: current,
      options: darknessValues.map((value) => ({
        value,
        label: getTranslated(darknessText[value]),
      })),
    });
    const group = foundry.applications.fields.createFormGroup({
      label: getTranslated("DarknessForAttacks"),
      hint: getTranslated("DarknessForAttacksHint"),
      input: select,
      // ties the label to the input
      rootId: app.id,
    });
    const fieldset = document.createElement("fieldset");
    const legend = document.createElement("legend");
    legend.textContent = getTranslated("SystemName");
    fieldset.append(legend, group);
    tab.prepend(fieldset);
  });
}
