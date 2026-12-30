import { getTranslated } from "../../functions/getTranslated";

/** What a pool works for, e.g. "History, Archaeology", or "" for nothing yet */
export const getScopeText = (scope: {
  readonly abilities: readonly string[];
  readonly anyInvestigative: boolean;
}): string =>
  [
    ...(scope.anyInvestigative
      ? [getTranslated("AnyInvestigativeAbility")]
      : []),
    ...scope.abilities.filter((name) => name.trim() !== ""),
  ].join(", ");
