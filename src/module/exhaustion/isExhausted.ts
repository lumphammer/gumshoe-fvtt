import { settings } from "../../settings/settings";
import { exhaustedStatusId } from "./rules";

/**
 * Whether an actor is Exhausted (Trail of Cthulhu 2e, PG p. 101): they have
 * the status, and the rule is in use
 */
export function isExhausted(actor: Actor | null | undefined): boolean {
  return (
    settings.useExhaustion.get() &&
    (actor?.statuses.has(exhaustedStatusId) ?? false)
  );
}
