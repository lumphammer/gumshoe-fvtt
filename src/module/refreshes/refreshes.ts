// Foundry glue for getting some points back (see `rules.ts`). A chat card
// says what was refreshed, and can take it back again.

import { buildAbilityCardContent } from "../../functions/buildAbilityCardContent";
import type { BatchOperation } from "../../functions/changeTogether";
import { changeTogether, poolUpdate } from "../../functions/changeTogether";
import { assertGame } from "../../functions/isGame";
import { settings } from "../../settings/settings";
import { runWithDrawsHeld } from "../abilityTests/refundSpends";
import type { PCActor } from "../actors/pc";
import { isPCActor } from "../actors/pc";
import type { AbilityItem } from "../items/exports";
import { isAbilityItem } from "../items/exports";
import { getUsedFullAutoPools } from "../items/fullAutoPools";
import type { FullAutoPoolUsed } from "../attacks/marginAutofire";
import { isWeaponItem } from "../items/weapon";
import { canUser } from "../permissions";
import type { RefreshMessage } from "./RefreshMessageModel";
import { getRefreshedActor, isRefreshGenuine } from "./RefreshMessageModel";
import type { RefreshKind, RefreshOption } from "./rules";
import { getPoolWithoutRefresh, getPoolWithPoints } from "./rules";
import { getTranslated } from "../../functions/getTranslated";
import type { DriveChoice, DriverKind } from "../drives/rules";
import { getPoolAfterDrive } from "../drives/rules";

/** An update to the points a weapon's used for firing full-auto, for a batch */
const fullAutoPoolUpdate = (
  actor: Actor,
  id: string,
  fullAutoPoolUsed: FullAutoPoolUsed | null,
): BatchOperation => ({
  action: "update",
  documentName: "Item",
  updates: [{ _id: id, system: { fullAutoPoolUsed } }],
  parent: actor,
});

/** Put some pools up, and post a card about it */
async function applyRefresh(
  actor: Actor.Implementation,
  options: readonly RefreshOption[],
  {
    kind,
    reason = "",
    img,
    roll = null,
  }: {
    kind: RefreshKind;
    reason?: string;
    img: string | null;
    /** the die which said how many points, if one did */
    roll?: Roll | null;
  },
): Promise<void> {
  assertGame(game);
  if (options.length === 0) return;
  // the fight's over, if they're in a haven
  const fullAutoPools = kind === "haven" ? getUsedFullAutoPools(actor) : [];
  const message = new ChatMessage.implementation({
    type: "refresh",
    speaker: ChatMessage.getSpeaker({ actor: actor as Actor.Stored }),
    // a bare marker for the card to render into
    content: buildAbilityCardContent({}),
    ...(roll && {
      rolls: [JSON.stringify(roll)],
      sound: CONFIG.sounds.dice,
    }),
    system: {
      kind,
      actorUuid: actor.uuid ?? "",
      actorName: (actor.isToken ? actor.token?.name : null) ?? actor.name ?? "",
      img: img ?? "",
      reason: reason.trim(),
      die: roll?.total ?? null,
      abilities: [...options],
      fullAutoPools,
    },
  });
  // an NPC's are only the GMs' business
  message.applyMode(
    isPCActor(actor)
      ? (game.settings.get("core", "messageMode") as ChatMessage.Mode)
      : "gm",
  );
  await changeTogether([
    ...options.flatMap(({ id, before, after }) => {
      const ability = actor.items.get(id);
      // an update which changes nothing would count as cancelled
      return isAbilityItem(ability) && after !== before
        ? [poolUpdate(ability, after)]
        : [];
    }),
    ...fullAutoPools.map(({ id }) => fullAutoPoolUpdate(actor, id, null)),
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
 * Change one ability's pool, and post a card about it. Any other changes to the
 * owner's pools are done first, then `getAfter` works out what it goes to.
 */
async function applyAbilityRefresh(
  ability: AbilityItem,
  getAfter: () => number,
  about: { kind: RefreshKind; reason: string; roll?: Roll | null },
): Promise<void> {
  const { actor } = ability;
  if (actor === null) return;
  await runWithDrawsHeld(actor, async () => {
    const { pool } = ability.system;
    const after = getAfter();
    if (after === pool) return;
    // one in a compendium isn't in the game
    if (actor.pack) {
      await ability.update({ system: { pool: after } });
      return;
    }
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
      { ...about, img: ability.img },
    );
  });
}

/** Refresh all of an ability (or as much as a refresh gives it) */
export async function refreshFully(
  ability: AbilityItem,
  reason: string,
): Promise<void> {
  await applyAbilityRefresh(
    ability,
    () => ability.system.getPoolAfterRefresh(),
    { kind: "full", reason },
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
  roll: Roll | null = null,
): Promise<void> {
  await applyAbilityRefresh(
    ability,
    () =>
      getPoolWithPoints(
        ability.system.pool,
        points,
        ability.system.getRefreshTarget(),
      ),
    { kind: "points", reason, roll },
  );
}

/**
 * Roll a die, and give an ability that many points back, up to its rating:
 * e.g. for a boost of confidence (Trail of Cthulhu 2e, PG p. 116)
 */
export async function regainDie(
  ability: AbilityItem,
  reason: string,
): Promise<void> {
  const roll = new Roll("1d6");
  await roll.evaluate();
  await regainPoints(ability, roll.total ?? 0, reason, roll);
}

/** The card's line for resisting or obeying a Drive */
const driveReasons = {
  resist: { hard: "ResistedHardDriver", soft: "ResistedSoftDriver" },
  obey: { hard: "ObeyedHardDriver", soft: "ObeyedSoftDriver" },
} as const;

/**
 * Resist a Drive, losing Stability, or obey it, gaining some back (see
 * `drives/rules.ts`). Obeying never takes the pool past what it refreshes
 * to, but still gets a card.
 */
export async function followDrive(
  actor: PCActor,
  {
    driveName,
    kind,
    choice,
  }: {
    driveName: string;
    kind: DriverKind;
    choice: DriveChoice;
  },
): Promise<void> {
  const stability = actor.system.getStabilityAbility();
  if (stability === undefined) return;
  const { pool } = stability.system;
  const after = getPoolAfterDrive(
    kind,
    choice,
    pool,
    stability.system.getRefreshTarget(),
  );
  // even if it changes nothing (obeying with a full pool), it's on the record
  await applyRefresh(
    actor,
    [
      {
        id: stability.id ?? "",
        name: stability.name ?? "",
        before: pool,
        after,
      },
    ],
    {
      kind: "drive",
      reason: getTranslated(driveReasons[choice][kind], {
        DriveName: driveName,
      }),
      img: actor.img,
    },
  );
}

/** Whether this user can take a refresh back */
export function canUndoRefresh(message: RefreshMessage): boolean {
  assertGame(game);
  return (
    message.system.status === "done" &&
    canUser(getRefreshedActor(message), "OWNER") &&
    message.canUserModify(game.user, "update") &&
    isRefreshGenuine(message)
  );
}

/**
 * Take the points back, e.g. because the haven wasn't safe after all (or give
 * back what resisting a Drive cost)
 */
export async function undoRefresh(message: RefreshMessage): Promise<void> {
  const actor = getRefreshedActor(message);
  if (actor === null || !canUndoRefresh(message)) return;
  await changeTogether([
    ...message.system.abilities.flatMap((refresh) => {
      const ability = actor.items.get(refresh.id);
      // one that's gone has nothing to lose
      if (!isAbilityItem(ability)) return [];
      const { pool, min } = ability.system;
      const after = getPoolWithoutRefresh(
        pool,
        refresh,
        min,
        ability.system.getRefreshTarget(),
      );
      return after === pool ? [] : [poolUpdate(ability, after)];
    }),
    ...message.system.fullAutoPools.flatMap(({ id, combatId, points }) => {
      const weapon = actor.items.get(id);
      // (if it's been fired since, what it's used now stands)
      return isWeaponItem(weapon) && weapon.system.fullAutoPoolUsed === null
        ? [fullAutoPoolUpdate(actor, id, { combatId, points })]
        : [];
    }),
    {
      action: "update",
      documentName: "ChatMessage",
      updates: [{ _id: message.id, system: { status: "undone" } }],
    },
  ]);
}
