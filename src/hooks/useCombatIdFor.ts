import { getCombatIdFor } from "../module/attacks/attackTargets";
import { getCombatsCounter } from "../module/snapshots/gameStores";
import { useSnapshot } from "./useSnapshot";

/** Which fight an actor is in (see `getCombatIdFor`), or null */
export function useCombatIdFor(actor: Actor | null): string | null {
  // it looks at live combats, so it has to run on every render
  "use no memo";
  useSnapshot(getCombatsCounter());
  return actor === null ? null : getCombatIdFor(actor);
}
