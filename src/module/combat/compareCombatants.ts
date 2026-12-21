import { isSurprised } from "../surprise/surprise";
import { compareClassicInitiative } from "./initiative";
import type { InvestigatorCombatant } from "./InvestigatorCombatant";

/**
 * Sorts combatants so the first to act comes first: by their initiative, with
 * whoever's surprised after everyone else
 */
export function compareCombatants(
  a: InvestigatorCombatant,
  b: InvestigatorCombatant,
): number {
  const surprised = Number(isSurprised(a.actor)) - Number(isSurprised(b.actor));
  return surprised !== 0 ? surprised : compareClassicInitiative(a, b);
}
