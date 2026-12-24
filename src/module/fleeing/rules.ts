// Running away from a fight (Trail of Cthulhu 2e, PG p. 98; the GUMSHOE SRD,
// Night's Black Agents, Fall of DELTA GREEN and Ashen Stars have it too): a
// test that's harder the more foes there are. Pure functions: keep Foundry out
// of this file.

/** The Difficulty before any foes are counted */
export const fleeingDifficulty = 3;

/** What it costs a foe to stop someone who fails, where they can */
export const blockingCost = 3;

export const getFleeingDifficulty = (foes: number): number =>
  fleeingDifficulty + foes;

/** Someone in the fight. The disposition is their token's (Foundry's) */
export type Fighter = {
  actorUuid: string | null;
  disposition: number;
  isPC: boolean;
  isDefeated: boolean;
};

/**
 * How many foes someone has in a fight: everyone still standing whose
 * disposition is on the other side (anyone who isn't hostile is against
 * anyone who is). PCs are never hostile, whatever their token says: Foundry
 * makes every new token hostile, and nobody needs to change a PC's. Null if
 * they aren't in it.
 */
export function countFoes(
  fighters: readonly Fighter[],
  actorUuid: string,
): number | null {
  const self = fighters.find((fighter) => fighter.actorUuid === actorUuid);
  if (self === undefined) return null;
  const isHostile = ({ disposition, isPC }: Fighter) =>
    !isPC && disposition < 0;
  // (neutrals aren't a hostile's foes)
  return fighters.filter(
    (other) =>
      !other.isDefeated &&
      (isHostile(self)
        ? other.isPC || other.disposition > 0
        : isHostile(other)),
  ).length;
}

/** What Fleeing's called in our packs, and their translations */
export const fleeingNames: readonly string[] = [
  "Fleeing",
  "Darsela a Gambe",
  "Fliehen",
  "Flüchten",
  "Fuga",
  "Fugida",
  "Fuir",
  "Huida",
  "Ucieczka",
  "逃走",
];

/**
 * Whether an ability's one to run away with: Fleeing or Athletics, which is
 * the ability behind Hit Threshold in every game that has one
 */
export function canFleeWith(
  abilityName: string,
  hitThresholdAbility: string,
): boolean {
  return (
    fleeingNames.includes(abilityName) || abilityName === hitThresholdAbility
  );
}
