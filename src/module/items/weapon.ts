import { maybeNotesObjectToString } from "../../functions/maybeNotesObjectToString";
import { migrateValue } from "../../functions/migrateValue";
import type { SourceData } from "../../fvtt-exports";
import {
  BooleanField,
  NumberField,
  SchemaField,
  StringField,
  TypeDataModel,
} from "../../fvtt-exports";
import type { Lethality } from "../attacks/lethality";
import type { LoadState } from "../attacks/emptyGunRules";
import { loadStateValues } from "../attacks/emptyGunRules";
import { defaultFullAutoPool } from "../attacks/marginAutofire";
import type { WeaponFireModes } from "../attacks/rules";
import { weaponFireModesValues } from "../attacks/rules";
import { createLethalityFields } from "../schemaFields";
import { InvestigatorItem } from "./InvestigatorItem";

/** A burst is a whole number of bullets, and at least one */
function toBurstSize(ammoPerBurst: unknown) {
  return typeof ammoPerBurst === "number" && Number.isFinite(ammoPerBurst)
    ? Math.max(1, Math.round(ammoPerBurst))
    : ammoPerBurst;
}

export const weaponSchema = {
  ability: new StringField({
    nullable: false,
    required: true,
    initial: "Scuffling",
  }),
  ammo: new SchemaField(
    {
      min: new NumberField({ nullable: false, required: true, initial: 0 }),
      max: new NumberField({ nullable: false, required: true, initial: 10 }),
      value: new NumberField({ nullable: false, required: true, initial: 0 }),
    },
    {
      nullable: false,
      required: true,
    },
  ),
  /** instead of the count, for guns which run out on a 1 */
  loadState: new StringField({
    nullable: false,
    required: true,
    choices: loadStateValues,
    initial: "full",
  }),
  ammoPerShot: new NumberField({ nullable: false, required: true, initial: 1 }),
  /** also the burst's size: the bullets it can share out between targets */
  ammoPerBurst: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 1,
    initial: 3,
  }),
  ammoPerFullAuto: new NumberField({
    nullable: false,
    required: true,
    initial: 10,
  }),
  closeRangeDamage: new NumberField({
    nullable: false,
    required: true,
    initial: 0,
  }),
  /**
   * points which must be spent to shoot at a range at all; they don't add
   * to the roll (Extended Range, p. 098). With useExtendedRange off, a range
   * with a spend can't be fired at.
   */
  closeRangeSpend: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 0,
    initial: 0,
  }),
  cost: new NumberField({ nullable: false, required: true, initial: 0 }),
  damage: new NumberField({ nullable: false, required: true, initial: 0 }),
  isCloseRange: new BooleanField({ nullable: false, required: true }),
  /** only offered with the useExtendedRange setting on */
  isExtendedRange: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  extendedRangeDamage: new NumberField({
    nullable: false,
    required: true,
    initial: 0,
  }),
  extendedRangeSpend: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 0,
    initial: 0,
  }),
  isGunfire: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  /** can be fired along with another (see `twoPistols.ts`) */
  isPistol: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  /** single shots only, selective fire, or always full-auto */
  fireModes: new StringField({
    nullable: false,
    required: true,
    choices: weaponFireModesValues,
    initial: "single",
  }),
  /**
   * points it gives for firing full-auto, in Trail of Cthulhu: 2, or 3 with a
   * drum (PG p. 96)
   */
  fullAutoPool: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 0,
    initial: defaultFullAutoPool,
  }),
  /** how many of them have been used, and in which fight */
  fullAutoPoolUsed: new SchemaField(
    {
      /** null outside combat */
      combatId: new StringField({
        nullable: true,
        required: true,
        initial: null,
      }),
      points: new NumberField({
        nullable: false,
        required: true,
        integer: true,
        min: 0,
        initial: 0,
      }),
    },
    { nullable: true, required: true, initial: null },
  ),
  /** null for an ordinary weapon */
  lethality: new SchemaField(createLethalityFields(), {
    nullable: true,
    required: true,
    initial: null,
  }),
  /** jammed by 1s on full-auto (see `getJamUpdate`) */
  jammed: new BooleanField({ nullable: false, required: true, initial: false }),
  /** set when the last full-auto roll was a 1, so another one jams it */
  pendingJam: new SchemaField(
    {
      /** the fight it happened in, or null outside combat */
      combatId: new StringField({
        nullable: true,
        required: true,
        initial: null,
      }),
    },
    { nullable: true, required: true, initial: null },
  ),
  isLongRange: new BooleanField({ nullable: false, required: false }),
  isNearRange: new BooleanField({ nullable: false, required: true }),
  isPointBlank: new BooleanField({
    nullable: false,
    required: true,
    initial: true,
  }),
  longRangeDamage: new NumberField({
    nullable: false,
    required: true,
    initial: 0,
  }),
  longRangeSpend: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 0,
    initial: 0,
  }),
  nearRangeDamage: new NumberField({
    nullable: false,
    required: true,
    initial: 0,
  }),
  nearRangeSpend: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 0,
    initial: 0,
  }),
  notes: new StringField({ nullable: false, required: true }),
  pointBlankDamage: new NumberField({
    nullable: false,
    required: true,
    initial: 0,
  }),
  pointBlankSpend: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 0,
    initial: 0,
  }),
  usesAmmo: new BooleanField({
    nullable: false,
    required: true,
    initial: true,
  }),
};

export type WeaponSystemData = SourceData<typeof weaponSchema>;

export class WeaponModel extends TypeDataModel<
  typeof weaponSchema,
  WeaponItem
> {
  static defineSchema(): typeof weaponSchema {
    return weaponSchema;
  }

  static migrateData(source) {
    migrateValue(source, "notes", maybeNotesObjectToString);
    // bursts used to allow fractions and zero
    migrateValue(source, "ammoPerBurst", toBurstSize);
    return super.migrateData(source);
  }

  setCost = (cost: number) => {
    return this.parent.update({
      system: {
        cost,
      },
    });
  };

  setAmmoMax = (max: number) => {
    return this.parent.update({
      system: {
        ammo: {
          max,
        },
      },
    });
  };

  setAmmo = (value: number) => {
    return this.parent.update({
      system: {
        ammo: {
          value,
        },
      },
    });
  };

  reload = async (): Promise<void> => {
    await this.parent.update({
      system: {
        ammo: {
          value: this.ammo.max,
        },
        loadState: "full",
      },
    });
  };

  setLoadState = async (loadState: LoadState): Promise<void> => {
    await this.parent.update({ system: { loadState } });
  };

  setAmmoPerShot = async (ammoPerShot: number): Promise<void> => {
    await this.parent.update({
      system: { ammoPerShot },
    });
  };

  setUsesAmmo = async (usesAmmo: boolean): Promise<void> => {
    await this.parent.update({
      system: { usesAmmo },
    });
  };

  setNotes = async (newNotes: string): Promise<void> => {
    await this.parent.update({ system: { notes: newNotes } });
  };

  setAbility = async (ability: string): Promise<void> => {
    await this.parent.update({ system: { ability } });
  };

  setDamage = async (damage: number): Promise<void> => {
    await this.parent.update({ system: { damage } });
  };

  setPointBlankDamage = async (pointBlankDamage: number): Promise<void> => {
    await this.parent.update({ system: { pointBlankDamage } });
  };

  setCloseRangeDamage = async (closeRangeDamage: number): Promise<void> => {
    await this.parent.update({ system: { closeRangeDamage } });
  };

  setNearRangeDamage = async (nearRangeDamage: number): Promise<void> => {
    await this.parent.update({ system: { nearRangeDamage } });
  };

  setLongRangeDamage = async (longRangeDamage: number): Promise<void> => {
    await this.parent.update({ system: { longRangeDamage } });
  };

  setIsPointBlank = async (isPointBlank: boolean): Promise<void> => {
    await this.parent.update({ system: { isPointBlank } });
  };

  setIsCloseRange = async (isCloseRange: boolean): Promise<void> => {
    await this.parent.update({ system: { isCloseRange } });
  };

  setIsNearRange = async (isNearRange: boolean): Promise<void> => {
    await this.parent.update({ system: { isNearRange } });
  };

  setIsLongRange = async (isLongRange: boolean): Promise<void> => {
    await this.parent.update({ system: { isLongRange } });
  };

  setPointBlankSpend = async (pointBlankSpend: number): Promise<void> => {
    await this.parent.update({ system: { pointBlankSpend } });
  };

  setCloseRangeSpend = async (closeRangeSpend: number): Promise<void> => {
    await this.parent.update({ system: { closeRangeSpend } });
  };

  setNearRangeSpend = async (nearRangeSpend: number): Promise<void> => {
    await this.parent.update({ system: { nearRangeSpend } });
  };

  setLongRangeSpend = async (longRangeSpend: number): Promise<void> => {
    await this.parent.update({ system: { longRangeSpend } });
  };

  setExtendedRangeDamage = async (
    extendedRangeDamage: number,
  ): Promise<void> => {
    await this.parent.update({ system: { extendedRangeDamage } });
  };

  setExtendedRangeSpend = async (extendedRangeSpend: number): Promise<void> => {
    await this.parent.update({ system: { extendedRangeSpend } });
  };

  setIsExtendedRange = async (isExtendedRange: boolean): Promise<void> => {
    await this.parent.update({ system: { isExtendedRange } });
  };

  setIsGunfire = async (isGunfire: boolean): Promise<void> => {
    await this.parent.update({ system: { isGunfire } });
  };

  setIsPistol = async (isPistol: boolean): Promise<void> => {
    await this.parent.update({ system: { isPistol } });
  };

  setFireModes = async (fireModes: WeaponFireModes): Promise<void> => {
    await this.parent.update({ system: { fireModes } });
  };

  setFullAutoPool = async (fullAutoPool: number): Promise<void> => {
    await this.parent.update({ system: { fullAutoPool } });
  };

  refreshFullAutoPool = async (): Promise<void> => {
    await this.parent.update({ system: { fullAutoPoolUsed: null } });
  };

  setAmmoPerBurst = async (ammoPerBurst: number): Promise<void> => {
    await this.parent.update({ system: { ammoPerBurst } });
  };

  setAmmoPerFullAuto = async (ammoPerFullAuto: number): Promise<void> => {
    await this.parent.update({ system: { ammoPerFullAuto } });
  };

  setLethality = async (lethality: Lethality | null): Promise<void> => {
    await this.parent.update({ system: { lethality } });
  };

  clearJam = async (): Promise<void> => {
    await this.parent.update({ system: { jammed: false, pendingJam: null } });
  };
}

export type WeaponItem = InvestigatorItem<"weapon">;

export function isWeaponItem(x: unknown): x is WeaponItem {
  return x instanceof InvestigatorItem && x.type === "weapon";
}

export function assertWeaponItem(x: unknown): asserts x is WeaponItem {
  if (!isWeaponItem(x)) {
    throw new Error("Item is not a weapon");
  }
}
