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
  abilities: new ArrayField(
    new SchemaField({
      id: new StringField({ nullable: false, required: true }),
      name: new StringField({ nullable: false, required: true }),
      before: new NumberField({ nullable: false, required: true, initial: 0 }),
      after: new NumberField({ nullable: false, required: true, initial: 0 }),
    }),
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
