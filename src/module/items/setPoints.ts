// Changing an ability's pool or rating by hand, and saying so in chat

import { changeTogether } from "../../functions/changeTogether";
import { getTranslatedHtml } from "../../functions/getTranslated";
import { assertGame } from "../../functions/isGame";
import { runWithDrawsHeld } from "../abilityTests/refundSpends";
import { isPCActor } from "../actors/pc";
import type { AbilityItem } from "./exports";

/** An ability's points that people can change by hand */
export type PointsKind = "Pool" | "Rating";

/** The line in chat. Only the GMs see it for an NPC's ability. */
function createPointsMessage(
  actor: Actor.Implementation,
  ability: AbilityItem,
  kind: PointsKind,
  before: number,
  after: number,
) {
  assertGame(game);
  const message = new ChatMessage.implementation({
    speaker: ChatMessage.getSpeaker({ alias: game.user.name }),
    content: getTranslatedHtml(
      kind === "Pool" ? "PoolWasSet" : "RatingWasSet",
      {
        ActorName:
          (actor.isToken ? actor.token?.name : null) ?? actor.name ?? "",
        AbilityName: ability.name ?? "",
        Before: String(before),
        After: String(after),
      },
    ),
  });
  const mode = game.settings.get("core", "messageMode") as ChatMessage.Mode;
  message.applyMode(
    !isPCActor(actor) || mode === "blind" || mode === "self" ? "gm" : mode,
  );
  return message;
}

/**
 * Set an ability's pool or rating to what someone's typed in, and post a line
 * in chat to say so, if it's a character's.
 */
export async function setPoints(
  ability: AbilityItem,
  kind: PointsKind,
  value: number,
): Promise<void> {
  const { actor } = ability;
  const getUpdate = () =>
    kind === "Pool" ? { pool: value } : ability.system.getRatingUpdate(value);
  if (actor === null || actor.pack) {
    await ability.update({ system: getUpdate() });
    return;
  }
  // clicking away sets it, and what's clicked may be a test, which should
  // spend from the new pool
  await runWithDrawsHeld(actor, async () => {
    const system = getUpdate();
    const { before, after } =
      "pool" in system
        ? { before: ability.system.pool, after: system.pool }
        : { before: ability.system.rating, after: system.rating };
    if (after === before) return;
    await changeTogether([
      {
        action: "update",
        documentName: "Item",
        updates: [{ _id: ability.id, system }],
        parent: actor,
      },
      {
        action: "create",
        documentName: "ChatMessage",
        data: [
          createPointsMessage(actor, ability, kind, before, after).toObject(),
        ],
      },
    ]);
  });
}
