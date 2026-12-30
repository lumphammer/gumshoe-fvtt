import { describe, expect, it } from "vitest";

import {
  addTarget,
  keepLoneShotDryTarget,
  moveDamageRolls,
  removeTarget,
  setSingleTarget,
  takeUnusedDamageRolls,
  updateTargetInstances,
} from "./attackData";
import type { AttackData, AttackTargetData } from "./types";

const attack: AttackData = {
  fireMode: "single",
  rangeName: "point blank",
  hitTotal: 6,
  hitDie: 6,
  attackSpend: 0,
  attackerIsHurt: false,
  attackerIsExhausted: false,
  attackerIsSurprised: false,
  zeroRatedHitThresholdModifier: 0,
  calledShot: null,
  oneIsDamagingFailure: false,
  gunFoundEmpty: false,
  secondTargetHitThresholdModifier: 0,
  isGunfire: true,
  burstSize: 3,
  marginAutofire: false,
  isShotDry: false,
  lethality: null,
  damageFormula: "1d6 + @damage",
  damageParams: { damage: 2 },
  unusedDamageRolls: [{ die: 6, total: 8, rolledDie: null }],
  targets: [],
};

const target: AttackTargetData = {
  id: "t1",
  tokenUuid: "Scene.x.Token.y",
  name: "Brave Thuggo",
  img: "",
  cover: "partial",
  darkness: "none",
  litUp: false,
  surprised: false,
  armorOverride: null,
  shotDryBonus: false,
  walked: false,
  instances: 1,
  damageRolls: [],
  applied: null,
};

describe("takeUnusedDamageRolls", () => {
  it("gives the attack's damage roll to a target which needs one", () => {
    const result = takeUnusedDamageRolls(attack, target, 1);
    expect(result.target.damageRolls).toEqual([
      { die: 6, total: 8, rolledDie: null },
    ]);
    expect(result.attack.unusedDamageRolls).toEqual([]);
  });

  it("leaves it alone for a target which doesn't need damage", () => {
    const result = takeUnusedDamageRolls(attack, target, 0);
    expect(result.target.damageRolls).toEqual([]);
    expect(result.attack.unusedDamageRolls).toEqual([
      { die: 6, total: 8, rolledDie: null },
    ]);
  });

  it("only gives it out once", () => {
    const first = takeUnusedDamageRolls(attack, target, 1);
    const second = takeUnusedDamageRolls(
      first.attack,
      { ...target, id: "t2" },
      1,
    );
    expect(second.target.damageRolls).toEqual([]);
  });

  it("only gives out as many as are needed", () => {
    const result = takeUnusedDamageRolls(
      {
        ...attack,
        unusedDamageRolls: [
          { die: 6, total: 8, rolledDie: null },
          { die: 2, total: 4, rolledDie: null },
        ],
      },
      target,
      1,
    );
    expect(result.target.damageRolls).toEqual([
      { die: 6, total: 8, rolledDie: null },
    ]);
    expect(result.attack.unusedDamageRolls).toEqual([
      { die: 2, total: 4, rolledDie: null },
    ]);
  });
});

describe("removeTarget", () => {
  it("returns the target's damage rolls to the attack", () => {
    const withTarget = {
      ...attack,
      unusedDamageRolls: [],
      targets: [
        {
          ...target,
          damageRolls: [
            { die: 6, total: 8, rolledDie: null },
            { die: 2, total: 4, rolledDie: null },
          ],
        },
      ],
    };
    const result = removeTarget(withTarget, "t1");
    expect(result.targets).toEqual([]);
    expect(result.unusedDamageRolls).toEqual([
      { die: 6, total: 8, rolledDie: null },
      { die: 2, total: 4, rolledDie: null },
    ]);
  });

  it("gives the same damage back when the target is re-added", () => {
    const added = takeUnusedDamageRolls(attack, target, 1);
    const removed = removeTarget(
      { ...added.attack, targets: [added.target] },
      "t1",
    );
    const readded = takeUnusedDamageRolls(removed, { ...target, id: "t2" }, 1);
    expect(readded.target.damageRolls).toEqual([
      { die: 6, total: 8, rolledDie: null },
    ]);
  });

  it("does nothing for an unknown target", () => {
    expect(removeTarget(attack, "nope")).toBe(attack);
  });
});

describe("setSingleTarget", () => {
  it("adds a target when there are none", () => {
    const result = setSingleTarget(attack, target);
    expect(result.targets).toEqual([target]);
  });

  it("replaces the existing target, keeping its damage rolls", () => {
    const existing = {
      ...target,
      damageRolls: [{ die: 6, total: 8, rolledDie: null }],
    };
    const replacement = { ...target, id: "t2", name: "Distracted Thuggo" };
    const result = setSingleTarget(
      { ...attack, unusedDamageRolls: [], targets: [existing] },
      replacement,
    );
    expect(result.targets).toHaveLength(1);
    expect(result.targets[0].id).toBe("t2");
    expect(result.targets[0].damageRolls).toEqual([
      { die: 6, total: 8, rolledDie: null },
    ]);
  });
});

describe("addTarget", () => {
  it("adds a target alongside the existing ones", () => {
    const first = {
      ...target,
      damageRolls: [{ die: 6, total: 8, rolledDie: null }],
    };
    const second = { ...target, id: "t2", tokenUuid: "Scene.x.Token.z" };
    const result = addTarget({ ...attack, targets: [first] }, second);
    expect(result.targets).toEqual([first, second]);
  });

  it("doesn't add the same token twice", () => {
    const withTarget = { ...attack, targets: [target] };
    expect(addTarget(withTarget, { ...target, id: "t2" })).toBe(withTarget);
  });
});

describe("keepLoneShotDryTarget", () => {
  it("chooses a Shot Dry attack's lone target", () => {
    const result = keepLoneShotDryTarget({
      ...attack,
      isShotDry: true,
      targets: [target],
    });
    expect(result.targets[0].shotDryBonus).toBe(true);
  });

  it("leaves anything else alone", () => {
    const notShotDry = { ...attack, targets: [target] };
    expect(keepLoneShotDryTarget(notShotDry)).toBe(notShotDry);
    const twoTargets = {
      ...attack,
      isShotDry: true,
      targets: [target, { ...target, id: "t2" }],
    };
    expect(keepLoneShotDryTarget(twoTargets)).toBe(twoTargets);
    const none = { ...attack, isShotDry: true };
    expect(keepLoneShotDryTarget(none)).toBe(none);
  });
});

describe("sharing damage out", () => {
  const roll = (n: number) => ({ die: n, total: n, rolledDie: null });
  const first = {
    ...target,
    id: "a",
    damageRolls: [roll(1), roll(2), roll(3)],
  };
  const second = { ...target, id: "b", tokenUuid: "b", damageRolls: [] };
  const shared = {
    ...attack,
    marginAutofire: true,
    unusedDamageRolls: [],
    targets: [first, second],
  };

  const applied = { previousHealth: 6, newHealth: 0 };

  it("moves rolls to whoever needs them, and keeps the rest", () => {
    const moved = moveDamageRolls(shared, () => 1);
    expect(moved.targets.map((t) => t.damageRolls)).toEqual([
      [roll(1)],
      [roll(2)],
    ]);
    expect(moved.unusedDamageRolls).toEqual([roll(3)]);
  });

  it("gives a target's rolls to the others if they're missed", () => {
    // 2 for the first and 5 for the second, which is then missed
    const attack = {
      ...shared,
      targets: [
        { ...first, damageRolls: [roll(2)] },
        { ...second, damageRolls: [roll(5)] },
      ],
    };
    const moved = moveDamageRolls(attack, ({ id }) => (id === "a" ? 2 : 0));
    expect(moved.targets.map((t) => t.damageRolls)).toEqual([
      [roll(2), roll(5)],
      [],
    ]);
  });

  it("leaves targets alone once their damage is applied", () => {
    const settled = { ...shared, targets: [{ ...first, applied }, second] };
    expect(moveDamageRolls(settled, () => 1)).toEqual(settled);
    expect(updateTargetInstances(settled, "b", 2, 3)).toBeNull();
  });

  it("only gives an extra target what the first can spare", () => {
    expect(updateTargetInstances(shared, "b", 2, 2)?.targets[1].instances).toBe(
      2,
    );
    expect(updateTargetInstances(shared, "b", 3, 2)).toBeNull();
    expect(updateTargetInstances(shared, "a", 1, 2)).toBeNull();
  });
});
