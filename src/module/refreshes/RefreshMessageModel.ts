import {
  ArrayField,
  NumberField,
  SchemaField,
  StringField,
  TypeDataModel,
} from "../../fvtt-exports";
import { refreshKinds } from "./rules";

export const refreshMessageSchema = {
  /** undone: the points were taken back, e.g. the haven wasn't safe */
  status: new StringField({
    nullable: false,
    required: true,
    choices: ["done", "undone"] as const,
    initial: "done",
  }),
  kind: new StringField({
    nullable: false,
    required: true,
    choices: refreshKinds,
    initial: "points",
  }),
  /** the abilities' actor, which may be an unlinked token's */
  actorUuid: new StringField({ nullable: false, required: true }),
  actorName: new StringField({ nullable: false, required: true }),
  img: new StringField({ nullable: false, required: true }),
  /** what it was for, if they said */
  reason: new StringField({ nullable: false, required: true, initial: "" }),
  /** what was rolled, if a die said how many points */
  die: new NumberField({ nullable: true, required: true, initial: null }),
  abilities: new ArrayField(
    new SchemaField({
      id: new StringField({ nullable: false, required: true }),
      name: new StringField({ nullable: false, required: true }),
      before: new NumberField({ nullable: false, required: true, initial: 0 }),
      after: new NumberField({ nullable: false, required: true, initial: 0 }),
    }),
  ),
  /**
   * weapons which got back the points they give for firing full-auto, and what
   * had been used (see `fullAutoPools.ts`)
   */
  fullAutoPools: new ArrayField(
    new SchemaField({
      id: new StringField({ nullable: false, required: true }),
      combatId: new StringField({
        nullable: true,
        required: true,
        initial: null,
      }),
      points: new NumberField({
        nullable: false,
        required: true,
        integer: true,
        min: 0,
        initial: 0,
      }),
    }),
    { nullable: false, required: true, initial: () => [] },
  ),
};

/** Chat message subtype for getting some points back (see `rules.ts`) */
export class RefreshMessageModel extends TypeDataModel<
  typeof refreshMessageSchema,
  ChatMessage.Implementation
> {
  static defineSchema(): typeof refreshMessageSchema {
    return refreshMessageSchema;
  }
}

export type RefreshMessage = ChatMessage.OfType<"refresh">;

export function isRefreshMessage(
  message: ChatMessage,
): message is RefreshMessage {
  return message.type === "refresh";
}

/**
 * The actor a card's about, if they're still around. An unlinked token's uuid
 * leads to the base actor once the token's linked, and that isn't them.
 */
export function getRefreshedActor(
  message: RefreshMessage,
): Actor.Implementation | null {
  const { actorUuid } = message.system;
  const actor = fromUuidSync(actorUuid);
  return actor instanceof Actor && actor.uuid === actorUuid
    ? (actor as unknown as Actor.Implementation)
    : null;
}

/**
 * Whether whoever posted a card owns the character it's about: a player could
 * write one about anyone
 */
export function isRefreshGenuine(message: RefreshMessage): boolean {
  return (
    message.author !== null &&
    (getRefreshedActor(message)?.testUserPermission(message.author, "OWNER") ??
      false)
  );
}
