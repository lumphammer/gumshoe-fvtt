// Foundry glue for losing what a rating supports, e.g. Pillars of Sanity
// (Trail of Cthulhu 2e, PG pp. 110–111). The rules are in `rules.ts`.

import { buildAbilityCardContent } from "../../functions/buildAbilityCardContent";
import type { BatchOperation } from "../../functions/changeTogether";
import { changeTogether } from "../../functions/changeTogether";
import { createKeyedQueue } from "../../functions/createKeyedQueue";
import { getTranslated } from "../../functions/getTranslated";
import { assertGame } from "../../functions/isGame";
import { requestEditDetailLoss, systemLogger } from "../../functions/utilities";
import { settings } from "../../settings/settings";
import type { PCActor } from "../actors/pc";
import type { GeneralAbilityItem } from "../items/generalAbility";
import { isGeneralAbilityItem } from "../items/generalAbility";
import type { DetailLossMessage } from "./DetailLossMessageModel";
import {
  getDetailLossActor,
  isDetailLossMessage,
} from "./DetailLossMessageModel";
import type { DetailLossEdit } from "./detailLossEdits";
import { getLossCount, getStandingEntries } from "./rules";

/** the Stability test for a smashed Pillar (PG p. 111) */
export const smashedTestLoss = 6;

/** The card's ability, if it's still on the character */
export function getDetailLossAbility(
  message: DetailLossMessage,
): GeneralAbilityItem | undefined {
  const ability = getDetailLossActor(message)?.items.get(
    message.system.abilityId,
  );
  return isGeneralAbilityItem(ability) ? ability : undefined;
}

/**
 * Who the card's from: whoever changed the rating, unless that's the GM and a
 * player owns the character, as it's theirs to say which goes
 */
function getCardAuthorId(actor: PCActor): string | null {
  assertGame(game);
  if (!game.user.isGM) return game.user.id;
  const player = game.users.find(
    (user) =>
      !user.isGM && user.active && actor.testUserPermission(user, "OWNER"),
  );
  return player?.id ?? game.user.id;
}

/**
 * A card asking which goes, now that this ability's rating has fallen below
 * a multiple of 3, if it supports any and there are some left to lose
 */
export async function postDetailLosses(
  actor: PCActor,
  ability: GeneralAbilityItem,
  before: number,
  after: number,
): Promise<void> {
  assertGame(game);
  const { label, loseOnRatingDrop, lossStat, entries } =
    ability.system.supports;
  const count = getLossCount(before, after);
  const standing = getStandingEntries(entries);
  if (
    count === 0 ||
    label === "" ||
    !loseOnRatingDrop ||
    standing.length === 0
  ) {
    return;
  }
  const message = new ChatMessage.implementation({
    type: "detailLoss",
    author: getCardAuthorId(actor),
    speaker: ChatMessage.getSpeaker({ actor: actor as Actor.Stored }),
    content: buildAbilityCardContent({}),
    system: {
      actorUuid: actor.uuid ?? "",
      actorName: (actor.isToken ? actor.token?.name : null) ?? actor.name ?? "",
      img: actor.img ?? "",
      abilityId: ability.id ?? "",
      abilityName: ability.name ?? "",
      label,
      before,
      after,
      count: Math.min(count, standing.length),
      lossStat,
      lost: [],
      testsMade: 0,
    },
  });
  message.applyMode(
    game.settings.get("core", "messageMode") as ChatMessage.Mode,
  );
  await ChatMessage.implementation.create(message.toObject(), {
    keepId: false,
  });
}

/** How many more have to go */
export function getRemainingLosses(message: DetailLossMessage): number {
  return Math.max(0, message.system.count - message.system.lost.length);
}

/** How many smashed ones still want their Stability test */
export function getTestsOwed(message: DetailLossMessage): number {
  const smashed = message.system.lost.filter(({ smashed }) => smashed).length;
  return Math.max(0, smashed - message.system.testsMade);
}

/** Whether this user may say which goes: they own the character */
export function canUserEditDetailLoss(
  user: User,
  message: DetailLossMessage,
): boolean {
  return (
    getDetailLossActor(message)?.testUserPermission(user, "OWNER") ?? false
  );
}

/**
 * Whether this user can settle the card now: the active GM makes the change
 * for them, or with no GM about, they make it themselves if they can
 */
export function canActOnDetailLoss(message: DetailLossMessage): boolean {
  assertGame(game);
  return (
    canUserEditDetailLoss(game.user, message) &&
    (game.users.activeGM !== null || message.canUserModify(game.user, "update"))
  );
}

/**
 * One of them goes: it's marked lost, and the stat (Cthulhu Mythos
 * Potential) goes up by 1. Smashed rather than crumbling, it wants a
 * Stability test too, which the card offers.
 */
async function loseDetail(
  message: DetailLossMessage,
  entryId: string,
  smashed: boolean,
): Promise<void> {
  const actor = getDetailLossActor(message);
  const ability = getDetailLossAbility(message);
  const { entries } = ability?.system.supports ?? { entries: [] };
  const entry = getStandingEntries(entries).find(({ id }) => id === entryId);
  if (
    actor === null ||
    ability === undefined ||
    entry === undefined ||
    getRemainingLosses(message) === 0
  ) {
    return;
  }
  const { lossStat, lost } = message.system;
  const stats = (actor.system as { stats?: Record<string, number> }).stats;
  const stat = settings.pcStats.get()[lossStat];
  const operations: BatchOperation[] = [
    {
      action: "update",
      documentName: "Item",
      updates: [
        {
          _id: ability.id,
          system: {
            supports: {
              entries: entries.map((other) =>
                other.id === entryId ? { ...other, lost: true } : other,
              ),
            },
          },
        },
      ],
      parent: actor,
    },
    {
      action: "update",
      documentName: "ChatMessage",
      updates: [
        {
          _id: message.id,
          system: {
            lost: [...lost, { id: entry.id, name: entry.name, smashed }],
          },
        },
      ],
    },
  ];
  if (lossStat === "" || stats === undefined) {
    await changeTogether(operations);
    return;
  }
  const value = Number(stats[lossStat] ?? stat?.default ?? 0);
  const statUpdate = { system: { stats: { ...stats, [lossStat]: value + 1 } } };
  if (!actor.isToken) {
    operations.push({
      action: "update",
      documentName: "Actor",
      updates: [{ _id: actor.id, ...statUpdate }],
    });
    await changeTogether(operations);
    return;
  }
  // an unlinked token's actor can't go in a batch: if its stat can't be
  // changed, someone has to do it by hand
  await changeTogether(operations);
  try {
    await actor.update(statUpdate);
  } catch (error: unknown) {
    systemLogger.error("Failed to raise a stat", error);
    ui.notifications?.error(
      getTranslated("RaiseStatByHand", {
        ActorName: actor.name ?? "",
        StatName: stat?.name ?? lossStat,
      }),
    );
  }
}

/** A smashed one's Stability test has been made, from the card */
async function recordSmashedTest(message: DetailLossMessage): Promise<void> {
  if (getTestsOwed(message) === 0) return;
  await message.update({
    system: { testsMade: message.system.testsMade + 1 },
  });
}

// one at a time for each ability: two cards about it both write its list
const runExclusive = createKeyedQueue();

/** Make the change, checking it against the card as it is by then */
export function performDetailLossEdit(
  message: DetailLossMessage,
  edit: DetailLossEdit,
): Promise<void> {
  const id = message.id ?? "";
  const { actorUuid, abilityId } = message.system;
  return runExclusive(`${actorUuid}.${abilityId}`, async () => {
    assertGame(game);
    const live = game.messages.get(id);
    if (live === undefined || !isDetailLossMessage(live)) return;
    if (edit.kind === "lose") {
      await loseDetail(live, edit.entryId, edit.smashed);
    } else {
      await recordSmashedTest(live);
    }
  });
}

/**
 * Settle a card: on the active GM's client, so two people can't each pick
 * one when only one has to go. With no GM about, whoever can update the card
 * does it.
 */
export async function editDetailLoss(
  message: DetailLossMessage,
  edit: DetailLossEdit,
): Promise<void> {
  assertGame(game);
  if (!canUserEditDetailLoss(game.user, message)) return;
  if (game.users.activeGM && !game.user.isActiveGM) {
    requestEditDetailLoss({ messageId: message.id ?? "", edit });
    return;
  }
  await performDetailLossEdit(message, edit);
}
