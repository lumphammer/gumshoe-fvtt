// The GM's prompt to start a continuing challenge, which posts its card

import { systemId } from "../../constants";
import { buildAbilityCardContent } from "../../functions/buildAbilityCardContent";
import { getTranslated } from "../../functions/getTranslated";
import { assertGame } from "../../functions/isGame";
import { systemLogger } from "../../functions/utilities";
import { DialogV2 } from "../../fvtt-exports";
import { settings } from "../../settings/settings";
import { difficultyChoices, standardDifficulty } from "../abilityTests/outcome";
import type { GeneralAbilityItem } from "../items/generalAbility";
import { isGeneralAbilityItem } from "../items/generalAbility";
import { defaultChallengeDifficulty } from "./rules";

/** Every General ability in the world that can be tested */
function getAbilities(): GeneralAbilityItem[] {
  assertGame(game);
  return game.actors.contents
    .flatMap((actor): Item[] => actor.items.contents)
    .filter(isGeneralAbilityItem)
    .filter(({ system }) => !system.isPushPool);
}

/** Their names, each once */
function getAbilityNames(): string[] {
  const names = new Set(getAbilities().map(({ name }) => name ?? ""));
  return [...names].sort((a, b) => a.localeCompare(b, game.i18n?.lang));
}

/** Those which players mustn't know the Difficulty of */
const getSecretAbilities = (abilityNames: readonly string[]): string[] =>
  abilityNames.filter((name) =>
    getAbilities().some(
      (ability) => ability.name === name && ability.system.alwaysHideDifficulty,
    ),
  );

function field(label: string, input: HTMLElement, hint?: string): HTMLElement {
  const group = document.createElement("div");
  group.className = "form-group";
  const labelElement = document.createElement("label");
  labelElement.textContent = getTranslated(label);
  input.id = `${systemId}-challenge-${input.getAttribute("name")}`;
  labelElement.htmlFor = input.id;
  const fields = document.createElement("div");
  fields.className = "form-fields";
  fields.append(input);
  group.append(labelElement, fields);
  if (hint !== undefined) {
    const hintElement = document.createElement("p");
    hintElement.className = "hint";
    hintElement.textContent = getTranslated(hint);
    group.append(hintElement);
  }
  return group;
}

/** Built through the DOM, because the abilities' names are user-supplied */
function buildContent(): string {
  const name = document.createElement("input");
  name.type = "text";
  name.name = "name";
  name.setAttribute("autofocus", "");
  name.placeholder = getTranslated("ContinuingChallenge");

  const challengeDifficulty = document.createElement("input");
  challengeDifficulty.type = "number";
  challengeDifficulty.name = "challengeDifficulty";
  challengeDifficulty.min = "1";
  challengeDifficulty.step = "1";
  challengeDifficulty.required = true;
  // attributes, not properties, for what's picked: this is serialised
  challengeDifficulty.defaultValue = String(defaultChallengeDifficulty);

  const testDifficulty = document.createElement("select");
  testDifficulty.name = "testDifficulty";
  for (const difficulty of difficultyChoices()) {
    const option = document.createElement("option");
    option.value = String(difficulty);
    option.textContent = String(difficulty);
    option.defaultSelected = difficulty === standardDifficulty;
    testDifficulty.append(option);
  }

  // Foundry's own: a menu to add from, and a tag for each
  const abilityNames = document.createElement("multi-select");
  abilityNames.setAttribute("name", "abilityNames");
  for (const ability of getAbilityNames()) {
    const option = document.createElement("option");
    option.value = ability;
    option.textContent = ability;
    abilityNames.append(option);
  }

  const hidden = document.createElement("input");
  hidden.type = "checkbox";
  hidden.name = "hidden";
  hidden.defaultChecked = settings.hideTestDifficulty.get();

  const wrapper = document.createElement("div");
  wrapper.append(
    field("Name", name),
    field(
      "ChallengeDifficulty",
      challengeDifficulty,
      "ChallengeDifficultyHint",
    ),
    field("DifficultyOfEachTest", testDifficulty),
    field("ChallengeAbilities", abilityNames, "ChallengeAbilitiesHint"),
    field("HideTheNumbers", hidden, "HideTheNumbersHint"),
  );
  return wrapper.innerHTML;
}

type ChallengeOptions = {
  name: string;
  challengeDifficulty: number;
  testDifficulty: number;
  abilityNames: string[];
  hidden: boolean;
};

function readForm(form: HTMLFormElement): ChallengeOptions {
  const data = new foundry.applications.ux.FormDataExtended(form)
    .object as Record<string, unknown>;
  const { name, abilityNames } = data;
  return {
    name:
      typeof name === "string" && name.trim() !== ""
        ? name.trim()
        : getTranslated("ContinuingChallenge"),
    challengeDifficulty: Math.max(
      1,
      Math.round(Number(data["challengeDifficulty"])) ||
        defaultChallengeDifficulty,
    ),
    testDifficulty: Number(data["testDifficulty"]) || standardDifficulty,
    abilityNames: Array.isArray(abilityNames) ? abilityNames.map(String) : [],
    hidden: data["hidden"] === true,
  };
}

/** Ask the GM about a challenge, and post its card, unless they cancel */
export async function startChallenge(): Promise<void> {
  assertGame(game);
  let options: ChallengeOptions | undefined;
  await DialogV2.wait({
    window: { title: getTranslated("ContinuingChallenge") },
    position: { width: 440 },
    content: buildContent(),
    rejectClose: false,
    render: (_event, dialog) => {
      // the label's for the element around it, which doesn't pass it on
      dialog.element
        .querySelector("multi-select select")
        ?.setAttribute("aria-label", getTranslated("ChallengeAbilities"));
    },
    buttons: [
      {
        action: "start",
        label: getTranslated("StartChallenge"),
        icon: "fas fa-mountain",
        // Foundry's primary button
        class: "bright",
        default: true,
        callback: (_event, button) => {
          if (button.form) options = readForm(button.form);
        },
      },
      {
        action: "cancel",
        label: getTranslated("Cancel"),
        icon: "fas fa-ban",
      },
    ],
  });
  if (options === undefined) return;
  const secret = getSecretAbilities(options.abilityNames);
  if (secret.length > 0 && !options.hidden) {
    options.hidden = true;
    ui.notifications?.info(
      getTranslated("NumbersHiddenForAbility", { AbilityName: secret[0] }),
    );
  }
  await ChatMessage.implementation.create({
    type: "challenge",
    speaker: { alias: game.user.name },
    // a bare marker for the card to render into
    content: buildAbilityCardContent({}),
    system: options,
  });
}

/** For a button: start a challenge, and say so if it doesn't work */
export function startChallengeOrWarn(): void {
  startChallenge().catch((error: unknown) => {
    systemLogger.error("Failed to start a continuing challenge", error);
    ui.notifications?.error(String(error));
  });
}
