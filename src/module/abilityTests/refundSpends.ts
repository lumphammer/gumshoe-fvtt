// Giving back the points an ability test took

import type { BatchOperation } from "../../functions/changeTogether";
import { changeTogether } from "../../functions/changeTogether";
import { createKeyedQueue } from "../../functions/createKeyedQueue";
import * as constants from "../../constants";
import { isBondItem } from "../items/bond";
import type { Draw, DrawSource } from "./draws";
import { findOverdrawn, getDrawTotals, getPointsAfterDraw } from "./draws";

/**
 * Taking and refunding read the pools they change, so two at once to the same
 * actor would lose one: they run one at a time per actor.
 */
const runExclusive = createKeyedQueue();

/** For anything else which changes the pools draws come from */
export const runWithDrawsHeld = <T>(
  actor: Actor,
  job: () => Promise<T>,
): Promise<T> => runExclusive(actor.uuid ?? "", job);

/** An item a test can draw from, as it is now, if it's one */
function toDrawSource(item: Item | undefined): DrawSource | undefined {
  if (item === undefined) return undefined;
  if (isBondItem(item)) {
    return {
      kind: "bond",
      id: item.id ?? "",
      name: item.name ?? "",
      points: item.system.points,
    };
  }
  const pool = (item.system as { pool?: unknown }).pool;
  return typeof pool === "number"
    ? {
        kind: item.type === constants.dedicatedPool ? "dedicated" : "ability",
        id: item.id ?? "",
        name: item.name ?? "",
        points: pool,
      }
    : undefined;
}

/** The items on an actor that draws could take from, as they are now */
export function getDrawSources(
  actor: Actor,
  draws: readonly Draw[],
): DrawSource[] {
  return [...getDrawTotals(draws).keys()].flatMap(
    (id) => toDrawSource(actor.items.get(id)) ?? [],
  );
}

/** The updates which take draws from (`sign` 1) their items, or give them back */
function getDrawUpdates(actor: Actor, draws: readonly Draw[], sign: 1 | -1) {
  const totals = getDrawTotals(draws);
  return getDrawSources(actor, draws).map((source) => ({
    _id: source.id,
    system: {
      [source.kind === "bond" ? "points" : "pool"]: getPointsAfterDraw(
        source,
        sign * (totals.get(source.id) ?? 0),
      ),
    },
  }));
}

const itemUpdate = (actor: Actor, update: object): BatchOperation => ({
  action: "update",
  documentName: "Item",
  updates: [update],
  parent: actor,
});

/**
 * Taking draws, for a batch: each on its own, so the batch can tell if a hook
 * cancels one
 */
export const getDrawOperations = (
  actor: Actor,
  draws: readonly Draw[],
): BatchOperation[] =>
  getDrawUpdates(actor, draws, 1).map((update) => itemUpdate(actor, update));

/**
 * Take the points a test or a spend costs, from an ability's pool and its
 * draws, all or none. Resolves to one which can't be made, if there is one;
 * throws if a hook cancels any of them.
 */
export function takeSpends(
  ability: Item,
  {
    spend,
    cost = spend,
    draws,
  }: {
    /** from the ability's own pool */
    spend: number;
    /** what that takes from it, if a Boost makes it less */
    cost?: number;
    draws: readonly Draw[];
  },
): Promise<Draw | undefined> {
  const actor = ability.parent;
  if (!(actor instanceof Actor)) {
    return Promise.resolve(draws.find(({ spend }) => spend > 0));
  }
  return runExclusive(actor.uuid ?? "", async () => {
    // as it is now: it may have been spent since it was picked
    const { pool } = ability.system as { pool: number };
    if (spend > 0 && spend > pool) {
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
    const operations = [
      ...(cost === 0
        ? []
        : [
            itemUpdate(actor, {
              _id: ability.id ?? "",
              system: { pool: pool - cost },
            }),
          ]),
      ...getDrawOperations(actor, draws),
    ];
    if (operations.length > 0) await changeTogether(operations);
    return undefined;
  });
}

/** Give back the points spent from an ability's pool, and its draws */
export function refundSpends({
  ability,
  spend,
  draws,
}: {
  ability: Item;
  spend: number;
  draws: readonly Draw[];
}): Promise<void> {
  const actor = ability.parent;
  return runExclusive(actor?.uuid ?? ability.uuid ?? "", async () => {
    const pool = (ability.system as { pool?: unknown }).pool;
    if (spend > 0 && typeof pool === "number") {
      await ability.update({ system: { pool: pool + spend } });
    }
    if (actor instanceof Actor) {
      const updates = getDrawUpdates(actor, draws, -1);
      if (updates.length > 0) {
        await actor.updateEmbeddedDocuments("Item", updates);
      }
    }
  });
}
