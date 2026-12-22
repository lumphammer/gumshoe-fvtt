import { getTranslated } from "../functions/getTranslated";
import { assertGame } from "../functions/isGame";
import { systemLogger } from "../functions/utilities";
import { isPCActor } from "../module/actors/pc";
import { isGeneralAbilityItem } from "../module/items/generalAbility";
import * as constants from "../constants";
import { isDetailLossMessage } from "../module/pillars/DetailLossMessageModel";
import {
  canUserEditDetailLoss,
  performDetailLossEdit,
  postDetailLosses,
} from "../module/pillars/detailLoss";
import type { EditDetailLossArgs } from "../types";

const ratingsBeforeKey = "investigatorRatingsBefore";

type StashOptions = {
  [ratingsBeforeKey]?: Record<string, number>;
};

type RatingChanges = { system?: { rating?: unknown } };

/**
 * When a PC's rating drops below a multiple of 3, ask which of what it
 * supports has to go, e.g. a Pillar of Sanity (see `module/pillars`). However the rating's changed: a test, the sheet, a
 * script. And on the active GM's client, settle those cards for everyone
 * else.
 */
export function installDetailLossHandler(): void {
  Hooks.on("preUpdateItem", (item, changes, options) => {
    if (
      !isPCActor(item.actor) ||
      !isGeneralAbilityItem(item) ||
      item.uuid === null ||
      typeof (changes as RatingChanges).system?.rating !== "number"
    ) {
      return;
    }
    const stashOptions = options as StashOptions;
    stashOptions[ratingsBeforeKey] ??= {};
    stashOptions[ratingsBeforeKey][item.uuid] = item.system.rating;
  });

  Hooks.on("updateItem", (item, _changes, options, userId) => {
    assertGame(game);
    const actor = item.actor;
    if (
      game.userId !== userId ||
      !isPCActor(actor) ||
      !isGeneralAbilityItem(item) ||
      item.uuid === null
    ) {
      return;
    }
    const before = (options as StashOptions)[ratingsBeforeKey]?.[item.uuid];
    if (before === undefined) return;
    postDetailLosses(actor, item, before, item.system.rating).catch(
      (error: unknown) => {
        systemLogger.error("Failed to post a loss card", error);
        ui.notifications?.error(getTranslated("DetailLossFailed"));
      },
    );
  });

  Hooks.once("ready", () => {
    Hooks.on(
      constants.editDetailLoss,
      ({ messageId, edit }: EditDetailLossArgs, requestingUserId: string) => {
        assertGame(game);
        // the GM's own changes don't come this way
        if (!game.user.isActiveGM || requestingUserId === game.userId) {
          return;
        }
        const message = game.messages.get(messageId);
        const user = game.users.get(requestingUserId);
        if (
          message === undefined ||
          !isDetailLossMessage(message) ||
          user === undefined ||
          !canUserEditDetailLoss(user, message)
        ) {
          return;
        }
        performDetailLossEdit(message, edit).catch((error: unknown) => {
          systemLogger.error("Failed to settle a loss card", error);
          ui.notifications?.error(getTranslated("DetailLossFailed"));
        });
      },
    );
  });
}
