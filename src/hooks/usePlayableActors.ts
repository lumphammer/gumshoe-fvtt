import * as constants from "../constants";
import { getWorldActorsStore } from "../module/snapshots/documentStores";
import { useOwnedUuids } from "./useOwnedUuids";
import { useSnapshotSelector } from "./useSnapshot";
import { useUserTargets } from "./useUserTargets";

/**
 * Who this user can act for, from a card that isn't about one character: the
 * actors they own whose tokens they've targeted (NPCs too), then their PCs
 */
export function usePlayableActors(): { uuid: string; name: string }[] {
  const targets = useUserTargets();
  const pcs = useSnapshotSelector(getWorldActorsStore(), (actors) =>
    actors
      .filter(({ type }) => type === constants.pc)
      .map(({ uuid, name }) => ({ uuid, name })),
  );
  const known = [
    ...targets.flatMap(({ actorUuid, name }) =>
      actorUuid === null ? [] : [{ uuid: actorUuid, name }],
    ),
    ...pcs,
  ].filter(
    ({ uuid }, i, all) => all.findIndex((other) => other.uuid === uuid) === i,
  );
  const owned = useOwnedUuids(known.map(({ uuid }) => uuid));
  return known.filter(({ uuid }) => owned.includes(uuid));
}
