/**
 * Called shots: aiming for a particular spot, which is harder to hit but can do
 * more damage (Night's Black Agents, p. 72; The Fall of DELTA GREEN, p. 102).
 * Pure rules, with no Foundry.
 */

import type { CalledShotLocation } from "@lumphammer/investigator-fvtt-types";

import type { FireMode } from "../attacks/rules";

/** What an attack was aimed at, and what that does to it */
export type CalledShot = {
  name: string;
  hitThresholdModifier: number;
  damageModifier: number;
};

/** Only single shots can be aimed: a burst or full-auto sprays */
export function canCallShot(fireMode: FireMode): boolean {
  return fireMode === "single";
}

/**
 * What aiming somewhere does. An unarmed blow does its extra damage in
 * different places from a weapon. A gunshot at point blank is already assumed
 * to hit something vital, so it gets none, and Lethality doesn't add damage up
 * at all: it only looks at the die.
 */
export function getCalledShot(
  location: CalledShotLocation,
  {
    isUnarmed,
    isGunfire,
    usesLethality,
    rangeName,
  }: {
    isUnarmed: boolean;
    isGunfire: boolean;
    usesLethality: boolean;
    /** e.g. "point blank" (see `WeaponAttackPanel`) */
    rangeName: string;
  },
): CalledShot {
  return {
    name: location.name,
    hitThresholdModifier: location.hitThreshold,
    damageModifier:
      usesLethality || (!isUnarmed && isGunfire && rangeName === "point blank")
        ? 0
        : isUnarmed
          ? location.unarmedDamage
          : location.weaponDamage,
  };
}

/** Whether an attack with this ability is unarmed: "" for none of them */
export function isUnarmedAbility(
  abilityName: string,
  unarmedAbility: string,
): boolean {
  return (
    unarmedAbility.trim() !== "" &&
    abilityName.trim().toLowerCase() === unarmedAbility.trim().toLowerCase()
  );
}
