import { getTranslated } from "../functions/getTranslated";
import { assertGame } from "../functions/isGame";
import { systemLogger } from "../functions/utilities";
import { isPCActor } from "../module/actors/pc";
import { isGeneralAbilityItem } from "../module/items/generalAbility";
import * as constants from "../constants";
import { isPillarLossMessage } from "../module/pillars/PillarLossMessageModel";
import {
  canUserEditPillarLoss,
  performPillarLossEdit,
  postPillarLosses,
} from "../module/pillars/pillarLoss";
import type { EditPillarLossArgs } from "../types";

const ratingsBeforeKey = "investigatorRatingsBefore";

type StashOptions = {
  [ratingsBeforeKey]?: Record<string, number>;
};

type RatingChanges = { system?: { rating?: unknown } };

/**
 * When a PC's Sanity rating drops below a multiple of 3, ask which Pillar of
 * Sanity has to go (see `module/pillars`), however the rating's changed: a
 * test, the sheet, a script. And on the active GM's client, settle those
 * cards for everyone else.
 */
export function installPillarLossHandler(): void {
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
    postPillarLosses(actor, item, before, item.system.rating).catch(
      (error: unknown) => {
        systemLogger.error("Failed to post a loss card", error);
        ui.notifications?.error(getTranslated("PillarLossFailed"));
      },
    );
  });

  Hooks.once("ready", () => {
    Hooks.on(
      constants.editPillarLoss,
      ({ messageId, edit }: EditPillarLossArgs, requestingUserId: string) => {
        assertGame(game);
        // the GM's own changes don't come this way
        if (!game.user.isActiveGM || requestingUserId === game.userId) {
          return;
        }
        const message = game.messages.get(messageId);
        const user = game.users.get(requestingUserId);
        if (
          message === undefined ||
          !isPillarLossMessage(message) ||
          user === undefined ||
          !canUserEditPillarLoss(user, message)
        ) {
          return;
        }
        performPillarLossEdit(message, edit, user).catch((error: unknown) => {
          systemLogger.error("Failed to settle a loss card", error);
          ui.notifications?.error(getTranslated("PillarLossFailed"));
        });
      },
    );
  });
}
