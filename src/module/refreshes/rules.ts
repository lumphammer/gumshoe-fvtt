// Getting points back a few at a time, or a few abilities at a time in a safe
// haven (Trail of Cthulhu 2e, PG p. 115; Night's Black Agents, p. 92; Fall of
// DELTA GREEN, p. 126; Ashen Stars calls it a time-out). Pure functions: keep
// Foundry out of this file.

import * as c from "../../constants";
import type { SettingsView } from "../../settings/settingsView";
import type { CharacterView, PCView } from "../actors/pcDerived";
import {
  getRefreshPenaltyIn,
  getRefreshTargetIn,
  isExhaustedIn,
} from "../actors/pcDerived";
import { getRefreshedPool } from "../bonds/adaptation";

/**
 * - haven: a few abilities, in a safe haven
 * - full: all of one ability
 * - points: a few points of one ability
 * - drive: Stability, lost or gained for resisting or obeying a Drive (see
 *   `drives/rules.ts`)
 */
export const refreshKinds = ["haven", "full", "points", "drive"] as const;

export type RefreshKind = (typeof refreshKinds)[number];

/** An ability, as a snapshot or a live item */
type AbilityView = {
  readonly _id: string | null;
  readonly type: string;
  readonly system: { readonly pool?: number; readonly rating?: number };
};

/** An ability's pool, and what it goes up to */
export type RefreshOption = {
  id: string;
  name: string;
  before: number;
  after: number;
};

/**
 * What an ability's pool goes to when it's refreshed on its own (see
 * `AbilityModel.refreshPool`). Being Exhausted, adaptations, and points which
 * Network contacts hold all make a difference.
 */
export function getPoolAfterRefreshIn(
  actor: PCView | CharacterView,
  ability: AbilityView,
  s: SettingsView,
): number {
  // an NPC has no adaptations or contacts
  const pc = "adaptations" in actor.system ? (actor as PCView) : null;
  return getRefreshedPool({
    pool: ability.system.pool ?? 0,
    rating:
      pc === null
        ? (ability.system.rating ?? 0)
        : getRefreshTargetIn(pc, ability, s),
    refreshPenalty: pc === null ? 0 : getRefreshPenaltyIn(pc, s),
    halved: ability.type === c.generalAbility && isExhaustedIn(actor, s),
  });
}

/**
 * What each of a PC's General abilities would go up to in a safe haven: only
 * those which would gain something, by name. Being Exhausted, and adaptations,
 * make a difference as they do to other refreshes. An ability which even a
 * full refresh leaves alone is left out, as well as those the settings say.
 */
export function getHavenOptionsIn(
  pc: PCView,
  s: SettingsView,
): RefreshOption[] {
  if (s.havenRefreshCount <= 0) return [];
  return pc.items
    .flatMap((item) => {
      if (
        item.type !== c.generalAbility ||
        s.havenExcludedAbilities.includes(item.name)
      ) {
        return [];
      }
      const { pool = 0, isPushPool, excludeFromGeneralRefresh } = item.system;
      if (isPushPool || excludeFromGeneralRefresh) return [];
      const after = getPoolAfterRefreshIn(pc, item, s);
      return after > pool
        ? [{ id: item._id ?? "", name: item.name, before: pool, after }]
        : [];
    })
    .toSorted((a, b) => a.name.localeCompare(b.name));
}

/** A pool with some points back: never past what it refreshes to */
export function getPoolWithPoints(
  pool: number,
  points: number,
  target: number,
): number {
  return Math.max(pool, Math.min(target, pool + Math.max(0, points)));
}

/**
 * A pool once a refresh is taken back. Some of the points may have been spent
 * since: it doesn't go below the ability's minimum for that, or go up. A loss
 * (from resisting a Drive) is given back, but some points may have come back
 * since: it doesn't go past what it refreshes to for that (or what it was), or
 * down.
 */
export function getPoolWithoutRefresh(
  pool: number,
  { before, after }: Pick<RefreshOption, "before" | "after">,
  min: number,
  target = Infinity,
): number {
  if (after < before) {
    return Math.max(
      pool,
      Math.min(Math.max(target, before), pool + (before - after)),
    );
  }
  return Math.min(pool, Math.max(min, pool - (after - before)));
}
