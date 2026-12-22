import {
  ArrayField,
  BooleanField,
  NumberField,
  SchemaField,
  StringField,
  TypeDataModel,
} from "../../fvtt-exports";

export const detailLossMessageSchema = {
  /** the character, who may be an unlinked token */
  actorUuid: new StringField({ nullable: false, required: true }),
  actorName: new StringField({ nullable: false, required: true }),
  img: new StringField({ nullable: false, required: true }),
  /** the personal detail, from the settings: e.g. Pillars of Sanity */
  detailName: new StringField({ nullable: false, required: true }),
  slotIndex: new NumberField({ nullable: false, required: true, initial: 0 }),
  /** the ability whose rating fell, e.g. Sanity */
  abilityName: new StringField({ nullable: false, required: true }),
  before: new NumberField({ nullable: false, required: true, initial: 0 }),
  after: new NumberField({ nullable: false, required: true, initial: 0 }),
  /** how many have to go */
  count: new NumberField({ nullable: false, required: true, initial: 1 }),
  /** the PC stat which goes up for each, if any */
  lossStat: new StringField({ nullable: false, required: true, initial: "" }),
  /** the ones which have gone, in order */
  lost: new ArrayField(
    new SchemaField({
      id: new StringField({ nullable: false, required: true }),
      name: new StringField({ nullable: false, required: true }),
      /** rather than crumbling: it costs a Stability test (PG p. 111) */
      smashed: new BooleanField({
        nullable: false,
        required: true,
        initial: false,
      }),
    }),
  ),
  /** Stability tests made for smashed ones, from the card */
  testsMade: new NumberField({ nullable: false, required: true, initial: 0 }),
};

/**
 * Chat message subtype for a rating dropping below a multiple of 3, so that
 * personal details it supports have to go: Pillars of Sanity (Trail of
 * Cthulhu 2e, PG pp. 110–111). See `rules.ts`.
 */
export class DetailLossMessageModel extends TypeDataModel<
  typeof detailLossMessageSchema,
  ChatMessage.Implementation
> {
  static defineSchema(): typeof detailLossMessageSchema {
    return detailLossMessageSchema;
  }
}

export type DetailLossMessage = ChatMessage.OfType<"detailLoss">;

export function isDetailLossMessage(
  message: ChatMessage,
): message is DetailLossMessage {
  return message.type === "detailLoss";
}

/**
 * The character a card's about, if they're still around. An unlinked token's
 * uuid leads to the base actor once the token's linked, and that isn't them.
 */
export function getDetailLossActor(
  message: DetailLossMessage,
): Actor.Implementation | null {
  const { actorUuid } = message.system;
  const actor = fromUuidSync(actorUuid);
  return actor instanceof Actor && actor.uuid === actorUuid
    ? (actor as unknown as Actor.Implementation)
    : null;
}
