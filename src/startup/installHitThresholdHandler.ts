import { createKeyedQueue } from "../functions/createKeyedQueue";
import { getTranslated } from "../functions/getTranslated";
import { assertGame } from "../functions/isGame";
import { systemLogger } from "../functions/utilities";
import { isPCActor } from "../module/actors/pc";
import { getHitThresholdForRatingChange } from "../module/hitThreshold/rules";
import { isGeneralAbilityItem } from "../module/items/generalAbility";
import { settings } from "../settings/settings";

/**
 * Update options key for the ratings of abilities which raise their owner's
 * Hit Threshold, before a change, keyed by the item's uuid (one options object
 * is shared by a whole batch update).
 */
const ratingsBeforeKey = "investigatorHitThresholdRatingsBefore";

type StashOptions = {
  [ratingsBeforeKey]?: Record<string, number>;
};

const runExclusive = createKeyedQueue();

/**
 * The rating `item` counts towards its owner's Hit Threshold: 0 unless it's a
 * PC's ability with the name that raises it
 */
function getHitThresholdRating(item: Item.Implementation): number {
  const abilityName = settings.hitThresholdAbility.get();
  return abilityName !== "" &&
    item.name === abilityName &&
    isPCActor(item.actor) &&
    isGeneralAbilityItem(item)
    ? item.system.rating
    : 0;
}

function handleRatingChange(
  item: Item.Implementation,
  before: number,
  after: number,
) {
  const actor = item.actor;
  const stat = settings.pcStats.get()["hitThreshold"];
  if (!isPCActor(actor) || actor.uuid === null || stat === undefined) return;
  const hitThreshold = getHitThresholdForRatingChange(
    before,
    after,
    stat.default,
  );
  if (hitThreshold === null) return;
  // the actor's uuid is unique even for unlinked tokens
  runExclusive(actor.uuid, async () => {
    await actor.update({ system: { stats: { hitThreshold } } });
  }).catch((error: unknown) => {
    systemLogger.error("Failed to update the Hit Threshold", error);
    ui.notifications?.error(
      getTranslated("HitThresholdUpdateFailed", {
        ActorName: actor.name ?? "",
      }),
    );
  });
}

/**
 * With an ability set to raise Hit Threshold (Athletics, in most games), keep
 * a PC's in step when its rating crosses 8, whether it's edited, or the
 * ability is added, removed or renamed. Otherwise a Hit Threshold changed by hand is
 * left alone. Before a change to the rating we stash the old one in the update
 * options; afterwards, the client which made the change (so it owns the actor)
 * updates the actor. NPCs' Hit Thresholds come from their stat blocks.
 */
export function installHitThresholdHandler(): void {
  Hooks.on("preUpdateItem", (item, changes, options) => {
    const { name, system } = changes as {
      name?: unknown;
      system?: { rating?: unknown };
    };
    if (
      item.uuid === null ||
      !isPCActor(item.actor) ||
      (name === undefined && system?.rating === undefined)
    ) {
      return;
    }
    const stashOptions = options as StashOptions;
    stashOptions[ratingsBeforeKey] ??= {};
    stashOptions[ratingsBeforeKey][item.uuid] = getHitThresholdRating(item);
  });

  Hooks.on("updateItem", (item, _changes, options, userId) => {
    assertGame(game);
    if (game.userId !== userId || item.uuid === null) return;
    const before = (options as StashOptions)[ratingsBeforeKey]?.[item.uuid];
    if (before === undefined) return;
    handleRatingChange(item, before, getHitThresholdRating(item));
  });

  // (an actor created with its abilities, e.g. imported or duplicated, already
  // has its Hit Threshold: these only run for items added or removed later)
  Hooks.on("createItem", (item, _options, userId) => {
    assertGame(game);
    if (game.userId !== userId) return;
    handleRatingChange(item, 0, getHitThresholdRating(item));
  });

  Hooks.on("deleteItem", (item, _options, userId) => {
    assertGame(game);
    if (game.userId !== userId) return;
    handleRatingChange(item, getHitThresholdRating(item), 0);
  });
}
