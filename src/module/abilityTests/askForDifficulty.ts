// The GM's prompt for a Difficulty, when a player asks for one before rolling

import { getTranslated } from "../../functions/getTranslated";
import { signed } from "../../functions/signed";
import { DialogV2 } from "../../fvtt-exports";
import { settings } from "../../settings/settings";
import { getDifficultyModifierName } from "./difficultyModifierName";
import type { AbilityTestMessage } from "./AbilityTestMessageModel";
import { summariseDraws } from "./draws";
import { editAbilityTest } from "./editAbilityTest";
import {
  formatAbilityDraw,
  formatAssists,
  formatPoolSpend,
  formatSpend,
} from "./formatDraws";
import {
  difficultyChoices,
  fromStoredDifficultyModifiers,
  standardDifficulty,
} from "./outcome";

/** one prompt per request */
const openDialogs = new Map<string, DialogV2>();

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  return el;
}

/**
 * The prompt's content. Built through the DOM, because the names in it are
 * user-supplied.
 */
function buildContent(message: AbilityTestMessage): string {
  const {
    abilityName,
    spend,
    rollPerPoint,
    draws,
    assists,
    difficultyModifiers,
  } = message.system;
  const { bonds, abilities, pools } = summariseDraws(draws);
  const wrapper = element("div");
  wrapper.append(
    element(
      "p",
      getTranslated("ActorNameIsTestingAbilityName", {
        ActorName: message.alias,
        AbilityName: abilityName,
      }),
    ),
  );
  const spends = [
    `${abilityName} ${formatSpend(spend, rollPerPoint)}`,
    ...bonds.map(({ name, spend }) => `${name} ${spend}`),
  ];
  wrapper.append(
    element("p", `${getTranslated("Spent")}: ${spends.join(", ")}`),
  );
  for (const ability of abilities) {
    wrapper.append(element("p", formatAbilityDraw(ability)));
  }
  for (const pool of pools) {
    wrapper.append(element("p", formatPoolSpend(pool, rollPerPoint)));
  }
  if (assists.length > 0) {
    wrapper.append(element("p", formatAssists(assists)));
  }
  for (const modifier of fromStoredDifficultyModifiers(difficultyModifiers)) {
    wrapper.append(
      element(
        "p",
        getTranslated("DifficultyModifierReminder", {
          Name: getDifficultyModifierName(modifier),
          Modifier: signed(modifier.amount),
        }),
      ),
    );
  }
  const label = element("label");
  label.className = "form-group";
  label.append(element("span", getTranslated("Difficulty")));
  const select = element("select");
  select.name = "difficulty";
  // if the default is to ask, start from the usual
  const defaultDifficulty =
    settings.defaultTestDifficulty.get() ?? standardDifficulty;
  for (const difficulty of difficultyChoices(defaultDifficulty)) {
    const option = element("option", String(difficulty));
    option.value = String(difficulty);
    // the attribute, not the property: this is serialised
    option.defaultSelected = difficulty === defaultDifficulty;
    select.append(option);
  }
  label.append(select);
  wrapper.append(label);
  return wrapper.outerHTML;
}

/**
 * Ask the GM for the Difficulty of a requested test. Closing the prompt
 * leaves the request waiting: the GM can answer it from its card.
 */
export function askForDifficulty(message: AbilityTestMessage): void {
  const id = message.id ?? "";
  if (openDialogs.has(id)) return;
  const dialog = new DialogV2({
    window: { title: getTranslated("SetADifficulty") },
    content: buildContent(message),
    buttons: [
      {
        action: "roll",
        label: getTranslated("Roll"),
        icon: "fas fa-dice",
        // Foundry's primary button
        class: "bright",
        default: true,
        callback: (_event, button) => {
          const select = button.form?.elements.namedItem("difficulty");
          const base =
            select instanceof HTMLSelectElement ? Number(select.value) : NaN;
          if (Number.isInteger(base)) {
            void editAbilityTest(message, { kind: "roll", base });
          }
        },
      },
      {
        action: "rollWithout",
        label: getTranslated("Roll without a Difficulty"),
        icon: "fas fa-dice-d6",
        callback: () => {
          void editAbilityTest(message, { kind: "roll", base: null });
        },
      },
      {
        action: "cancel",
        label: getTranslated("Cancel test"),
        icon: "fas fa-ban",
        callback: () => {
          void editAbilityTest(message, { kind: "cancel" });
        },
      },
    ],
  });
  openDialogs.set(id, dialog);
  dialog.addEventListener("close", () => openDialogs.delete(id));
  void dialog.render({ force: true });
}

/** Close the prompt for a request which has been settled some other way */
export function closeDifficultyPrompt(messageId: string): void {
  void openDialogs.get(messageId)?.close();
}
