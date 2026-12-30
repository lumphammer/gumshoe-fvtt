import {
  ArrayField,
  BooleanField,
  NumberField,
  SchemaField,
  StringField,
  TypedObjectField,
  TypeDataModel,
} from "../../fvtt-exports";
import { darknessValues } from "../darkness/rules";
import { createLethalityFields } from "../schemaFields";
import { coverValues, defaultBurstSize, fireModeValues } from "./rules";

const createDamageRollField = () =>
  new SchemaField({
    die: new NumberField({ nullable: false, required: true, initial: 0 }),
    total: new NumberField({ nullable: false, required: true, initial: 0 }),
    /** what it really rolled, if they paid to replace it with their spend */
    rolledDie: new NumberField({
      nullable: true,
      required: true,
      initial: null,
    }),
  });

const createDamageRollsField = () =>
  new ArrayField(createDamageRollField(), {
    nullable: false,
    required: true,
    initial: () => [],
  });

const attackTargetSchema = {
  /** local id for this entry, so a token can't get confused with itself */
  id: new StringField({ nullable: false, required: true, blank: false }),
  tokenUuid: new StringField({ nullable: false, required: true }),
  /** snapshot, in case the token goes away */
  name: new StringField({ nullable: false, required: true }),
  img: new StringField({ nullable: false, required: true }),
  cover: new StringField({
    nullable: false,
    required: true,
    choices: coverValues,
    initial: "partial",
  }),
  /** how dark it is where they are */
  darkness: new StringField({
    nullable: false,
    required: true,
    choices: darknessValues,
    initial: "none",
  }),
  /** carrying a light, or caught in the glow of one */
  litUp: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  /** snapshot of whether they were surprised, and so easier to hit */
  surprised: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  /** when null, use the target's armor stat */
  armorOverride: new NumberField({
    nullable: true,
    required: true,
    initial: null,
  }),
  /** chosen to get Shot Dry's extra damage */
  shotDryBonus: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  /** added by walking fire, or paid for, rather than aimed at */
  walked: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  /**
   * how many instances of damage an extra target takes, for Trail of Cthulhu's
   * automatic fire
   */
  instances: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 1,
    initial: 1,
  }),
  damageRolls: createDamageRollsField(),
  /** a record of damage having been applied, so it can be undone */
  applied: new SchemaField(
    {
      previousHealth: new NumberField({ nullable: false, required: true }),
      newHealth: new NumberField({ nullable: false, required: true }),
    },
    { nullable: true, required: true, initial: null },
  ),
};

/**
 * The part of an attack message the combat rules care about. Kept separate so
 * it can be checked against the hand-written `AttackData` type which the pure
 * rules code uses (see attackDataTypes.test-d.ts).
 */
export const attackDataSchema = {
  fireMode: new StringField({
    nullable: false,
    required: true,
    choices: fireModeValues,
    initial: "single",
  }),
  /** e.g. "close range" (see `WeaponAttackPanel`) */
  rangeName: new StringField({ nullable: false, required: true }),
  hitTotal: new NumberField({ nullable: false, required: true, initial: 0 }),
  /** the unmodified die (the higher of two), for critical hits */
  hitDie: new NumberField({ nullable: false, required: true, initial: 0 }),
  /** the points they spent to add to the hit roll */
  attackSpend: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 0,
    initial: 0,
  }),
  /** snapshot of whether the attacker was Hurt when they attacked */
  attackerIsHurt: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  /**
   * snapshot of whether the attacker was Exhausted when they attacked (with
   * the rule on)
   */
  attackerIsExhausted: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  /**
   * snapshot of whether the attacker was surprised when they attacked (with
   * the rule on)
   */
  attackerIsSurprised: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  /**
   * snapshot of what the attacker having a rating of 0 in the ability adds to
   * Hit Thresholds
   */
  zeroRatedHitThresholdModifier: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    initial: 0,
  }),
  /**
   * the attacker had a rating of 0 in the ability, and a 1 is an automatic,
   * damaging failure
   */
  oneIsDamagingFailure: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  /** a 1 found the gun empty, so it misses */
  gunFoundEmpty: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  /** one of the two enemies they fired two pistols at is harder to hit */
  secondTargetHitThresholdModifier: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    initial: 0,
  }),
  isGunfire: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  /**
   * where it was aimed, if it was a called shot. Its extra damage is in the
   * damage formula already
   */
  calledShot: new SchemaField(
    {
      name: new StringField({ nullable: false, required: true }),
      hitThresholdModifier: new NumberField({
        nullable: false,
        required: true,
        integer: true,
        initial: 0,
      }),
      damageModifier: new NumberField({
        nullable: false,
        required: true,
        integer: true,
        initial: 0,
      }),
    },
    { nullable: true, required: true, initial: null },
  ),
  /** snapshot of the weapon's ammo per burst: the bullets a burst shares out */
  burstSize: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 1,
    initial: defaultBurstSize,
  }),
  /** fired full-auto by Trail of Cthulhu's rules */
  marginAutofire: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  /** an unmodified 6 on full-auto, with the Shot Dry rule on */
  isShotDry: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  /** snapshot of the weapon's Lethality, if it has one and the rule is on */
  lethality: new SchemaField(createLethalityFields(), {
    nullable: true,
    required: true,
    initial: null,
  }),
  /** so we can roll more damage later, e.g. for a crit or a new target */
  damageFormula: new StringField({ nullable: false, required: true }),
  damageParams: new TypedObjectField(
    new NumberField({ nullable: false, required: true }),
    {
      nullable: false,
      required: true,
      initial: () => ({}),
    },
  ),
  /**
   * Damage rolls which belong to the attack but no target is using: to start
   * with, the one shown on the attack card, and later any rolls from a target
   * which has been removed. Targets take these before anything new gets
   * rolled, so damage doesn't change when you add, remove, or re-add a target.
   */
  unusedDamageRolls: createDamageRollsField(),
  targets: new ArrayField(new SchemaField(attackTargetSchema), {
    nullable: false,
    required: true,
    initial: () => [],
  }),
};

export const attackMessageSchema = {
  ...attackDataSchema,
  /** the weapon, which may be on an unlinked token's actor */
  weaponUuid: new StringField({ nullable: false, required: true }),
  /**
   * the ability they attacked with, in case the weapon's changes. (Older cards
   * don't have it: see `getAttackAbilityName`.)
   */
  abilityName: new StringField({
    nullable: false,
    required: true,
    initial: "",
  }),
  /** snapshots, in case the weapon goes away */
  weaponName: new StringField({ nullable: false, required: true }),
  weaponImg: new StringField({ nullable: false, required: true }),
  /** points spent just to shoot at that range (Extended Range, p. 098) */
  rangeSpend: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 0,
    initial: 0,
  }),
  /** points spent on an extra die (Mastery: Trail of Cthulhu 2e, PG p. 85) */
  extraDieSpend: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 0,
    initial: 0,
  }),
  /** points spent to fire this pistol along with another */
  secondPistolSpend: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 0,
    initial: 0,
  }),
  /** points spent from dedicated pools, which are part of `attackSpend` */
  pools: new ArrayField(
    new SchemaField({
      name: new StringField({ nullable: false, required: true }),
      spend: new NumberField({ nullable: false, required: true }),
    }),
    { nullable: false, required: true, initial: () => [] },
  ),
  /** whether this attack jammed the weapon */
  weaponJammed: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
};

/**
 * Chat message subtype for weapon attacks.
 */
export class AttackMessageModel extends TypeDataModel<
  typeof attackMessageSchema,
  ChatMessage.Implementation
> {
  static defineSchema(): typeof attackMessageSchema {
    return attackMessageSchema;
  }
}
