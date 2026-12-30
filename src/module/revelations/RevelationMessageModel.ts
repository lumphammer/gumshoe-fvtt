import {
  ArrayField,
  NumberField,
  SchemaField,
  StringField,
  TypeDataModel,
} from "../../fvtt-exports";

export const revelationMessageSchema = {
  /** waiting for the GM to say what it cost, or done */
  status: new StringField({
    nullable: false,
    required: true,
    choices: ["waiting", "done"] as const,
    initial: "waiting",
  }),
  /** the character, who may be an unlinked token */
  actorUuid: new StringField({ nullable: false, required: true }),
  actorName: new StringField({ nullable: false, required: true }),
  img: new StringField({ nullable: false, required: true }),
  /** the ability they used, and what they spent */
  abilityName: new StringField({ nullable: false, required: true }),
  spend: new NumberField({ nullable: false, required: true, initial: 0 }),
  /** what they spent from dedicated pools */
  pools: new ArrayField(
    new SchemaField({
      name: new StringField({ nullable: false, required: true }),
      spend: new NumberField({ nullable: false, required: true }),
    }),
    { nullable: false, required: true, initial: () => [] },
  ),
  /** what the GM said it revealed, once they have */
  revealed: new StringField({ nullable: false, required: true, initial: "" }),
  /** what that cost */
  changes: new ArrayField(
    new SchemaField({
      id: new StringField({ nullable: false, required: true }),
      name: new StringField({ nullable: false, required: true }),
      field: new StringField({
        nullable: false,
        required: true,
        choices: ["pool", "rating"] as const,
        initial: "pool",
      }),
      before: new NumberField({ nullable: false, required: true, initial: 0 }),
      after: new NumberField({ nullable: false, required: true, initial: 0 }),
    }),
  ),
};

/**
 * Chat message subtype for using an ability like Cthulhu Mythos, which costs
 * what the GM says (see `rules.ts`)
 */
export class RevelationMessageModel extends TypeDataModel<
  typeof revelationMessageSchema,
  ChatMessage.Implementation
> {
  static defineSchema(): typeof revelationMessageSchema {
    return revelationMessageSchema;
  }
}

export type RevelationMessage = ChatMessage.OfType<"revelation">;

export function isRevelationMessage(
  message: ChatMessage,
): message is RevelationMessage {
  return message.type === "revelation";
}

/**
 * The character a card's about, if they're still around. An unlinked token's
 * uuid leads to the base actor once the token's linked, and that isn't them.
 */
export function getRevelationActor(
  message: RevelationMessage,
): Actor.Implementation | null {
  const { actorUuid } = message.system;
  const actor = fromUuidSync(actorUuid);
  return actor instanceof Actor && actor.uuid === actorUuid
    ? (actor as unknown as Actor.Implementation)
    : null;
}
