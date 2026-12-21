import { systemId } from "../constants";
import { createKeyedQueue } from "../functions/createKeyedQueue";
import { getTranslated } from "../functions/getTranslated";
import { systemLogger } from "../functions/utilities";
import { getHealth } from "../module/attacks/health";
import { getWoundState, type WoundState } from "../module/attacks/rules";
import { exhaustedStatusId } from "../module/exhaustion/rules";
import {
  getWoundStatusTransition,
  type WoundStatusState,
} from "../module/attacks/woundStatus";
import { settings } from "../settings/settings";
import { watchHealth } from "./watchHealth";

const statusIconsPath = `systems/${systemId}/assets/icons/status`;

/**
 * Our own statuses. They're always available, so they can be used by hand
 * even when they aren't applied automatically. Dead is Foundry's own.
 * Exhausted (Trail of Cthulhu 2e, PG p. 101) isn't a wound state, but sits
 * with them: see `installExhaustionHandler`.
 */
const woundStatusEffects = [
  {
    id: "hurt",
    _id: "investigatorHurt",
    name: "investigator.WoundStateHurt",
    img: `${statusIconsPath}/hurt.svg`,
  },
  {
    id: "seriouslyWounded",
    _id: "investigSerWound",
    name: "investigator.WoundStateSeriouslyWounded",
    img: `${statusIconsPath}/seriously-wounded.svg`,
  },
  {
    id: exhaustedStatusId,
    _id: "investigExhaustd",
    name: "investigator.Exhausted",
    img: `${statusIconsPath}/exhausted.svg`,
  },
];

function getStatusId(state: WoundStatusState): string {
  return state === "dead" ? CONFIG.specialStatusEffects.DEFEATED : state;
}

const runExclusive = createKeyedQueue();

function updateWoundStatus(actor: Actor, before: WoundState): void {
  if (actor.uuid === null) return;
  // the actor's uuid is unique even for unlinked tokens
  runExclusive(actor.uuid, async () => {
    const health = getHealth(actor);
    if (health === null) return;
    const transition = getWoundStatusTransition(before, getWoundState(health));
    if (transition === null) return;
    for (const state of transition.remove) {
      await actor.toggleStatusEffect(getStatusId(state), { active: false });
    }
    if (transition.add !== null) {
      await actor.toggleStatusEffect(getStatusId(transition.add), {
        active: true,
        overlay: transition.add === "dead",
      });
    }
  }).catch((error: unknown) => {
    systemLogger.error("Failed to update wound status", error);
    ui.notifications?.error(
      getTranslated("WoundStatusUpdateFailed", { ActorName: actor.name }),
    );
  });
}

/**
 * Register the Hurt, Seriously Wounded and Exhausted statuses, and (if the
 * setting is on) keep Hurt, Seriously Wounded and Dead in step with Health.
 * A change to Health swaps the statuses if the wound state has changed.
 */
export function installWoundStatusHandler(): void {
  Hooks.once("init", () => {
    CONFIG.statusEffects.push(...woundStatusEffects);
  });

  watchHealth({
    key: "investigatorWoundHealthBefore",
    isWatched: () => settings.useWoundStatusEffects.get(),
    onChange: (actor, before) =>
      updateWoundStatus(actor, getWoundState(before)),
  });
}
