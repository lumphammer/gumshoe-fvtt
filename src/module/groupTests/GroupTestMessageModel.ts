import {
  ArrayField,
  NumberField,
  SchemaField,
  StringField,
  TypeDataModel,
} from "../../fvtt-exports";
import { helperKinds } from "./rules";

/**
 * - gathering: others can join, and the leader can test
 * - testing: the leader's making the test, so nobody can come or go
 * - tested: the leader's made the test (or asked the GM for its Difficulty:
 *   if that's withdrawn, this goes back to gathering)
 * - cancelled: called off, and everyone's points went back
 */
export const groupTestStatuses = [
  "gathering",
  "testing",
  "tested",
  "cancelled",
] as const;

export const groupTestMessageSchema = {
  status: new StringField({
    nullable: false,
    required: true,
    choices: groupTestStatuses,
    initial: "gathering",
  }),
  /** the leader, who may be an unlinked token's actor */
  leaderUuid: new StringField({ nullable: false, required: true }),
  leaderName: new StringField({ nullable: false, required: true }),
  /** the leader's ability */
  abilityUuid: new StringField({ nullable: false, required: true }),
  /** the others join with theirs of the same name */
  abilityName: new StringField({ nullable: false, required: true }),
  abilityImg: new StringField({ nullable: false, required: true }),
  /** who's joined: see `Helper` in `rules.ts` */
  helpers: new ArrayField(
    new SchemaField({
      actorUuid: new StringField({ nullable: false, required: true }),
      name: new StringField({ nullable: false, required: true }),
      kind: new StringField({
        nullable: false,
        required: true,
        choices: helperKinds,
      }),
      abilityUuid: new StringField({
        nullable: false,
        required: true,
        initial: "",
      }),
      spend: new NumberField({
        nullable: false,
        required: true,
        integer: true,
        min: 0,
        initial: 0,
      }),
      toRoll: new NumberField({
        nullable: false,
        required: true,
        integer: true,
        min: 0,
        initial: 0,
      }),
    }),
    { nullable: false, required: true, initial: () => [] },
  ),
  /** while it's testing: which attempt, and whose */
  claimId: new StringField({ nullable: false, required: true, initial: "" }),
  claimUserId: new StringField({
    nullable: false,
    required: true,
    initial: "",
  }),
  /** the `abilityTest` message, once it's tested */
  testId: new StringField({ nullable: false, required: true, initial: "" }),
};

/**
 * Chat message subtype for gathering people to make a test together (see
 * `rules.ts`). The GM's client posts it, so unless there was no GM around, its
 * author is a GM, and nobody else can have changed what it says.
 */
export class GroupTestMessageModel extends TypeDataModel<
  typeof groupTestMessageSchema,
  ChatMessage.Implementation
> {
  static defineSchema(): typeof groupTestMessageSchema {
    return groupTestMessageSchema;
  }
}

export type GroupTestMessage = ChatMessage.OfType<"groupTest">;

export function isGroupTestMessage(
  message: ChatMessage,
): message is GroupTestMessage {
  return message.type === "groupTest";
}
