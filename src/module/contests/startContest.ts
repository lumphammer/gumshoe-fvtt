// The GM's prompt to start a contest, which posts its card

import * as constants from "../../constants";
import { buildAbilityCardContent } from "../../functions/buildAbilityCardContent";
import { formField, formSelect } from "../../functions/formField";
import { getTranslated } from "../../functions/getTranslated";
import { assertGame } from "../../functions/isGame";
import { systemLogger } from "../../functions/utilities";
import { DialogV2 } from "../../fvtt-exports";
import { settings } from "../../settings/settings";
import { liveSettings } from "../../settings/settingsView";
import { difficultyChoices, standardDifficulty } from "../abilityTests/outcome";
import type { GeneralAbilityItem } from "../items/generalAbility";
import { isGeneralAbilityItem } from "../items/generalAbility";
import { canUseAbility } from "../zeroRated/rules";
import type { ContestKind, SideIndex } from "./rules";
import { getFirstToAct, sideIndexes } from "./rules";

type Contestant = {
  uuid: string;
  name: string;
  isPC: boolean;
  abilities: { uuid: string; name: string; rating: number; secret: boolean }[];
};

function toContestant(actor: Actor, name: string | null): Contestant[] {
  const abilities = (actor.items.contents as Item[])
    .filter(isGeneralAbilityItem)
    .filter(
      ({ system }) =>
        !system.isPushPool &&
        // (some games don't allow tests at a rating of 0)
        canUseAbility(system, "test", liveSettings),
    )
    .map((ability: GeneralAbilityItem) => ({
      uuid: ability.uuid ?? "",
      name: ability.name ?? "",
      rating: ability.system.rating,
      secret: ability.system.alwaysHideDifficulty,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, game.i18n?.lang));
  return abilities.length === 0
    ? []
    : [
        {
          uuid: actor.uuid ?? "",
          name: name ?? actor.name ?? "",
          isPC: actor.type === constants.pc,
          abilities,
        },
      ];
}

/**
 * Everyone who could be in a contest: those with a token selected, then
 * targeted, then on the scene, then the PCs, then everyone else
 */
function getContestants(): Contestant[] {
  assertGame(game);
  const tokens = [
    ...(canvas?.tokens?.controlled ?? []),
    ...(game.user.targets ?? []),
    ...(canvas?.tokens?.placeables ?? []),
  ].map(({ document }) => document);
  const actors = game.actors.contents;
  const everyone = [
    ...tokens.flatMap((token) =>
      token.actor ? toContestant(token.actor, token.name) : [],
    ),
    ...[
      ...actors.filter(({ type }) => type === constants.pc),
      ...actors.filter(({ type }) => type !== constants.pc),
    ].flatMap((actor) => toContestant(actor, null)),
  ];
  return everyone.filter(
    ({ uuid }, i) => everyone.findIndex((other) => other.uuid === uuid) === i,
  );
}

const abilityOptions = ({ abilities }: Contestant) =>
  abilities.map(({ uuid, name, rating }) => ({
    value: uuid,
    label: `${name} (${rating})`,
  }));

/** The same ability as someone else's, or their first */
const matchAbility = (contestant: Contestant, name: string | undefined) =>
  (
    contestant.abilities.find((ability) => ability.name === name) ??
    contestant.abilities[0]
  ).uuid;

/** Built through the DOM, because the names in it are user-supplied */
function buildContent(contestants: readonly Contestant[]): string {
  const wrapper = document.createElement("div");
  const people = contestants.map(({ uuid, name }) => ({
    value: uuid,
    label: name,
  }));
  const difficulties = difficultyChoices().map((difficulty) => ({
    value: String(difficulty),
    label: String(difficulty),
  }));
  for (const side of sideIndexes) {
    const contestant = contestants[side];
    const fieldset = document.createElement("fieldset");
    const legend = document.createElement("legend");
    legend.textContent = getTranslated(
      side === 0 ? "FirstContestant" : "SecondContestant",
    );
    fieldset.append(
      legend,
      formField("Name", formSelect(`actor${side}`, people, contestant.uuid)),
      formField(
        "Ability",
        formSelect(
          `ability${side}`,
          abilityOptions(contestant),
          matchAbility(contestant, contestants[0].abilities[0].name),
        ),
      ),
      formField(
        "Difficulty",
        formSelect(
          `difficulty${side}`,
          difficulties,
          String(standardDifficulty),
        ),
      ),
    );
    wrapper.append(fieldset);
  }
  const hidden = document.createElement("input");
  hidden.type = "checkbox";
  hidden.name = "hidden";
  hidden.defaultChecked = settings.hideTestDifficulty.get();
  wrapper.append(
    formField(
      "WhoGoesFirst",
      formSelect("first", [
        { value: "", label: getTranslated("TheLowestRating") },
        { value: "0", label: getTranslated("FirstContestant") },
        { value: "1", label: getTranslated("SecondContestant") },
      ]),
      "WhoGoesFirstHint",
    ),
    formField(
      "ContestLasts",
      formSelect("kind", [
        { value: "basic", label: getTranslated("UntilSomeoneFails") },
        { value: "quick", label: getTranslated("ThreeTestsEach") },
      ]),
    ),
    formField("HideTheNumbers", hidden, "HideTheContestNumbersHint"),
  );
  return wrapper.innerHTML;
}

/** Offer each contestant's own abilities, as they're picked */
function followContestants(
  form: HTMLElement,
  contestants: readonly Contestant[],
): void {
  for (const side of sideIndexes) {
    const actorSelect = form.querySelector<HTMLSelectElement>(
      `select[name=actor${side}]`,
    );
    const abilitySelect = form.querySelector<HTMLSelectElement>(
      `select[name=ability${side}]`,
    );
    if (!actorSelect || !abilitySelect) continue;
    let current = contestants.find(({ uuid }) => uuid === actorSelect.value);
    actorSelect.addEventListener("change", () => {
      const next = contestants.find(({ uuid }) => uuid === actorSelect.value);
      if (!next) return;
      const before = current?.abilities.find(
        ({ uuid }) => uuid === abilitySelect.value,
      );
      current = next;
      abilitySelect.replaceChildren(
        ...formSelect(
          "",
          abilityOptions(next),
          matchAbility(next, before?.name),
        ).options,
      );
    });
  }
}

/** the prompt's inputs, by name (an unticked checkbox isn't there) */
type FormValues = Record<string, FormDataEntryValue | undefined>;

type Side = {
  contestant: Contestant;
  ability: Contestant["abilities"][number];
  difficulty: number;
};

function readSide(
  data: FormValues,
  contestants: readonly Contestant[],
  side: SideIndex,
): Side | null {
  const contestant = contestants.find(
    ({ uuid }) => uuid === data[`actor${side}`],
  );
  const ability = contestant?.abilities.find(
    ({ uuid }) => uuid === data[`ability${side}`],
  );
  return contestant && ability
    ? {
        contestant,
        ability,
        difficulty: Number(data[`difficulty${side}`]) || standardDifficulty,
      }
    : null;
}

async function postContest(
  data: FormValues,
  contestants: readonly Contestant[],
): Promise<void> {
  assertGame(game);
  const one = readSide(data, contestants, 0);
  const two = readSide(data, contestants, 1);
  if (one === null || two === null) return;
  if (one.contestant.uuid === two.contestant.uuid) {
    ui.notifications?.warn(getTranslated("AContestNeedsTwo"));
    return;
  }
  const picked = data["first"];
  const first =
    picked === "0"
      ? 0
      : picked === "1"
        ? 1
        : getFirstToAct([
            { rating: one.ability.rating, isPC: one.contestant.isPC },
            { rating: two.ability.rating, isPC: two.contestant.isPC },
          ]);
  const sides = first === 0 ? [one, two] : [two, one];
  const secret = sides.find(({ ability }) => ability.secret)?.ability;
  if (secret !== undefined && data["hidden"] === undefined) {
    ui.notifications?.info(
      getTranslated("NumbersHiddenForAbility", { AbilityName: secret.name }),
    );
  }
  const kind: ContestKind = data["kind"] === "quick" ? "quick" : "basic";
  await ChatMessage.implementation.create({
    type: "contest",
    speaker: { alias: game.user.name },
    // a bare marker for the card to render into
    content: buildAbilityCardContent({}),
    system: {
      kind,
      hidden: data["hidden"] !== undefined || secret !== undefined,
      sides: sides.map(({ contestant, ability, difficulty }) => ({
        actorUuid: contestant.uuid,
        abilityUuid: ability.uuid,
        name: contestant.name,
        abilityName: ability.name,
        difficulty,
      })),
    },
  });
}

/** Ask the GM about a contest, and post its card, unless they cancel */
export async function startContest(): Promise<void> {
  const contestants = getContestants();
  if (contestants.length < 2) {
    ui.notifications?.warn(getTranslated("AContestNeedsTwo"));
    return;
  }
  let data: FormValues | undefined;
  await DialogV2.wait({
    window: { title: getTranslated("Contest") },
    position: { width: 440 },
    content: buildContent(contestants),
    rejectClose: false,
    render: (_event, dialog) => followContestants(dialog.element, contestants),
    buttons: [
      {
        action: "start",
        label: getTranslated("StartContest"),
        icon: "fas fa-person-running",
        // Foundry's primary button
        class: "bright",
        default: true,
        callback: (_event, button) => {
          if (button.form) {
            data = Object.fromEntries(new FormData(button.form));
          }
        },
      },
      {
        action: "cancel",
        label: getTranslated("Cancel"),
        icon: "fas fa-ban",
      },
    ],
  });
  if (data !== undefined) await postContest(data, contestants);
}

/** For a button: start a contest, and say so if it doesn't work */
export function startContestOrWarn(): void {
  startContest().catch((error: unknown) => {
    systemLogger.error("Failed to start a contest", error);
    ui.notifications?.error(String(error));
  });
}
