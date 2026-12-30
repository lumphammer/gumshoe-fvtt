// Giving back the points an ability test took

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
export function getDrawUpdates(
  actor: Actor,
  draws: readonly Draw[],
  sign: 1 | -1,
) {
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

/**
 * Move points between the draws' items and their pools: `sign` 1 takes them,
 * -1 gives them back. Items that have gone are skipped.
 */
async function applyDraws(
  actor: Actor,
  draws: readonly Draw[],
  sign: 1 | -1,
): Promise<void> {
  const updates = getDrawUpdates(actor, draws, sign);
  if (updates.length > 0) {
    await actor.updateEmbeddedDocuments("Item", updates);
  }
}

/**
 * Take the points a test draws from other items on the ability's actor, if
 * they can all still give them: otherwise take none, and resolve to a draw
 * which can't be made
 */
export function takeDraws(
  ability: Item,
  draws: readonly Draw[],
): Promise<Draw | undefined> {
  const actor = ability.parent;
  if (!(actor instanceof Actor)) {
    return Promise.resolve(draws.find(({ spend }) => spend > 0));
  }
  return runExclusive(actor.uuid ?? "", async () => {
    const overdrawn = findOverdrawn(draws, getDrawSources(actor, draws));
    if (overdrawn) return overdrawn;
    await applyDraws(actor, draws, 1);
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
      await applyDraws(actor, draws, -1);
    }
  });
}
