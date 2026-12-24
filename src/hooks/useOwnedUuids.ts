import { InvestigatorActor } from "../module/actors/InvestigatorActor";
import { canUser } from "../module/permissions";
import { useActorListSnapshot } from "./useActorsSnapshot";

const getActor = (uuid: string) => {
  const actor = fromUuidSync(uuid);
  return actor instanceof InvestigatorActor ? actor : null;
};

/**
 * Which of these actors this user owns (and that pass a further check, if
 * there is one), following that changing. The actors are looked up on every
 * render, so this isn't compiled.
 */
export function useOwnedUuids(
  uuids: readonly string[],
  check: (actor: Actor.Implementation) => boolean = () => true,
): string[] {
  "use no memo";
  const actors = uuids.map(getActor);
  return useActorListSnapshot(actors, () =>
    uuids.filter((_, i) => {
      const actor = actors[i];
      return actor !== null && canUser(actor, "OWNER") && check(actor);
    }),
  );
}
