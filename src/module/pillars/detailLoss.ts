// Foundry glue for losing personal details counted by a rating, e.g. Pillars
// of Sanity (Trail of Cthulhu 2e, PG pp. 110–111). The rules are in
// `rules.ts`.

import type { PersonalDetail } from "@lumphammer/investigator-fvtt-types";

import { buildAbilityCardContent } from "../../functions/buildAbilityCardContent";
import type { BatchOperation } from "../../functions/changeTogether";
import { changeTogether } from "../../functions/changeTogether";
import { assertGame } from "../../functions/isGame";
import { settings } from "../../settings/settings";
import type { PCActor } from "../actors/pc";
import { getPersonalDetailsInSlotIn } from "../actors/pcDerived";
import type { AbilityItem } from "../items/exports";
import { canUser } from "../permissions";
import type { DetailLossMessage } from "./DetailLossMessageModel";
import { getDetailLossActor } from "./DetailLossMessageModel";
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

/** Whether this user can say which goes */
export function canActOnDetailLoss(message: DetailLossMessage): boolean {
  assertGame(game);
  return (
    canUser(getDetailLossActor(message), "OWNER") &&
    message.canUserModify(game.user, "update")
  );
}

/**
 * One of them goes: it's marked lost, and the stat (Cthulhu Mythos
 * Potential) goes up by 1. Smashed rather than crumbling, it wants a
 * Stability test too, which the card offers.
 */
export async function loseDetail(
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
  const statDefault = settings.pcStats.get()[lossStat]?.default ?? 0;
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
  if (lossStat !== "" && stats !== undefined) {
    const value = Number(stats[lossStat] ?? statDefault);
    const statUpdate = {
      system: { stats: { ...stats, [lossStat]: value + 1 } },
    };
    if (actor.isToken) {
      // an unlinked token's actor can't go in a batch
      await changeTogether(operations);
      await actor.update(statUpdate);
      return;
    }
    operations.push({
      action: "update",
      documentName: "Actor",
      updates: [{ _id: actor.id, ...statUpdate }],
    });
  }
  await changeTogether(operations);
}

/** A smashed one's Stability test has been made, from the card */
export async function recordSmashedTest(
  message: DetailLossMessage,
): Promise<void> {
  if (getTestsOwed(message) === 0) return;
  await message.update({
    system: { testsMade: message.system.testsMade + 1 },
  });
}
