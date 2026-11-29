import { createKeyedQueue } from "../functions/createKeyedQueue";
import { getTranslated } from "../functions/getTranslated";
import { assertGame } from "../functions/isGame";
import { systemLogger } from "../functions/utilities";
import {
  doesPoolChangeExhaust,
  exhaustedStatusId,
} from "../module/exhaustion/rules";
import { isGeneralAbilityItem } from "../module/items/generalAbility";
import { settings } from "../settings/settings";

/**
 * Update options key for the pools of abilities which exhaust their owner at
 * 0, before a change, keyed by the item's uuid (one options object is shared
 * by a whole batch update).
 */
const poolsBeforeKey = "investigatorExhaustingPoolsBefore";

type StashOptions = {
  [poolsBeforeKey]?: Record<string, number>;
};

const runExclusive = createKeyedQueue();

/**
 * With the Exhausted rule on (Trail of Cthulhu 2e, PG p. 101), make an
 * ability's owner Exhausted when its pool drops to 0 or below, if it's set to
 * "exhaust its owner at 0" (ToC's Psi, PG p. 64). Before a change to the pool
 * we stash the old pool in the update options; afterwards, on the client which
 * made the change (so it owns the actor), we apply the status. It's never
 * taken away here: a refresh or the player does that. The status itself is
 * registered with the wound statuses (`installWoundStatusHandler`).
 */
export function installExhaustionHandler(): void {
  Hooks.on("preUpdateItem", (item, changes, options) => {
    if (
      !settings.useExhaustion.get() ||
      !item.actor ||
      item.uuid === null ||
      !isGeneralAbilityItem(item) ||
      !item.system.exhaustsAtZero ||
      (changes as { system?: { pool?: unknown } }).system?.pool === undefined
    ) {
      return;
    }
    const stashOptions = options as StashOptions;
    stashOptions[poolsBeforeKey] ??= {};
    stashOptions[poolsBeforeKey][item.uuid] = item.system.pool;
  });

  Hooks.on("updateItem", (item, changes, options, userId) => {
    assertGame(game);
    const actor = item.actor;
    if (
      game.userId !== userId ||
      !actor ||
      actor.uuid === null ||
      item.uuid === null ||
      !isGeneralAbilityItem(item)
    ) {
      return;
    }
    const before = (options as StashOptions)[poolsBeforeKey]?.[item.uuid];
    if (
      before === undefined ||
      !doesPoolChangeExhaust(before, item.system.pool)
    ) {
      return;
    }
    // the actor's uuid is unique even for unlinked tokens
    runExclusive(actor.uuid, async () => {
      if (actor.statuses.has(exhaustedStatusId)) return;
      await actor.toggleStatusEffect(exhaustedStatusId, { active: true });
    }).catch((error: unknown) => {
      systemLogger.error("Failed to apply the Exhausted status", error);
      ui.notifications?.error(
        getTranslated("ExhaustedStatusUpdateFailed", {
          ActorName: actor.name ?? "",
        }),
      );
    });
  });
}
