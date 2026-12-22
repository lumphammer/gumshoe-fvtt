// Foundry glue for losing personal details counted by a rating, e.g. Pillars
// of Sanity (Trail of Cthulhu 2e, PG pp. 110–111). The rules are in
// `rules.ts`.

import type { PersonalDetail } from "@lumphammer/investigator-fvtt-types";

import { buildAbilityCardContent } from "../../functions/buildAbilityCardContent";
import type { BatchOperation } from "../../functions/changeTogether";
import { changeTogether } from "../../functions/changeTogether";
import { createKeyedQueue } from "../../functions/createKeyedQueue";
import { getTranslated } from "../../functions/getTranslated";
import { assertGame } from "../../functions/isGame";
import { requestEditDetailLoss, systemLogger } from "../../functions/utilities";
import { settings } from "../../settings/settings";
import type { PCActor } from "../actors/pc";
import { getPersonalDetailsInSlotIn } from "../actors/pcDerived";
import type { AbilityItem } from "../items/exports";
import type { DetailLossMessage } from "./DetailLossMessageModel";
import {
  getDetailLossActor,
  isDetailLossMessage,
} from "./DetailLossMessageModel";
import type { DetailLossEdit } from "./detailLossEdits";
import { getLossCount } from "./rules";

/** the Stability test for a smashed Pillar (PG p. 111) */
export const smashedTestLoss = 6;

/** The personal details which go when this ability's rating drops */
function getDetailsLostWith(
  abilityName: string,
): { detail: PersonalDetail; slotIndex: number }[] {
  return settings.personalDetails
    .get()
    .map((detail, slotIndex) => ({ detail, slotIndex }))
    .filter(
      ({ detail }) =>
        detail.type === "item" &&
        detail.loseOnRatingDrop === true &&
        (detail.countedBy ?? "") !== "" &&
        detail.countedBy === abilityName,
    );
}

/** The ones in a slot which haven't been lost yet */
export function getStandingDetails(actor: Actor, slotIndex: number) {
  return getPersonalDetailsInSlotIn(actor.items.contents, slotIndex).filter(
    (item) => !item.system.lost,
  );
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
 * A card for each kind of personal detail which has to go now that this
 * ability's rating has fallen, if there are any left to lose
 */
export async function postDetailLosses(
  actor: PCActor,
  ability: AbilityItem,
  before: number,
  after: number,
): Promise<void> {
  assertGame(game);
  const count = getLossCount(before, after);
  if (count === 0) return;
  for (const { detail, slotIndex } of getDetailsLostWith(ability.name ?? "")) {
    const standing = getStandingDetails(actor, slotIndex);
    if (standing.length === 0) continue;
    const message = new ChatMessage.implementation({
      type: "detailLoss",
      author: getCardAuthorId(actor),
      speaker: ChatMessage.getSpeaker({ actor: actor as Actor.Stored }),
      content: buildAbilityCardContent({}),
      system: {
        actorUuid: actor.uuid ?? "",
        actorName:
          (actor.isToken ? actor.token?.name : null) ?? actor.name ?? "",
        img: actor.img ?? "",
        detailName: detail.name,
        slotIndex,
        abilityName: ability.name ?? "",
        before,
        after,
        count: Math.min(count, standing.length),
        lossStat: detail.lossStat ?? "",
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
  itemId: string,
  smashed: boolean,
): Promise<void> {
  const actor = getDetailLossActor(message);
  const item = actor?.items.get(itemId);
  if (
    actor === null ||
    item === undefined ||
    getRemainingLosses(message) === 0 ||
    !getStandingDetails(actor, message.system.slotIndex).some(
      ({ id }) => id === itemId,
    )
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
      updates: [{ _id: item.id, system: { lost: true } }],
      parent: actor,
    },
    {
      action: "update",
      documentName: "ChatMessage",
      updates: [
        {
          _id: message.id,
          system: {
            lost: [...lost, { id: item.id ?? "", name: item.name, smashed }],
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

// one at a time for each card
const runExclusive = createKeyedQueue();

/** Make the change, checking it against the card as it is by then */
export function performDetailLossEdit(
  message: DetailLossMessage,
  edit: DetailLossEdit,
): Promise<void> {
  const id = message.id ?? "";
  return runExclusive(id, async () => {
    assertGame(game);
    const live = game.messages.get(id);
    if (live === undefined || !isDetailLossMessage(live)) return;
    if (edit.kind === "lose") {
      await loseDetail(live, edit.itemId, edit.smashed);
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
