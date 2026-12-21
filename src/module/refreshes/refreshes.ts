// Foundry glue for getting some points back (see `rules.ts`). A chat card
// says what was refreshed, and can take it back again.

import { buildAbilityCardContent } from "../../functions/buildAbilityCardContent";
import { changeTogether, poolUpdate } from "../../functions/changeTogether";
import { assertGame } from "../../functions/isGame";
import { settings } from "../../settings/settings";
import { InvestigatorActor } from "../actors/InvestigatorActor";
import type { PCActor } from "../actors/pc";
import type { AbilityItem } from "../items/exports";
import { isAbilityItem } from "../items/exports";
import { canUser } from "../permissions";
import type { RefreshMessage } from "./RefreshMessageModel";
import type { RefreshKind, RefreshOption } from "./rules";
import { getPoolWithoutRefresh, getPoolWithPoints } from "./rules";

/** Put some pools up, and post a card about it */
async function applyRefresh(
  actor: Actor.Implementation,
  options: readonly RefreshOption[],
  {
    kind,
    reason = "",
    img,
  }: { kind: RefreshKind; reason?: string; img: string | null },
): Promise<void> {
  assertGame(game);
  if (options.length === 0) return;
  const message = new ChatMessage.implementation({
    type: "refresh",
    speaker: ChatMessage.getSpeaker({ actor: actor as Actor.Stored }),
    // a bare marker for the card to render into
    content: buildAbilityCardContent({}),
    system: {
      kind,
      actorUuid: actor.uuid ?? "",
      actorName: (actor.isToken ? actor.token?.name : null) ?? actor.name ?? "",
      img: img ?? "",
      reason: reason.trim(),
      abilities: [...options],
    },
  });
  message.applyMode(
    game.settings.get("core", "messageMode") as ChatMessage.Mode,
  );
  await changeTogether([
    ...options.flatMap(({ id, after }) => {
      const ability = actor.items.get(id);
      return isAbilityItem(ability) ? [poolUpdate(ability, after)] : [];
    }),
    {
      action: "create",
      documentName: "ChatMessage",
      data: [message.toObject()],
    },
  ]);
}

/** Refresh some of a PC's General abilities in a safe haven */
export async function refreshInHaven(
  actor: PCActor,
  abilityIds: readonly string[],
): Promise<void> {
  await applyRefresh(
    actor,
    actor.system
      .getHavenOptions()
      .filter(({ id }) => abilityIds.includes(id))
      .slice(0, settings.havenRefreshCount.get()),
    { kind: "haven", img: actor.img },
  );
}

/**
 * Give an ability some points back, up to its rating. It's exactly what's
 * asked for: whatever gives a set number of points doesn't say that being
 * Exhausted (say) halves it.
 */
export async function regainPoints(
  ability: AbilityItem,
  points: number,
  reason: string,
): Promise<void> {
  const { actor } = ability;
  const { pool } = ability.system;
  const after = getPoolWithPoints(
    pool,
    points,
    ability.system.getRefreshTarget(),
  );
  if (actor === null || after === pool) return;
  await applyRefresh(
    actor,
    [
      {
        id: ability.id ?? "",
        name: ability.name ?? "",
        before: pool,
        after,
      },
    ],
    { kind: "points", reason, img: ability.img },
  );
}

/** The actor a card's about, if they're still around */
export function getRefreshedActor(
  message: RefreshMessage,
): Actor.Implementation | null {
  const actor = fromUuidSync(message.system.actorUuid);
  return actor instanceof InvestigatorActor ? actor : null;
}

/**
 * Whether this user can take a refresh back. Whoever posted the card has to
 * own the character too, or a player could write one about someone else's,
 * for the GM to undo.
 */
export function canUndoRefresh(message: RefreshMessage): boolean {
  assertGame(game);
  const actor = getRefreshedActor(message);
  return (
    message.system.status === "done" &&
    actor !== null &&
    canUser(actor, "OWNER") &&
    message.canUserModify(game.user, "update") &&
    message.author !== null &&
    actor.testUserPermission(message.author, "OWNER")
  );
}

/** Take the points back, e.g. because the haven wasn't safe after all */
export async function undoRefresh(message: RefreshMessage): Promise<void> {
  const actor = getRefreshedActor(message);
  if (actor === null || !canUndoRefresh(message)) return;
  await changeTogether([
    ...message.system.abilities.flatMap((refresh) => {
      const ability = actor.items.get(refresh.id);
      // one that's gone has nothing to lose
      if (!isAbilityItem(ability)) return [];
      const { pool, min } = ability.system;
      const after = getPoolWithoutRefresh(pool, refresh, min);
      return after === pool ? [] : [poolUpdate(ability, after)];
    }),
    {
      action: "update",
      documentName: "ChatMessage",
      updates: [{ _id: message.id, system: { status: "undone" } }],
    },
  ]);
}
