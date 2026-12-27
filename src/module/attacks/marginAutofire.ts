/**
 * Automatic fire the way Trail of Cthulhu 2e does it (PG p. 96), where a good
 * roll does more instances of damage. Pure rules, with no Foundry. (Fall of
 * DELTA GREEN's, with Lethality, is in `rules.ts` and `lethality.ts`.)
 */

import type { FireMode, WalkingFirePayment } from "./rules";

/**
 * Which rules automatic weapons follow: none (single shots only), Fall of
 * DELTA GREEN's Lethality, or Trail of Cthulhu's extra damage by margin
 */
export type AutofireRules = "none" | "lethality" | "margin";

/** They're switches of their own; if both are on, Lethality wins */
export function getAutofireRules(settings: {
  useDamageApplication: boolean;
  useLethalityAndAutofire: boolean;
  useMarginAutofire: boolean;
}): AutofireRules {
  if (!settings.useDamageApplication) return "none";
  if (settings.useLethalityAndAutofire) return "lethality";
  return settings.useMarginAutofire ? "margin" : "none";
}

/** Whether an attack is full-auto by these rules */
export function isMarginAutofire(
  fireMode: FireMode,
  rules: AutofireRules,
): boolean {
  return rules === "margin" && fireMode === "fullAuto";
}

/** A hit does an extra instance of damage for every 3 points of margin */
export function getMarginInstances(margin: number): number {
  return 1 + Math.floor(Math.max(0, margin) / 3);
}

/**
 * Share a hit's instances of damage out: the first target always takes one,
 * and the others take theirs from the rest, in order. Returns how many each
 * one gets, the first target's first.
 */
export function shareInstances(
  total: number,
  wanted: readonly number[],
): number[] {
  if (total <= 0) return [0, ...wanted.map(() => 0)];
  let extra = total - 1;
  const others = wanted.map((want) => {
    const got = Math.min(Math.max(0, want), extra);
    extra -= got;
    return got;
  });
  return [1 + extra, ...others];
}

/** A Mechanics test at this Difficulty clears a jam */
export const clearJamDifficulty = 4;

/** Points for firing full-auto, unless the weapon has a drum (3) */
export const defaultFullAutoPool = 2;

/**
 * The points a weapon's full-auto fire has used, and in which fight (null
 * outside combat): they come back with the next fight, or a refresh that means
 * this one's over (see `fullAutoPools.ts`), not with reloading.
 */
export type FullAutoPoolUsed = { combatId: string | null; points: number };

/**
 * What a weapon has left of the points it gives for firing full-auto. They're
 * only for someone with a rating in its ability.
 */
export function getFullAutoPoolLeft({
  size,
  used,
  combatId,
  rating,
}: {
  size: number;
  used: FullAutoPoolUsed | null;
  combatId: string | null;
  rating: number;
}): number {
  if (rating <= 0) return 0;
  const points = used !== null && used.combatId === combatId ? used.points : 0;
  return Math.max(0, size - points);
}

/** Another target costs 1 point of the weapon's ability... */
export const extraTargetCost = 1;
/** ...or, in a killing fever, 2 Stability (PG p. 94) */
export const killingFeverCost = 2;

/** The ways to pay for another target */
export function getExtraTargetPayments({
  weaponPool,
  stabilityName,
}: {
  weaponPool: number;
  /** null without A Killing Fever */
  stabilityName: string | null;
}): WalkingFirePayment[] {
  return [
    {
      weaponSpend: extraTargetCost,
      other: null,
      affordable: weaponPool >= extraTargetCost,
    },
    ...(stabilityName === null
      ? []
      : [
          {
            weaponSpend: 0,
            other: { name: stabilityName, spend: killingFeverCost },
            // it can take you below 0
            affordable: true,
          },
        ]),
  ];
}
