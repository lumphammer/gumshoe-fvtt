import type { SourceData } from "../../fvtt-exports";
import { InvestigatorItem } from "./InvestigatorItem";
import {
  createLinkedActorField,
  linkItemToActor,
  unlinkItemFromActor,
} from "./linkedActor";
import { createSupportSchema, SupportModel } from "./SupportModel";

export const sourceOfStabilitySchema = {
  ...createSupportSchema(),
  /** the actor for the person it is, if it's a person, and they have one */
  actorUuid: createLinkedActorField(),
};

/**
 * A Source of Stability: someone who keeps the character going (Trail of
 * Cthulhu 2e, PG p. 69), or in some games a place, a thing or a pastime
 */
export class SourceOfStabilityModel extends SupportModel<
  typeof sourceOfStabilitySchema,
  SourceOfStabilityItem
> {
  static defineSchema(): typeof sourceOfStabilitySchema {
    return sourceOfStabilitySchema;
  }

  /** Link it to an actor, taking their picture if they have one */
  linkActor = (actor: Actor): Promise<void> =>
    linkItemToActor(this.parent, actor);

  unlinkActor = (): Promise<void> => unlinkItemFromActor(this.parent);
}

export type SourceOfStabilityItem = InvestigatorItem<"sourceOfStability">;

export function isSourceOfStabilityItem(
  x: unknown,
): x is SourceOfStabilityItem {
  return x instanceof InvestigatorItem && x.type === "sourceOfStability";
}

export type SourceOfStabilitySystemData = SourceData<
  typeof sourceOfStabilitySchema
>;
