import { describe, expect, it } from "vitest";

import { fullAutoLethality } from "./lethality";
import { getReplaceableRoll, replaceDamageDie } from "./stayDownRules";
import type { AttackTargetData } from "./types";

const roll = (die: number, rolledDie: number | null = null) => ({
  die,
  total: die + 2,
  rolledDie,
});

const hit = {
  isHit: true,
  requiredRollCount: 1,
  missingRollCount: 0,
};

const makeTarget = (
  ...damageRolls: AttackTargetData["damageRolls"]
): AttackTargetData => ({
  id: "t",
  tokenUuid: "Scene.s.Token.t",
  name: "Horror",
  img: "",
  cover: "partial",
  darkness: "none",
  litUp: false,
  surprised: false,
  armorOverride: null,
  shotDryBonus: false,
  walked: false,
  instances: 1,
  damageRolls,
  applied: null,
});

const attack = { attackSpend: 5, lethality: null };

describe("getReplaceableRoll", () => {
  it("offers a die the spend beats", () => {
    expect(getReplaceableRoll(attack, makeTarget(roll(1)), hit)).toEqual({
      rollIndex: 0,
      die: 1,
    });
  });
  it.each([5, 6])("leaves a %i alone, with 5 points spent", (die) => {
    expect(getReplaceableRoll(attack, makeTarget(roll(die)), hit)).toBeNull();
  });
  it("beats a 6, with more than 6 spent", () => {
    expect(
      getReplaceableRoll(
        { ...attack, attackSpend: 8 },
        makeTarget(roll(6)),
        hit,
      ),
    ).toEqual({ rollIndex: 0, die: 6 });
  });
  it("starts with the lowest that hasn't been replaced or gone unused", () => {
    expect(
      getReplaceableRoll(
        attack,
        makeTarget(roll(4), roll(5, 1), roll(3), roll(2)),
        { ...hit, requiredRollCount: 3 },
      ),
    ).toEqual({ rollIndex: 2, die: 3 });
  });
  it("isn't for misses, Lethality, or damage not rolled yet", () => {
    const target = makeTarget(roll(1));
    for (const change of [
      { isHit: false },
      { missingRollCount: 1, requiredRollCount: 2 },
    ]) {
      expect(
        getReplaceableRoll(attack, target, { ...hit, ...change }),
      ).toBeNull();
    }
    const lethality = fullAutoLethality;
    expect(
      getReplaceableRoll({ ...attack, lethality }, target, hit),
    ).toBeNull();
  });
  it("is too late once the damage has been applied", () => {
    const applied = { previousHealth: 10, newHealth: 7 };
    expect(
      getReplaceableRoll(attack, { ...makeTarget(roll(1)), applied }, hit),
    ).toBeNull();
  });
});

describe("replaceDamageDie", () => {
  it("keeps the rest of the damage, and what was rolled", () => {
    // the book's example: d+2, a 1, and 5 points spent
    const target = makeTarget(roll(4), roll(1));
    expect(replaceDamageDie(target, 1, 5).damageRolls).toEqual([
      roll(4),
      { die: 5, total: 7, rolledDie: 1 },
    ]);
  });
});
