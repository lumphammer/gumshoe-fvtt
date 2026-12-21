import { settings } from "../../settings/settings";
import { getHealth } from "../attacks/health";
import { isHurtFrom } from "./rules";

/** Whether an actor is Hurt, or worse (see `isHurtFrom`) */
export function isHurt(actor: Actor | null | undefined): boolean {
  return (
    !!actor &&
    isHurtFrom({
      statusesFollowHealth: settings.useWoundStatusEffects.get(),
      statuses: [...actor.statuses],
      health: getHealth(actor),
    })
  );
}

/**
 * Whether being Hurt affects an actor's tests and Investigative spends: they
 * are, and the rule is in use. (It always affects their attacks.)
 */
export function hasHurtPenalties(actor: Actor | null | undefined): boolean {
  return settings.useHurtPenalties.get() && isHurt(actor);
}
