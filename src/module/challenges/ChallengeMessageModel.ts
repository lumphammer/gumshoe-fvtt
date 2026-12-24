import {
  ArrayField,
  BooleanField,
  NumberField,
  SchemaField,
  StringField,
  TypeDataModel,
} from "../../fvtt-exports";
import { standardDifficulty } from "../abilityTests/outcome";

/**
 * - open: tests can be made, unless it's been overcome (which is worked out
 *   from the total)
 * - ended: the GM called an end to it
 */
export const challengeStatuses = ["open", "ended"] as const;

export const challengeMessageSchema = {
  status: new StringField({
    nullable: false,
    required: true,
    choices: challengeStatuses,
    initial: "open",
  }),
  /** what they're trying to do */
  name: new StringField({ nullable: false, required: true }),
  /** what the running total has to reach */
  challengeDifficulty: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 1,
  }),
  /** each test's Difficulty */
  testDifficulty: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    initial: standardDifficulty,
  }),
  /** the General abilities that can be used, or none for any of them */
  abilityNames: new ArrayField(
    new StringField({ nullable: false, required: true }),
    { nullable: false, required: true, initial: () => [] },
  ),
  /** players see who's tried, and how it went, but no numbers */
  hidden: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  /** the tests made so far: see `Contribution` in `rules.ts` */
  contributions: new ArrayField(
    new SchemaField({
      testId: new StringField({ nullable: false, required: true }),
      actorName: new StringField({ nullable: false, required: true }),
      abilityName: new StringField({ nullable: false, required: true }),
      amount: new NumberField({
        nullable: false,
        required: true,
        integer: true,
        min: 0,
      }),
      isSecret: new BooleanField({
        nullable: false,
        required: true,
        initial: false,
      }),
    }),
    { nullable: false, required: true, initial: () => [] },
  ),
  /** what the GM's added or taken off by hand */
  adjustment: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    initial: 0,
  }),
};

/** Chat message subtype for continuing challenges (see `rules.ts`) */
export class ChallengeMessageModel extends TypeDataModel<
  typeof challengeMessageSchema,
  ChatMessage.Implementation
> {
  static defineSchema(): typeof challengeMessageSchema {
    return challengeMessageSchema;
  }
}

export type ChallengeMessage = ChatMessage.OfType<"challenge">;

export function isChallengeMessage(
  message: ChatMessage,
): message is ChallengeMessage {
  return message.type === "challenge";
}
