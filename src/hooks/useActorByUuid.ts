import { InvestigatorActor } from "../module/actors/InvestigatorActor";

/**
 * The actor with this uuid (which may be an unlinked token's), or null. It's
 * looked up on every render, so this isn't compiled. It doesn't follow the
 * actor being created or deleted: whatever gave you the uuid should.
 */
export function useActorByUuid(
  uuid: string | null,
): Actor.Implementation | null {
  "use no memo";
  const actor = uuid === null ? null : fromUuidSync(uuid);
  return actor instanceof InvestigatorActor ? actor : null;
}
