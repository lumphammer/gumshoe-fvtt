import { describe, expect, it } from "vitest";

import type { Draw, DrawSource } from "./draws";
import {
  canActivate,
  findOverdrawn,
  getDrawable,
  getDrawsToRoll,
  getDrawTotals,
  getMaxPoweringSpend,
  getPointsAfterDraw,
  getPoweringDraws,
  summariseDraws,
} from "./draws";

const psi: DrawSource = { kind: "ability", id: "psi", name: "Psi", points: 3 };
const bond: DrawSource = { kind: "bond", id: "b1", name: "Ana", points: 4 };

describe("getDrawable", () => {
  it("is an ability's pool", () => {
    expect(getDrawable(psi)).toBe(3);
  });

  it("is nothing from an overspent pool", () => {
    expect(getDrawable({ ...psi, points: -2 })).toBe(0);
  });

  it("is what a Bond can spare", () => {
    expect(getDrawable(bond)).toBe(5);
  });
});

describe("getPointsAfterDraw", () => {
  it("takes from an ability's pool", () => {
    expect(getPointsAfterDraw(psi, 2)).toBe(1);
  });

  it("gives back to an ability's pool", () => {
    expect(getPointsAfterDraw(psi, -2)).toBe(5);
  });

  it("stops a Bond at broken", () => {
    expect(getPointsAfterDraw(bond, 10)).toBe(-1);
  });
});

describe("getPoweringDraws", () => {
  it("pays the activation cost, then the spend", () => {
    expect(getPoweringDraws({ id: "psi", name: "Psi" }, 2, 1)).toEqual([
      { kind: "ability", id: "psi", name: "Psi", spend: 2, addsToRoll: false },
      { kind: "ability", id: "psi", name: "Psi", spend: 1, addsToRoll: true },
    ]);
  });

  it("leaves out draws of nothing", () => {
    expect(getPoweringDraws({ id: "psi", name: "Psi" }, 0, 0)).toEqual([]);
  });
});

describe("activation", () => {
  it.each([
    [3, 2, true],
    [2, 2, true],
    [1, 2, false],
    [-1, 0, true],
  ])("pool %i, cost %i: can activate %s", (pool, cost, expected) => {
    expect(canActivate(pool, cost)).toBe(expected);
  });

  it.each([
    [3, 2, 1],
    [2, 2, 0],
    [1, 2, 0],
  ])("pool %i, cost %i: can spend %i", (pool, cost, expected) => {
    expect(getMaxPoweringSpend(pool, cost)).toBe(expected);
  });
});

describe("findOverdrawn", () => {
  const draws = getPoweringDraws({ id: "psi", name: "Psi" }, 2, 1);

  it("is undefined when the sources can give it all", () => {
    expect(findOverdrawn(draws, [psi])).toBeUndefined();
  });

  it("adds up a source's draws", () => {
    expect(findOverdrawn(draws, [{ ...psi, points: 2 }])?.name).toBe("Psi");
  });

  it("names a source that's gone", () => {
    expect(findOverdrawn(draws, [])?.name).toBe("Psi");
  });

  it("checks Bonds against what they can spare", () => {
    const bondDraw: Draw = { ...bond, spend: 6, addsToRoll: true };
    expect(findOverdrawn([bondDraw], [bond])).toBe(bondDraw);
  });
});

describe("totals", () => {
  const draws: Draw[] = [
    ...getPoweringDraws({ id: "psi", name: "Psi" }, 2, 1),
    { ...bond, spend: 3, addsToRoll: true },
    {
      kind: "dedicated",
      id: "d1",
      name: "New England",
      spend: 2,
      addsToRoll: true,
    },
  ];

  it("adds to the roll only what isn't a cost", () => {
    expect(getDrawsToRoll(draws)).toBe(6);
  });

  it("totals each source", () => {
    expect(getDrawTotals(draws)).toEqual(
      new Map([
        ["psi", 3],
        ["b1", 3],
        ["d1", 2],
      ]),
    );
  });

  it("summarises for a card", () => {
    expect(summariseDraws(draws)).toEqual({
      bonds: [{ name: "Ana", spend: 3 }],
      abilities: [{ name: "Psi", activation: 2, spend: 1 }],
      pools: [{ name: "New England", spend: 2 }],
    });
  });
});
