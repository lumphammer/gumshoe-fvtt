import * as constants from "../../constants";
import { buildAbilityCardContent } from "../../functions/buildAbilityCardContent";
import type { SourceData } from "../../fvtt-exports";
import {
  BooleanField,
  NumberField,
  SchemaField,
  StringField,
} from "../../fvtt-exports";
import type { MwRefreshGroup } from "../../types";
import type { HealingConfig } from "../healing/rules";
import type { AbilityZeroRatedSetting } from "../zeroRated/rules";
import { migrateHideIfZeroRated } from "../zeroRated/rules";
import { AbilityModel } from "./AbilityModel";
import { createAbilitySchema } from "./createAbilitySchema";
import type { InvestigativeAbilityItem } from "./investigativeAbility";
import { InvestigatorItem } from "./InvestigatorItem";

export const generalAbilitySchema = {
  ...createAbilitySchema(),
  canBeInvestigative: new BooleanField({ nullable: false, required: true }),
  goesFirstInCombat: new BooleanField({ nullable: false, required: true }),
  mwTrumps: new StringField({ nullable: false, required: true }),
  mwTrumpedBy: new StringField({ nullable: false, required: true }),
  mwRefreshGroup: new NumberField({
    nullable: false,
    required: true,
    choices: [2, 4, 8],
    initial: 2,
  }),
  combatBonus: new NumberField({ nullable: false, required: true, initial: 0 }),
  damageBonus: new NumberField({ nullable: false, required: true, initial: 0 }),
  isPushPool: new BooleanField({ nullable: false, required: true }),
  linkToResource: new BooleanField({ nullable: false, required: true }),
  resourceId: new StringField({ nullable: false, required: true }),
  /**
   * What happens when it's used at a rating of 0: the world's rules (see
   * `zeroRated/rules.ts`), or its own. Its own apply to tests and attacks.
   */
  zeroRated: new SchemaField(
    {
      useWorldRules: new BooleanField({
        nullable: false,
        required: true,
        initial: true,
      }),
      /** can't be used at all, and hidden on the sheet in play mode */
      needsRating: new BooleanField({
        nullable: false,
        required: true,
        initial: false,
      }),
      /** added to the Difficulty, or to the target's Hit Threshold */
      difficultyModifier: new NumberField({
        nullable: false,
        required: true,
        integer: true,
        initial: 0,
      }),
      /** a roll of 1 is an automatic, damaging failure */
      oneIsDamagingFailure: new BooleanField({
        nullable: false,
        required: true,
        initial: false,
      }),
      /** added to an attack's damage */
      damageModifier: new NumberField({
        nullable: false,
        required: true,
        integer: true,
        initial: 0,
      }),
    },
    { nullable: false, required: true },
  ),
  /**
   * when the pool drops to 0 or below, the owner becomes Exhausted (with the
   * rule on: Trail of Cthulhu 2e, PG p. 101). ToC's Psi does this (PG p. 64).
   */
  exhaustsAtZero: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  /**
   * the name of the ability whose pool powers this one (Trail of Cthulhu 2e's
   * psychic abilities are powered by Psi, PG p. 64): its points can be spent
   * on tests of this one. Names, so pack items work when dropped on an actor.
   */
  poweredBy: new StringField({ nullable: false, required: true, initial: "" }),
  /**
   * points each test takes from the powering ability's pool, which don't add
   * to the roll
   */
  activationCost: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 0,
    initial: 0,
  }),
  /**
   * players never see the Difficulty of its tests, even when the world shows
   * them: they always ask the GM for it, and the card keeps it from them.
   * Trail of Cthulhu 2e's Sense Trouble (PG p. 66).
   */
  alwaysHideDifficulty: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  /**
   * what each point spent adds to a test or an attack: 2 for Fleeing, in Trail
   * of Cthulhu 2e (PG p. 61)
   */
  rollPerPoint: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 1,
    initial: 1,
  }),
  /**
   * the pool its points can restore, usually someone else's: First Aid and
   * Health, say (see `healing/rules.ts`)
   */
  healing: new SchemaField(
    {
      /** the ability's name, or "" for none */
      pool: new StringField({ nullable: false, required: true, initial: "" }),
      /** points restored for each one spent */
      perPoint: new NumberField({
        nullable: false,
        required: true,
        integer: true,
        min: 0,
        initial: 2,
      }),
      /** the same, on yourself: 0 if you can't */
      perPointSelf: new NumberField({
        nullable: false,
        required: true,
        integer: true,
        min: 0,
        initial: 1,
      }),
      /** points to stabilise someone, or restore lucidity: 0 if it can't */
      steadyCost: new NumberField({
        nullable: false,
        required: true,
        integer: true,
        min: 0,
        initial: 2,
      }),
    },
    { nullable: false, required: true },
  ),
};

export class GeneralAbilityModel extends AbilityModel<
  typeof generalAbilitySchema,
  Item.Stored<"generalAbility">
> {
  static defineSchema(): typeof generalAbilitySchema {
    return generalAbilitySchema;
  }

  static migrateData(source) {
    migrateHideIfZeroRated(source);
    return super.migrateData(source);
  }

  async push(): Promise<void> {
    await this.pushPool();
  }

  pushPool(from?: InvestigativeAbilityItem): Promise<void> {
    return this.holdingPools((system) => system.pushNow(from));
  }

  protected async pushNow(from?: InvestigativeAbilityItem): Promise<void> {
    if (!this.isPushPool) {
      throw new Error(`This ability ${this.parent.name} is not a push pool`);
    }
    if (this.parent?.actor === null) {
      return;
    }
    if (this.pool === 0) {
      return;
    }
    const roll = new Roll("1");
    await roll.evaluate();
    await roll.toMessage({
      speaker: ChatMessage.getSpeaker({
        actor: this.parent.actor as Actor.Stored,
      }),
      content: buildAbilityCardContent({
        [constants.htmlDataItemId]: from?.id ?? this.parent.id,
        [constants.htmlDataActorId]: this.parent.parent?.id,
        [constants.htmlDataMode]: constants.htmlDataModePush,
        [constants.htmlDataName]: from?.name ?? this.parent.name,
        [constants.htmlDataImageUrl]: this.parent.img,
        [constants.htmlDataTokenId]: this.parent.parent?.token?.id,
      }),
    });
    const pool = this.pool - 1;
    await this.parent.update({ system: { pool } });
  }

  setMwTrumps = (mwTrumps: string) => {
    return this.parent.update({ system: { mwTrumps } });
  };

  setMwTrumpedBy = (mwTrumpedBy: string) => {
    return this.parent.update({ system: { mwTrumpedBy } });
  };

  setMwRefreshGroup = async (mwRefreshGroup: MwRefreshGroup): Promise<void> => {
    await this.parent.update({ system: { mwRefreshGroup } });
  };

  setCombatBonus = async (combatBonus: number): Promise<void> => {
    await this.parent.update({ system: { combatBonus } });
  };

  setDamageBonus = async (damageBonus: number): Promise<void> => {
    await this.parent.update({ system: { damageBonus } });
  };

  setIsPushPool = async (isPushPool: boolean): Promise<void> => {
    await this.parent.update({ system: { isPushPool } });
  };

  setResourceId = async (resourceId: string | null): Promise<void> => {
    await this.parent.update({ system: { resourceId } });
  };

  setLinkToResource = async (linkToResource: boolean): Promise<void> => {
    await this.parent.update({ system: { linkToResource } });
  };

  setCanBeInvestigative = async (
    canBeInvestigative: boolean,
  ): Promise<void> => {
    await this.parent.update({ system: { canBeInvestigative } });
  };

  setGoesFirstInCombat = async (goesFirstInCombat: boolean): Promise<void> => {
    await this.parent.update({ system: { goesFirstInCombat } });
  };

  setPoweredBy = async (poweredBy: string): Promise<void> => {
    await this.parent.update({ system: { poweredBy } });
  };

  setActivationCost = async (activationCost: number): Promise<void> => {
    await this.parent.update({ system: { activationCost } });
  };

  setAlwaysHideDifficulty = async (
    alwaysHideDifficulty: boolean,
  ): Promise<void> => {
    await this.parent.update({ system: { alwaysHideDifficulty } });
  };

  setRollPerPoint = async (rollPerPoint: number): Promise<void> => {
    await this.parent.update({ system: { rollPerPoint } });
  };

  setExhaustsAtZero = async (exhaustsAtZero: boolean): Promise<void> => {
    await this.parent.update({ system: { exhaustsAtZero } });
  };

  /** Change some of what its points can restore */
  setHealing = async (healing: Partial<HealingConfig>): Promise<void> => {
    await this.parent.update({ system: { healing } });
  };

  /** Change some of what happens when it's used at a rating of 0 */
  setZeroRated = async (
    zeroRated: Partial<AbilityZeroRatedSetting>,
  ): Promise<void> => {
    await this.parent.update({ system: { zeroRated } });
  };
}

export type GeneralAbilityItem = InvestigatorItem<"generalAbility">;

export type GeneralAbilitySystemData = SourceData<typeof generalAbilitySchema>;

export function isGeneralAbilityItem(x: unknown): x is GeneralAbilityItem {
  return x instanceof InvestigatorItem && x.type === "generalAbility";
}

export function assertGeneralAbilityItem(
  x: unknown,
): asserts x is GeneralAbilityItem {
  if (!isGeneralAbilityItem(x)) {
    throw new Error("Not a general ability item");
  }
}
