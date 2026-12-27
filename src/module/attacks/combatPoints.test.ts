import { describe, expect, it } from "vitest";

import { getCombatPointPayments } from "./combatPoints";

describe("getCombatPointPayments", () => {
  it("costs a point of the weapon's ability", () => {
    expect(
      getCombatPointPayments({ weaponPool: 0, stabilityName: null }),
    ).toEqual([{ weaponSpend: 1, other: null, affordable: false }]);
  });
  it("can always be paid for in a killing fever", () => {
    expect(
      getCombatPointPayments({ weaponPool: 1, stabilityName: "Stability" }),
    ).toEqual([
      { weaponSpend: 1, other: null, affordable: true },
      {
        weaponSpend: 0,
        other: { name: "Stability", spend: 2 },
        affordable: true,
      },
    ]);
  });
});
