import {
  ArrayField,
  BooleanField,
  NumberField,
  SchemaField,
  StringField,
  TypedObjectField,
  TypeDataModel,
} from "../../fvtt-exports";
import { stabilityStates } from "../stability/states";
import { drawKinds } from "./draws";
import { difficultyModifierKinds } from "./outcome";

/**
 * - requested: waiting for the GM to set the Difficulty, with the points
 *   already spent. Nothing's been rolled.
 * - rolling: the GM's client is rolling it (and showing the dice).
 * - rolled: the message has its roll.
 * - cancelled: never rolled, and the points went back.
 */
export const abilityTestStatuses = [
  "requested",
  "rolling",
  "rolled",
  "cancelled",
] as const;

export type AbilityTestStatus = (typeof abilityTestStatuses)[number];

export const abilityTestMessageSchema = {
  status: new StringField({
    nullable: false,
    required: true,
    choices: abilityTestStatuses,
    initial: "rolled",
  }),
  /** the ability, which may be on an unlinked token's actor */
  abilityUuid: new StringField({ nullable: false, required: true }),
  /** snapshots, in case the ability goes away */
  abilityName: new StringField({ nullable: false, required: true }),
  abilityImg: new StringField({ nullable: false, required: true }),
  /** the roll, settled when the test is made, so the GM can roll it later */
  formula: new StringField({ nullable: false, required: true }),
  params: new TypedObjectField(
    new NumberField({ nullable: false, required: true }),
    { nullable: false, required: true, initial: () => ({}) },
  ),
  /** points spent from the ability's pool */
  spend: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 0,
    initial: 0,
  }),
  /** what each of them added to the roll (2 for Trail of Cthulhu 2e's Fleeing) */
  rollPerPoint: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 1,
    initial: 1,
  }),
  /**
   * points spent from the ability's pool on an extra die, which don't add to
   * the roll (Mastery: Trail of Cthulhu 2e, PG p. 85)
   */
  extraDieSpend: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 0,
    initial: 0,
  }),
  /**
   * points taken from other items on the same actor as the ability: Bonds
   * (Fall of DELTA GREEN, p. 120), the ability powering it (Trail of
   * Cthulhu 2e, PG p. 64), and dedicated pools (PG p. 81). See `draws.ts`.
   */
  draws: new ArrayField(
    new SchemaField({
      kind: new StringField({
        nullable: false,
        required: true,
        choices: drawKinds,
        initial: "bond",
      }),
      /** the item, to refund */
      id: new StringField({ nullable: false, required: true, initial: "" }),
      /** snapshot, in case the item goes away */
      name: new StringField({ nullable: false, required: true }),
      spend: new NumberField({ nullable: false, required: true }),
      /** false for a cost, like activating a powered ability */
      addsToRoll: new BooleanField({
        nullable: false,
        required: true,
        initial: true,
      }),
    }),
    { nullable: false, required: true, initial: () => [] },
  ),
  /**
   * what others who assisted added to the roll, for a test made together. (The
   * group's card has what they paid.)
   */
  assists: new ArrayField(
    new SchemaField({
      name: new StringField({ nullable: false, required: true }),
      spend: new NumberField({ nullable: false, required: true }),
      toRoll: new NumberField({ nullable: false, required: true }),
    }),
    { nullable: false, required: true, initial: () => [] },
  ),
  /** the `groupTest` message it was made from, or "" */
  groupTestId: new StringField({
    nullable: false,
    required: true,
    initial: "",
  }),
  /** the `challenge` message it counts towards, or "" */
  challengeId: new StringField({
    nullable: false,
    required: true,
    initial: "",
  }),
  /** the `contest` message it's part of, or "", and which turn it was */
  contestId: new StringField({
    nullable: false,
    required: true,
    initial: "",
  }),
  contestTurn: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 0,
    initial: 0,
  }),
  /**
   * how many foes they were running away from (see `fleeing/rules.ts`), or 0
   * for any other test
   */
  fleeingFrom: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 0,
    initial: 0,
  }),
  /**
   * What changed the Difficulty when the test was made (e.g. Shaken, or
   * Exhausted). Read through `fromStoredDifficultyModifier`.
   */
  difficultyModifiers: new ArrayField(
    new SchemaField({
      kind: new StringField({
        nullable: false,
        required: true,
        choices: difficultyModifierKinds,
      }),
      /** the Stability state, for that kind; null for the others */
      state: new StringField({
        nullable: true,
        required: true,
        initial: null,
        choices: stabilityStates,
      }),
      amount: new NumberField({ nullable: false, required: true }),
    }),
    { nullable: false, required: true, initial: () => [] },
  ),
  /**
   * the ability was zero-rated, and its rules make a roll of 1 an automatic,
   * damaging failure (see `zeroRated/rules.ts`)
   */
  oneIsDamagingFailure: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  /** while it's rolling, the user whose client is rolling it */
  rollingUserId: new StringField({
    nullable: true,
    required: true,
    initial: null,
  }),
  /**
   * asked for in blind mode: the request goes to the GM (so whoever asked can
   * still withdraw it), and the roll is blind
   */
  blindRoll: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  difficulty: new SchemaField(
    {
      /**
       * the Difficulty before modifiers. null while requested, or if it was
       * rolled without one. The GM can change it after the roll.
       */
      base: new NumberField({
        nullable: true,
        required: true,
        integer: true,
        initial: null,
      }),
      /** players see how it went, but not the number */
      hidden: new BooleanField({
        nullable: false,
        required: true,
        initial: false,
      }),
    },
    { nullable: false, required: true },
  ),
};

/**
 * Chat message subtype for ability tests.
 */
export class AbilityTestMessageModel extends TypeDataModel<
  typeof abilityTestMessageSchema,
  ChatMessage.Implementation
> {
  static defineSchema(): typeof abilityTestMessageSchema {
    return abilityTestMessageSchema;
  }

  static migrateData(source) {
    // cards from before draws had only Bond spends
    if (Array.isArray(source.bondSpends) && !Array.isArray(source.draws)) {
      source.draws = source.bondSpends.map((bondSpend) => ({
        ...bondSpend,
        kind: "bond",
        addsToRoll: true,
      }));
    }
    return super.migrateData(source);
  }
}

export type AbilityTestMessage = ChatMessage.OfType<"abilityTest">;

export function isAbilityTestMessage(
  message: ChatMessage,
): message is AbilityTestMessage {
  return message.type === "abilityTest";
}
