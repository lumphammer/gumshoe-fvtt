// Changing an ability's pool or rating by hand, and saying so in chat

import { changeTogether } from "../../functions/changeTogether";
import { getTranslatedHtml } from "../../functions/getTranslated";
import { assertGame } from "../../functions/isGame";
import { runWithDrawsHeld } from "../abilityTests/refundSpends";
import { isPCActor } from "../actors/pc";
import type { AbilityItem } from "./exports";

/** An ability's points, which people can change by hand. Either, or both. */
export interface NewPoints {
  pool?: number;
  rating?: number;
}

type Points = Required<NewPoints>;

/** What it says was set, from what to what */
function describeChange(before: Points, after: Points) {
  if (after.rating === before.rating) {
    return { text: "PoolWasSet", before: before.pool, after: after.pool };
  }
  if (after.pool === before.pool) {
    return { text: "RatingWasSet", before: before.rating, after: after.rating };
  }
  return {
    text: "PoolAndRatingWereSet",
    before: `${before.pool}/${before.rating}`,
    after: `${after.pool}/${after.rating}`,
  };
}

/** The line in chat. Only the GMs see it for an NPC's ability. */
function createPointsMessage(
  actor: Actor.Implementation,
  ability: AbilityItem,
  before: Points,
  after: Points,
) {
  assertGame(game);
  const change = describeChange(before, after);
  const message = new ChatMessage.implementation({
    speaker: ChatMessage.getSpeaker({ alias: game.user.name }),
    content: getTranslatedHtml(change.text, {
      ActorName: (actor.isToken ? actor.token?.name : null) ?? actor.name ?? "",
      AbilityName: ability.name ?? "",
      Before: String(change.before),
      After: String(change.after),
    }),
  });
  const mode = game.settings.get("core", "messageMode") as ChatMessage.Mode;
  message.applyMode(
    !isPCActor(actor) || mode === "blind" || mode === "self" ? "gm" : mode,
  );
  return message;
}

/**
 * Set an ability's pool, rating or both to what someone's typed in, and post a
 * line in chat to say so, if it's a character's.
 */
export async function setPoints(
  ability: AbilityItem,
  { pool, rating }: NewPoints,
): Promise<void> {
  const { actor } = ability;
  const getUpdate = () => ({
    ...(rating !== undefined && ability.system.getRatingUpdate(rating)),
    ...(pool !== undefined && { pool }),
  });
  if (actor === null || actor.pack) {
    await ability.update({ system: getUpdate() });
    return;
  }
  // clicking away sets them, and what's clicked may be a test, which should
  // spend from the new pool
  await runWithDrawsHeld(actor, async () => {
    const system = getUpdate();
    const before = {
      pool: ability.system.pool,
      rating: ability.system.rating,
    };
    const after = { ...before, ...system };
    if (after.pool === before.pool && after.rating === before.rating) return;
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
        data: [createPointsMessage(actor, ability, before, after).toObject()],
      },
    ]);
  });
}
