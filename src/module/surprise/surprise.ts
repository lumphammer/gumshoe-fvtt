import { systemLogger } from "../../functions/utilities";
import { settings } from "../../settings/settings";
import { surprisedStatusId } from "./rules";

/** Whether an actor has the Surprised status, and the rule is in use */
export function isSurprised(actor: Actor | null | undefined): boolean {
  return (
    settings.useSurprise.get() &&
    (actor?.statuses.has(surprisedStatusId) ?? false)
  );
}

/**
 * Whether an attack on this actor is at a lower Hit Threshold because
 * they're surprised, which only some games have
 */
export function isEasierToHit(actor: Actor | null | undefined): boolean {
  return settings.surpriseLowersHitThreshold.get() && isSurprised(actor);
}

/**
 * Surprise lasts for one round: take the status away from everyone in the
 * fight. For the GM, as a round ends. If it goes wrong, the fight goes on.
 */
export async function endSurprise(
  combatants: readonly { readonly actor: Actor | null }[],
): Promise<void> {
  const actors = new Set(
    combatants.flatMap(({ actor }) =>
      actor?.isOwner && isSurprised(actor) ? [actor] : [],
    ),
  );
  await Promise.all(
    [...actors].map((actor) =>
      actor
        .toggleStatusEffect(surprisedStatusId, { active: false })
        .catch((error: unknown) => {
          systemLogger.error("Failed to clear the Surprised status", error);
        }),
    ),
  );
}
