import * as constants from "../../constants";
import { assertGame } from "../../functions/isGame";
import { settings } from "../../settings/settings";

const abilityTypes: readonly string[] = [
  constants.investigativeAbility,
  constants.generalAbility,
];

/**
 * Ability names to pick from: the character's own, if it's about one,
 * otherwise the ones new PCs get, and any in the world
 */
export function getKnownAbilityNames(
  actorNames: readonly string[] | undefined,
): string[] {
  assertGame(game);
  const { items, packs } = game;
  const names =
    actorNames ??
    [
      ...settings.newPCPacks.get().flatMap((id) => [
        // (its index has the names and types, without loading the items)
        ...((packs.get(id)?.index.values() ?? []) as Iterable<{
          name?: string;
          type?: string;
        }>),
      ]),
      ...items.values(),
    ]
      .filter(({ type }) => abilityTypes.includes(type ?? ""))
      .map(({ name }) => name ?? "");
  return ["", ...new Set(names.toSorted((a, b) => a.localeCompare(b)))];
}
