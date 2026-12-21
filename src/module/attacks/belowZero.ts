// Who dies when their Health drops below 0, rather than being Hurt and then
// Seriously Wounded. In many games most NPCs do (Trail of Cthulhu 2e, PG
// p. 91, in Pulp mode, and GMG p. 37 for creatures; Night's Black Agents),
// though the GM can give the ones who matter the PCs' rules. Pure functions:
// keep Foundry out of this file.

import * as c from "../../constants";

/**
 * What an NPC does below 0 Health:
 * - default: whatever the world's NPCs do
 * - dies
 * - wounded: is Hurt, then Seriously Wounded, then Dead, as PCs are
 */
export const belowZeroRules = ["default", "dies", "wounded"] as const;

export type BelowZeroRule = (typeof belowZeroRules)[number];

/** Null for a PC (or anyone else): they always follow the wound rules */
export function getDiesBelowZero(
  rule: BelowZeroRule | null,
  npcsDieBelowZero: boolean,
): boolean {
  return rule === "dies" || (rule === "default" && npcsDieBelowZero);
}

/** An actor's rule, from the live actor or a snapshot: null if not an NPC */
export function getBelowZeroRuleIn(actor: {
  readonly type: unknown;
  readonly system: unknown;
}): BelowZeroRule | null {
  if (actor.type !== c.npc) return null;
  return (
    (actor.system as { belowZeroHealth?: BelowZeroRule }).belowZeroHealth ??
    "default"
  );
}
