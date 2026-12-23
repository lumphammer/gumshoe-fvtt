import type React from "react";
import { useState } from "react";

import { openSheet } from "../functions/openSheet";
import { getTranslated } from "../functions/getTranslated";
import { useActorByUuid } from "../hooks/useActorByUuid";
import { useActorSnapshot } from "../hooks/useActorSnapshot";
import { useSnapshotSelector } from "../hooks/useSnapshot";
import { useSystemMethods } from "../hooks/useSystemMethods";
import type { ActiveCharacterActor } from "../module/actors/types";
import { isActiveCharacterActor } from "../module/actors/types";
import type { BondItem } from "../module/items/bond";
import type { SourceOfStabilityItem } from "../module/items/sourceOfStability";
import { getWorldActorsStore } from "../module/snapshots/documentStores";
import { parseFoundryDragData } from "./inputs/parseFoundryDragData";
import { Translate } from "./Translate";
import { css } from "../styled-system/css";
import { clickable } from "./clickable";

/** What can be linked to an actor */
type LinkableItem = BondItem | SourceOfStabilityItem;

/**
 * Which actors an item can be linked to: another character, not a party, and
 * not the item's own.
 */
function canLinkTo(
  item: LinkableItem,
  actor: unknown,
): actor is ActiveCharacterActor {
  return isActiveCharacterActor(actor) && actor !== item.actor;
}

/**
 * The name of the actor with this uuid, or null if there isn't one. A world
 * actor's comes from the world's actors' snapshot, so it follows renames and
 * deletions; any other (a token's) from its own snapshot, so it follows
 * renames.
 */
const useActorName = (uuid: string | null): string | null => {
  const worldName = useSnapshotSelector(getWorldActorsStore(), (actors) =>
    uuid === null
      ? null
      : (actors.find((actor) => actor.uuid === uuid)?.name ?? null),
  );
  const otherName = useActorSnapshot(
    useActorByUuid(worldName === null ? uuid : null),
    (actor): string | null => actor?.name ?? null,
  );
  return uuid === null ? null : (worldName ?? otherName);
};

/**
 * The actor a Bond is with, or a Source of Stability is: drop one here to link
 * it. For a DELTA GREEN Bond that's the teammate (p. 046), so a team crisis
 * strengthens this Bond rather than forming another; for others it might be an
 * NPC. The name opens their sheet.
 */
type LinkedActorProps = {
  /** only to write through */
  item: LinkableItem;
  /** the linked actor's uuid (`system.actorUuid`), if any */
  actorUuid: string | null;
};

export const LinkedActor = ({ item, actorUuid }: LinkedActorProps) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const methods = useSystemMethods(item);
  const linkedName = useActorName(actorUuid);

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    // the sheet would otherwise try to handle it too
    e.stopPropagation();
    setIsDragOver(false);
    const data = parseFoundryDragData(e.dataTransfer.getData("text/plain"));
    const uuid =
      data?.type === "Actor" && typeof data.uuid === "string"
        ? data.uuid
        : null;
    const actor = uuid === null ? null : await fromUuid(uuid);
    if (!canLinkTo(item, actor)) {
      ui.notifications?.warn(getTranslated("CantLinkToThat"));
      return;
    }
    await methods.linkActor(actor);
  };

  return (
    <div
      data-testid="linked-actor"
      onDragOver={onDragOver}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={onDrop}
      // always ready: we can't tell an actor is being dragged until it's here
      data-drop-state={isDragOver ? "over" : "ready"}
      className={css({
        display: "flex",
        alignItems: "center",
        gap: "0.5em",
        minHeight: "1.8em",
        padding: "0 0.5em",
        borderRadius: "[0.2em]",
      })}
    >
      {actorUuid !== null && linkedName !== null ? (
        <a
          className={css({ flex: "[1]" })}
          {...clickable(() => {
            const linked = fromUuidSync(actorUuid);
            if (!(linked instanceof Actor)) return;
            openSheet(linked);
          })}
        >
          {linkedName}
        </a>
      ) : (
        <i className={css({ flex: "[1]" })}>
          <Translate>
            {actorUuid ? "Actor not found" : "Drag an actor here"}
          </Translate>
        </i>
      )}
      {actorUuid && (
        <a title={getTranslated("Unlink")} {...clickable(methods.unlinkActor)}>
          <i className="fa fa-unlink" />
        </a>
      )}
    </div>
  );
};

LinkedActor.displayName = "LinkedActor";
