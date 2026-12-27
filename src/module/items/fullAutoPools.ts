import type { FullAutoPoolUsed } from "../attacks/marginAutofire";
import { isWeaponItem } from "./weapon";

/** A weapon whose points for firing full-auto have been used, and how many */
export type UsedFullAutoPool = FullAutoPoolUsed & { id: string };

/**
 * An actor's weapons whose points for firing full-auto have been used (see
 * `marginAutofire.ts`). They're for a fight, so anyone who's had the rest that
 * a refresh stands for gets them back.
 */
export function getUsedFullAutoPools(actor: Actor): UsedFullAutoPool[] {
  return actor.items.contents.flatMap((item) => {
    if (!isWeaponItem(item)) return [];
    const { id, system } = item;
    const used = system.fullAutoPoolUsed;
    return used === null || id === null
      ? []
      : [{ id, combatId: used.combatId, points: used.points }];
  });
}

/** Updates to an actor's items which give their weapons those points back */
export const getFullAutoPoolRefreshes = (actor: Actor) =>
  getUsedFullAutoPools(actor).map(({ id }) => ({
    _id: id,
    system: { fullAutoPoolUsed: null },
  }));
