// Foundry glue for abilities like Cthulhu Mythos, which cost Stability and
// Sanity to use. The rules are in `rules.ts`.

import * as constants from "../../constants";
import { buildAbilityCardContent } from "../../functions/buildAbilityCardContent";
import type { BatchOperation } from "../../functions/changeTogether";
import { changeTogether, poolUpdate } from "../../functions/changeTogether";
import { createKeyedQueue } from "../../functions/createKeyedQueue";
import { getTranslated } from "../../functions/getTranslated";
import { assertGame } from "../../functions/isGame";
import type { Draw } from "../abilityTests/draws";
import { findOverdrawn } from "../abilityTests/draws";
import {
  getDrawSources,
  getDrawUpdates,
  runWithDrawsHeld,
} from "../abilityTests/refundSpends";
import type { PCActor } from "../actors/pc";
import type { AbilityItem } from "../items/exports";
import { isAbilityItem } from "../items/exports";
import type { PillarLossMessage } from "../pillars/PillarLossMessageModel";
import { isPillarLossMessage } from "../pillars/PillarLossMessageModel";
import { getStabilityThresholds } from "../stability/settings";
import type { RevelationMessage } from "./RevelationMessageModel";
import {
  getRevelationActor,
  isRevelationMessage,
} from "./RevelationMessageModel";
import { getPointsWithoutRevelation, getRevelationChanges } from "./rules";

// one at a time for each character, so a double click can't cost them twice
const runExclusive = createKeyedQueue();

/** What the GM says a revelation was, and costs */
export type RevelationRuling = {
  revealed: string;
  stability: number;
  sanity: number;
};

// (by type rather than `isPCActor`: pc.ts imports the abilities, and they
// import this)
const isPC = (actor: Actor.Implementation | null): actor is PCActor =>
  actor?.type === constants.pc;

async function spendAndPost(
  ability: AbilityItem,
  spend: number,
  cost: number,
  draws: readonly Draw[],
): Promise<Draw | undefined> {
  assertGame(game);
  const { actor } = ability;
  if (actor === null) return undefined;
  // they may have been spent since they were picked, on another sheet say
  if (spend > 0 && spend > ability.system.pool) {
    return {
      kind: "ability",
      id: ability.id ?? "",
      name: ability.name ?? "",
      spend,
      addsToRoll: true,
    };
  }
  const overdrawn = findOverdrawn(draws, getDrawSources(actor, draws));
  if (overdrawn) return overdrawn;
  const message = new ChatMessage.implementation({
    type: "revelation",
    speaker: ChatMessage.getSpeaker({ actor: actor as Actor.Stored }),
    // a bare marker for the card to render into
    content: buildAbilityCardContent({}),
    system: {
      actorUuid: actor.uuid ?? "",
      actorName: (actor.isToken ? actor.token?.name : null) ?? actor.name ?? "",
      img: ability.img ?? "",
      abilityName: ability.name ?? "",
      spend,
      pools: draws.map(({ name, spend }) => ({ name, spend })),
    },
  });
  // the GM has to see it, to settle it, and whoever posted it has to see what
  // it cost them
  const mode = game.settings.get("core", "messageMode") as ChatMessage.Mode;
  message.applyMode(mode === "blind" || mode === "self" ? "gm" : mode);
  const drawUpdates = getDrawUpdates(actor, draws, 1);
  await changeTogether([
    // an update which changes nothing would count as cancelled
    ...(cost === 0 ? [] : [poolUpdate(ability, ability.system.pool - cost)]),
    ...(drawUpdates.length === 0
      ? []
      : [
          {
            action: "update" as const,
            documentName: "Item" as const,
            updates: drawUpdates,
            parent: actor,
          },
        ]),
    {
      action: "create",
      documentName: "ChatMessage",
      data: [message.toObject()],
    },
  ]);
  return undefined;
}

/**
 * Spend points (`cost`, which a Boost can make less than `spend`) from an
 * ability like Cthulhu Mythos, if any, and from dedicated pools, with a card
 * for the GM to say what that costs. Resolves to a spend which can't be made,
 * if there is one: then none are.
 */
export function postRevelation(
  ability: AbilityItem,
  spend: number,
  cost: number,
  draws: readonly Draw[],
): Promise<Draw | undefined> {
  const { actor } = ability;
  if (actor === null) return Promise.resolve(undefined);
  return runExclusive(actor.uuid ?? "", () =>
    runWithDrawsHeld(actor, () => spendAndPost(ability, spend, cost, draws)),
  );
}

/**
 * Whether this user says what a card's revelation costs: the GM does, as long
 * as whoever posted it owns the character (a player could write one about
 * anyone)
 */
export function canRuleOnRevelation(message: RevelationMessage): boolean {
  assertGame(game);
  return (
    game.user.isGM &&
    message.author !== null &&
    (getRevelationActor(message)?.testUserPermission(message.author, "OWNER") ??
      false)
  );
}

/** Do something with a card as it is by the time its turn comes */
function withLiveCard(
  message: RevelationMessage,
  status: RevelationMessage["system"]["status"],
  job: (live: RevelationMessage, actor: PCActor) => Promise<void>,
): Promise<void> {
  const id = message.id ?? "";
  return runExclusive(message.system.actorUuid, async () => {
    assertGame(game);
    const live = game.messages.get(id);
    if (
      live === undefined ||
      !isRevelationMessage(live) ||
      live.system.status !== status ||
      !canRuleOnRevelation(live)
    ) {
      return;
    }
    const actor = getRevelationActor(live);
    if (isPC(actor)) await job(live, actor);
  });
}

const abilityUpdate = (
  actor: PCActor,
  id: string,
  system: { pool?: number; rating?: number },
): BatchOperation => ({
  action: "update",
  documentName: "Item",
  updates: [{ _id: id, system }],
  parent: actor,
});

const pointsOf = (ability: AbilityItem | undefined) =>
  ability === undefined
    ? null
    : {
        id: ability.id ?? "",
        name: ability.name ?? "",
        pool: ability.system.pool,
        rating: ability.system.rating,
      };

/** The GM's said what it revealed: take what that costs */
export function applyRevelation(
  message: RevelationMessage,
  { revealed, stability, sanity }: RevelationRuling,
): Promise<void> {
  return withLiveCard(message, "waiting", async (live, actor) => {
    const changes = getRevelationChanges({
      stability: pointsOf(actor.system.getStabilityAbility()),
      sanity: pointsOf(actor.system.getSanityAbility()),
      loss: { stability, sanity },
      thresholds: getStabilityThresholds(),
    });
    const ids = [...new Set(changes.map(({ id }) => id))];
    await changeTogether([
      ...ids.map((id) =>
        abilityUpdate(
          actor,
          id,
          Object.fromEntries(
            changes
              .filter((change) => change.id === id)
              .map(({ field, after }) => [field, after]),
          ),
        ),
      ),
      {
        action: "update",
        documentName: "ChatMessage",
        updates: [
          { _id: live.id, system: { status: "done", revealed, changes } },
        ],
      },
    ]);
  });
}

/**
 * The card asking for a Pillar of Sanity to go because of this, if it's still
 * waiting: settle it for as many as have gone already
 */
function settlePillarLoss(
  actor: PCActor,
  { name, before, after }: RevelationMessage["system"]["changes"][number],
): BatchOperation[] {
  assertGame(game);
  const card = game.messages.contents.findLast(
    (message): message is typeof message & PillarLossMessage =>
      isPillarLossMessage(message) &&
      message.system.actorUuid === actor.uuid &&
      message.system.abilityName === name &&
      message.system.before === before &&
      message.system.after === after,
  );
  if (card === undefined || card.system.lost.length >= card.system.count) {
    return [];
  }
  return [
    {
      action: "update",
      documentName: "ChatMessage",
      updates: [{ _id: card.id, system: { count: card.system.lost.length } }],
    },
  ];
}

/**
 * Give back what it cost, for the GM to think again. Pillars of Sanity which
 * have gone already stay lost: they can be brought back on the Psyche tab.
 */
export function undoRevelation(message: RevelationMessage): Promise<void> {
  return withLiveCard(message, "done", async (live, actor) => {
    const { changes } = live.system;
    const ids = [...new Set(changes.map(({ id }) => id))];
    await changeTogether([
      ...ids.flatMap((id) => {
        const ability = actor.items.get(id);
        // one that's gone has nothing to give back
        if (!isAbilityItem(ability)) return [];
        const { pool, rating } = ability.system;
        const after = getPointsWithoutRevelation(
          { pool, rating },
          changes.filter((change) => change.id === id),
          ability.system.getRatingCap(),
        );
        return after.pool === pool && after.rating === rating
          ? []
          : [abilityUpdate(actor, id, after)];
      }),
      ...changes
        .filter(({ field }) => field === "rating")
        .flatMap((change) => settlePillarLoss(actor, change)),
      {
        action: "update",
        documentName: "ChatMessage",
        updates: [
          {
            _id: live.id,
            system: { status: "waiting", revealed: "", changes: [] },
          },
        ],
      },
    ]);
  });
}

/** Say that something went wrong, for a rejected promise */
export function warnRevelationFailed(): void {
  ui.notifications?.error(getTranslated("RevelationFailed"));
}
