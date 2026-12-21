/**
 * Classic GUMSHOE initiative, kept free of Foundry so it can be tested.
 *
 * A combatant's initiative is its initiative ability's rating, which the GM
 * can change by hand. Abilities that go first in combat (e.g. Shooting) come
 * before all the others whatever their initiative, and the ability's pool
 * breaks ties. The last two are kept on the combatant beside its initiative,
 * rather than folded into it, so the number the GM sees and types stays the
 * rating.
 *
 * Trail of Cthulhu 2e (PG p. 92) has it the other way round, as an option: the
 * pool is the initiative, and the rating breaks ties. Either way they're the
 * numbers at the time, so spending points mid-fight doesn't change the order.
 */

import type { InitiativeOrder } from "@lumphammer/investigator-fvtt-types";

export interface ClassicInitiative {
  initiative: number;
  goesFirst: boolean;
  tieBreak: number;
}

interface InitiativeAbility {
  system: { rating: number; pool: number; goesFirstInCombat: boolean };
}

export function initiativeFromAbility(
  ability: InitiativeAbility | undefined,
  order: InitiativeOrder,
): ClassicInitiative {
  const poolFirst = order === "poolThenRating";
  const rating = ability?.system.rating ?? 0;
  const pool = ability?.system.pool ?? 0;
  return {
    initiative: poolFirst ? pool : rating,
    goesFirst: ability?.system.goesFirstInCombat ?? false,
    tieBreak: poolFirst ? rating : pool,
  };
}

/** Sorts combatants so the first to act comes first. */
export function compareClassicInitiative(
  a: { system: Partial<ClassicInitiative> },
  b: { system: Partial<ClassicInitiative> },
): number {
  const goesFirst =
    Number(b.system.goesFirst ?? false) - Number(a.system.goesFirst ?? false);
  if (goesFirst !== 0) {
    return goesFirst;
  }
  const initiative = (b.system.initiative ?? 0) - (a.system.initiative ?? 0);
  if (initiative !== 0) {
    return initiative;
  }
  return (b.system.tieBreak ?? 0) - (a.system.tieBreak ?? 0);
}
