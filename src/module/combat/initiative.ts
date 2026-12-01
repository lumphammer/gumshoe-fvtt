/**
 * Classic GUMSHOE initiative, kept free of Foundry so it can be tested.
 *
 * A combatant's initiative is its initiative ability's rating, which the GM
 * can change by hand. Abilities that go first in combat (e.g. Shooting) come
 * before all the others whatever their initiative, and the ability's pool
 * breaks ties. The last two are kept on the combatant beside its initiative,
 * rather than folded into it, so the number the GM sees and types stays the
 * rating.
 */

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
): ClassicInitiative {
  return {
    initiative: ability?.system.rating ?? 0,
    goesFirst: ability?.system.goesFirstInCombat ?? false,
    tieBreak: ability?.system.pool ?? 0,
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
