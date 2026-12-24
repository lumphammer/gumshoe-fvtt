import {
  ArrayField,
  BooleanField,
  NumberField,
  SchemaField,
  StringField,
  TypeDataModel,
} from "../../fvtt-exports";
import { standardDifficulty } from "../abilityTests/outcome";
import { contestKinds } from "./rules";

/**
 * - open: whoever's turn it is can test, unless it's been won (which is worked
 *   out from the tests)
 * - ended: the GM called an end to it
 */
export const contestStatuses = ["open", "ended"] as const;

export const contestMessageSchema = {
  status: new StringField({
    nullable: false,
    required: true,
    choices: contestStatuses,
    initial: "open",
  }),
  kind: new StringField({
    nullable: false,
    required: true,
    choices: contestKinds,
    initial: "basic",
  }),
  /** both contestants, whoever acts first first */
  sides: new ArrayField(
    new SchemaField({
      /** who, which may be an unlinked token's actor */
      actorUuid: new StringField({ nullable: false, required: true }),
      abilityUuid: new StringField({ nullable: false, required: true }),
      /** snapshots, in case they go away */
      name: new StringField({ nullable: false, required: true }),
      abilityName: new StringField({ nullable: false, required: true }),
      /** before any raises */
      difficulty: new NumberField({
        nullable: false,
        required: true,
        integer: true,
        initial: standardDifficulty,
      }),
    }),
    { nullable: false, required: true, initial: () => [], min: 2, max: 2 },
  ),
  /** players see who's succeeded, but no numbers */
  hidden: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  /** the tests made so far, in turn: see `ContestTest` in `rules.ts` */
  tests: new ArrayField(
    new SchemaField({
      testId: new StringField({ nullable: false, required: true }),
      isSuccess: new BooleanField({
        nullable: false,
        required: true,
        initial: false,
      }),
      margin: new NumberField({
        nullable: false,
        required: true,
        integer: true,
      }),
      isRaised: new BooleanField({
        nullable: false,
        required: true,
        initial: false,
      }),
      isSecret: new BooleanField({
        nullable: false,
        required: true,
        initial: false,
      }),
    }),
    { nullable: false, required: true, initial: () => [] },
  ),
  /** the GM's pick, for a tied quick contest */
  tieWinner: new NumberField({
    nullable: true,
    required: true,
    integer: true,
    choices: [0, 1],
    initial: null,
  }),
};

/** Chat message subtype for contests (see `rules.ts`) */
export class ContestMessageModel extends TypeDataModel<
  typeof contestMessageSchema,
  ChatMessage.Implementation
> {
  static defineSchema(): typeof contestMessageSchema {
    return contestMessageSchema;
  }
}

export type ContestMessage = ChatMessage.OfType<"contest">;

export function isContestMessage(
  message: ChatMessage,
): message is ContestMessage {
  return message.type === "contest";
}
