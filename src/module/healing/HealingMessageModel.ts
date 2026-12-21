import {
  BooleanField,
  NumberField,
  SchemaField,
  StringField,
  TypeDataModel,
} from "../../fvtt-exports";
import { healingKinds, healingProblems } from "./rules";

/**
 * - done
 * - refused: it turned out it couldn't be done, and nothing was spent
 * - undone: by the GM, and everything went back
 */
export const healingStatuses = ["done", "refused", "undone"] as const;

export const healingMessageSchema = {
  status: new StringField({
    nullable: false,
    required: true,
    choices: healingStatuses,
    initial: "done",
  }),
  kind: new StringField({
    nullable: false,
    required: true,
    choices: healingKinds,
    initial: "heal",
  }),
  /** the ability used, which may be on an unlinked token's actor */
  abilityUuid: new StringField({ nullable: false, required: true }),
  /** snapshots, in case the ability goes away */
  abilityName: new StringField({ nullable: false, required: true }),
  abilityImg: new StringField({ nullable: false, required: true }),
  /** the actor being healed, which may be an unlinked token's */
  patientUuid: new StringField({ nullable: false, required: true }),
  patientName: new StringField({ nullable: false, required: true }),
  /** the pool restored, e.g. Health */
  poolName: new StringField({ nullable: false, required: true }),
  /** the pool is the patient's Health (so steadying them is stabilising) */
  isHealth: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  /** the item which is the pool, to undo it */
  poolUuid: new StringField({ nullable: false, required: true, initial: "" }),
  /** points it took */
  spend: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 0,
    initial: 0,
  }),
  /** the pool before and after, once points have been restored */
  restored: new SchemaField(
    {
      before: new NumberField({ nullable: false, required: true }),
      after: new NumberField({ nullable: false, required: true }),
    },
    { nullable: true, required: true, initial: null },
  ),
  /** why it was refused */
  problem: new StringField({
    nullable: true,
    required: true,
    choices: healingProblems,
    initial: null,
  }),
};

/**
 * Chat message subtype for healing someone (see `rules.ts`). The GM's client
 * posts it, so unless there was no GM around, its author is a GM, and nobody
 * else can have changed what it says.
 */
export class HealingMessageModel extends TypeDataModel<
  typeof healingMessageSchema,
  ChatMessage.Implementation
> {
  static defineSchema(): typeof healingMessageSchema {
    return healingMessageSchema;
  }
}

export type HealingMessage = ChatMessage.OfType<"healing">;

export function isHealingMessage(
  message: ChatMessage,
): message is HealingMessage {
  return message.type === "healing";
}
