// Dedicated pools: extra points for some abilities, on some subject (Trail of
// Cthulhu 2e, PG p. 81; Fall of DELTA GREEN, p. 077). Whether the subject fits
// is up to the GM. Pure functions: keep Foundry out of this file.

import * as c from "../../constants";
import type { Draw } from "../abilityTests/draws";

/** What a pool works for */
export type PoolScope = {
  readonly abilities: readonly string[];
  readonly anyInvestigative: boolean;
};

const normalise = (name: string) => name.trim().toLowerCase();

/** Whether a pool names this ability (not just any Investigative one) */
export function isNamedIn(
  { abilities }: Pick<PoolScope, "abilities">,
  abilityName: string,
): boolean {
  const name = normalise(abilityName);
  return name !== "" && abilities.some((other) => normalise(other) === name);
}

/** Whether a pool's points can go on this ability */
export function worksFor(
  scope: PoolScope,
  ability: { readonly name: string; readonly type: string },
): boolean {
  return (
    (scope.anyInvestigative && ability.type === c.investigativeAbility) ||
    isNamedIn(scope, ability.name)
  );
}

/** Points to spend from a dedicated pool, by its id on the same actor */
export type PoolSpend = { id: string; name: string; spend: number };

/** Those spends as draws, leaving out any of nothing */
export function getPoolDraws(spends: readonly PoolSpend[]): Draw[] {
  return spends
    .filter(({ spend }) => spend > 0)
    .map((spend) => ({ ...spend, kind: "dedicated", addsToRoll: true }));
}
