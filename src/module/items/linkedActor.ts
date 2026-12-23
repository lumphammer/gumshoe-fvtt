import { StringField } from "../../fvtt-exports";
import { isDefaultActorImage } from "../../functions/isDefaultActorImage";

/** The uuid of the actor an item is about: a Bond or Source of Stability */
export const createLinkedActorField = () =>
  new StringField({
    nullable: true,
    required: false,
    blank: false,
    initial: null,
  });

/** Link an item to an actor, taking their picture if they have one */
export async function linkItemToActor(
  item: Item.Implementation,
  actor: Actor,
): Promise<void> {
  await item.update({
    ...(isDefaultActorImage(actor.img) ? {} : { img: actor.img }),
    system: { actorUuid: actor.uuid },
  });
}

export async function unlinkItemFromActor(
  item: Item.Implementation,
): Promise<void> {
  await item.update({ system: { actorUuid: null } });
}
