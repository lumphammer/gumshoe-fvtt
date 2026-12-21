import { findHealthAbilityIn } from "../actors/pcDerived";
import { isActiveCharacterActor } from "../actors/types";
import type { GeneralAbilityItem } from "../items/generalAbility";
import { isGeneralAbilityItem } from "../items/generalAbility";

const healthResourceId = "health";

/**
 * Find the general ability which represents an actor's Health (see
 * `findHealthAbilityIn`).
 */
export function findHealthAbility(
  actor: Actor,
): GeneralAbilityItem | undefined {
  const ability = findHealthAbilityIn(actor.items.contents);
  return isGeneralAbilityItem(ability) ? ability : undefined;
}

/**
 * Get an actor's current Health, or null if it doesn't seem to have any.
 */
export function getHealth(actor: Actor): number | null {
  const ability = findHealthAbility(actor);
  if (ability) {
    return ability.system.pool;
  }
  if (isActiveCharacterActor(actor)) {
    return actor.system.resources[healthResourceId]?.value ?? null;
  }
  return null;
}

/**
 * Set an actor's Health. We deliberately don't clamp to the ability's minimum:
 * plenty of NPC Health abilities have a minimum of 0, but wound states only
 * mean anything below that. `options` are for the update.
 */
export async function setHealth(
  actor: Actor,
  value: number,
  options: object = {},
): Promise<void> {
  const ability = findHealthAbility(actor);
  if (ability) {
    await ability.update({ system: { pool: value } }, options);
  } else if (isActiveCharacterActor(actor)) {
    await actor.update(
      { system: { resources: { [healthResourceId]: { value } } } },
      options,
    );
  }
}

/** Read a numeric stat, which may not be configured for this actor type */
export function getStat(actor: Actor, statId: string): number | null {
  if (!isActiveCharacterActor(actor)) {
    return null;
  }
  const value = actor.system.stats[statId];
  return typeof value === "number" ? value : null;
}

/** Unnatural creatures are immune (p. 093) */
export function isImmuneToLethality(actor: Actor): boolean {
  return isActiveCharacterActor(actor) && actor.system.immuneToLethality;
}

/** PCs and NPCs have a flag (ghouls, dogs, etc. aren't human) */
export function isHumanActor(actor: Actor): boolean {
  return isActiveCharacterActor(actor) && actor.system.isHuman;
}
