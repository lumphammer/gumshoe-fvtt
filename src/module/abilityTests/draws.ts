// Points a test draws from other pools on the tester's actor: Bonds (Fall of
// DELTA GREEN, p. 120), and the ability powering the one tested (e.g. Trail
// of Cthulhu 2e's Psi, PG p. 64), and dedicated pools (PG p. 81). Pure
// functions: keep Foundry out of this file.

import { clampBondPoints, getMaxBondSpend } from "../bonds/rules";

export const drawKinds = ["bond", "ability", "dedicated"] as const;

export type DrawKind = (typeof drawKinds)[number];

/** Points taken from another item on the tester's actor */
export type Draw = {
  kind: DrawKind;
  /** the item, on the same actor as the ability tested */
  id: string;
  /** snapshot, in case the item goes away */
  name: string;
  spend: number;
  /** false for a cost, like activating a powered ability */
  addsToRoll: boolean;
};

/** An item a test can draw from, as it is now */
export type DrawSource = {
  kind: DrawKind;
  id: string;
  name: string;
  /** a Bond's points, or an ability's or a dedicated pool */
  points: number;
};

/** How many points a source can give */
export function getDrawable({ kind, points }: DrawSource): number {
  return kind === "bond" ? getMaxBondSpend(points) : Math.max(0, points);
}

/** A source's points after giving (or, negative, getting back) some */
export function getPointsAfterDraw(
  { kind, points }: DrawSource,
  spend: number,
): number {
  return kind === "bond" ? clampBondPoints(points - spend) : points - spend;
}

/** Each source's total, by id, leaving out draws of nothing */
export function getDrawTotals(draws: readonly Draw[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const { id, spend } of draws) {
    if (spend > 0) totals.set(id, (totals.get(id) ?? 0) + spend);
  }
  return totals;
}

/**
 * A draw on the first source asked for more than it can give (all of a
 * source's draws together), or one that isn't there; undefined if they can
 * all be made
 */
export function findOverdrawn(
  draws: readonly Draw[],
  sources: readonly DrawSource[],
): Draw | undefined {
  for (const [id, total] of getDrawTotals(draws)) {
    const source = sources.find((source) => source.id === id);
    if (source === undefined || total > getDrawable(source)) {
      return draws.find((draw) => draw.id === id);
    }
  }
  return undefined;
}

/** The points the draws add to the roll */
export function getDrawsToRoll(draws: readonly Draw[]): number {
  return draws.reduce(
    (total, { spend, addsToRoll }) => total + (addsToRoll ? spend : 0),
    0,
  );
}

/**
 * A powered ability's draws on its powering ability: the cost of activating
 * it, which doesn't add to the roll, then any points spent on the roll
 */
export function getPoweringDraws(
  powering: { id: string; name: string },
  activationCost: number,
  spend: number,
): Draw[] {
  const draws: Draw[] = [
    { ...powering, kind: "ability", spend: activationCost, addsToRoll: false },
    { ...powering, kind: "ability", spend, addsToRoll: true },
  ];
  return draws.filter((draw) => draw.spend > 0);
}

/** Whether the powering pool can pay a powered ability's activation cost */
export function canActivate(
  poweringPool: number,
  activationCost: number,
): boolean {
  return Math.max(0, poweringPool) >= activationCost;
}

/**
 * The most a test of a powered ability can spend on the roll from its
 * powering pool, after paying the activation cost
 */
export function getMaxPoweringSpend(
  poweringPool: number,
  activationCost: number,
): number {
  return Math.max(0, poweringPool - activationCost);
}

/** What a card shows of a powered ability's draws */
export type AbilityDrawSummary = {
  name: string;
  activation: number;
  spend: number;
};

/**
 * Draws as a card shows them: Bonds, each ability's cost and spend, and
 * dedicated pools
 */
export function summariseDraws(draws: readonly Draw[]): {
  bonds: { name: string; spend: number }[];
  abilities: AbilityDrawSummary[];
  pools: { name: string; spend: number }[];
} {
  const bonds: { name: string; spend: number }[] = [];
  const pools: { name: string; spend: number }[] = [];
  const abilities = new Map<string, AbilityDrawSummary>();
  for (const { kind, id, name, spend, addsToRoll } of draws) {
    if (spend <= 0) continue;
    if (kind === "bond") {
      bonds.push({ name, spend });
      continue;
    }
    if (kind === "dedicated") {
      pools.push({ name, spend });
      continue;
    }
    const summary = abilities.get(id) ?? { name, activation: 0, spend: 0 };
    if (addsToRoll) summary.spend += spend;
    else summary.activation += spend;
    abilities.set(id, summary);
  }
  return { bonds, abilities: [...abilities.values()], pools };
}
