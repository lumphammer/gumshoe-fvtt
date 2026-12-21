import { describe, expect, it } from "vitest";

import type { HealingConfig, Patient } from "./rules";
import {
  canHeal,
  getPatientOptions,
  isHealingRequest,
  resolveHealing,
} from "./rules";

const firstAid: HealingConfig = {
  pool: "Health",
  perPoint: 2,
  perPointSelf: 1,
  steadyCost: 2,
};
const triage: HealingConfig = {
  pool: "Stability",
  perPoint: 2,
  perPointSelf: 0,
  steadyCost: 2,
};
const hurt: Patient = { pool: -3, rating: 8, woundState: "hurt" };
const wounded: Patient = {
  pool: -8,
  rating: 8,
  woundState: "seriouslyWounded",
};
const shaken: Patient = { pool: -2, rating: 7, woundState: null };

const heal = (options: Partial<Parameters<typeof resolveHealing>[0]>) =>
  resolveHealing({
    config: firstAid,
    kind: "heal",
    spend: 2,
    healerPool: 6,
    isSelf: false,
    patient: hurt,
    ...options,
  });

describe("canHeal", () => {
  it("needs another ability to restore", () => {
    expect(canHeal("First Aid", { pool: "Health" })).toBe(true);
    expect(canHeal("First Aid", { pool: "" })).toBe(false);
    expect(canHeal("Health", { pool: "Health" })).toBe(false);
  });
});

describe("resolveHealing", () => {
  it("restores more to others than to yourself", () => {
    expect(heal({})).toEqual({ problem: null, spend: 2, restored: 4 });
    expect(heal({ isSelf: true })).toEqual({
      problem: null,
      spend: 2,
      restored: 2,
    });
  });

  it("goes by the ability's own rates (a Nurse's, say)", () => {
    expect(heal({ config: { ...firstAid, perPoint: 3 } })).toEqual({
      problem: null,
      spend: 2,
      restored: 6,
    });
  });

  it("stops at the rating, and only takes the points it needs", () => {
    expect(heal({ spend: 4, patient: { ...hurt, pool: 5 } })).toEqual({
      problem: null,
      spend: 2,
      restored: 3,
    });
  });

  it.each([
    ["full", { patient: { ...hurt, pool: 8 } }],
    ["full", { patient: { ...hurt, pool: 10 } }],
    ["noPool", { patient: null }],
    ["dead", { patient: { ...hurt, woundState: "dead" as const } }],
    ["cantSpend", { spend: 7 }],
    ["cantSpend", { spend: 0 }],
    ["cantSpend", { spend: -2 }],
    ["cantSpend", { spend: 1.5 }],
    ["seriouslyWounded", { patient: wounded }],
    ["cantHealSelf", { config: triage, isSelf: true, patient: shaken }],
    ["notSeriouslyWounded", { kind: "steady" as const }],
    ["cantSpend", { kind: "steady" as const, patient: wounded, healerPool: 1 }],
    [
      "cantSpend",
      {
        kind: "steady" as const,
        patient: wounded,
        config: { ...firstAid, steadyCost: 0 },
      },
    ],
  ])("can't: %s", (problem, options) => {
    expect(heal(options)).toEqual({ problem });
  });

  it("stabilises someone Seriously Wounded, without healing them", () => {
    expect(heal({ kind: "steady", spend: 0, patient: wounded })).toEqual({
      problem: null,
      spend: 2,
      restored: 0,
    });
  });

  it("snaps someone back to lucidity, whatever their Stability", () => {
    expect(heal({ config: triage, kind: "steady", patient: shaken })).toEqual({
      problem: null,
      spend: 2,
      restored: 0,
    });
  });
});

describe("isHealingRequest", () => {
  const request = {
    kind: "heal",
    abilityUuid: "Actor.a.Item.i",
    patientUuid: "Actor.b",
    spend: 2,
    isPrivate: false,
  };

  it.each([request, { ...request, kind: "steady" }])("accepts %j", (x) => {
    expect(isHealingRequest(x)).toBe(true);
  });

  it("accepts an undo", () => {
    expect(isHealingRequest({ kind: "undo", messageId: "m" })).toBe(true);
  });

  it.each([
    null,
    [],
    { kind: "undo" },
    { kind: "undo", messageId: "" },
    { kind: "undo", messageId: "m", spend: 99 },
    { ...request, kind: "kill" },
    { ...request, spend: "2" },
    { ...request, patientUuid: "" },
    { ...request, restored: 99 },
  ])("rejects %j", (x) => {
    expect(isHealingRequest(x)).toBe(false);
  });
});

describe("getPatientOptions", () => {
  const healer = { uuid: "Actor.nurse", name: "Nurse" };
  const micah = { uuid: "Actor.micah", name: "Micah" };

  it("puts targets first, and offers nobody twice", () => {
    expect(
      getPatientOptions({
        healer,
        canHealSelf: true,
        targets: [
          { actorUuid: "Scene.s.Token.t.Actor.a", name: "Cultist" },
          { actorUuid: micah.uuid, name: "Micah" },
          { actorUuid: null, name: "Barrel" },
        ],
        others: [micah, { uuid: "Actor.ruth", name: "Ruth" }],
      }).map(({ name }) => name),
    ).toEqual(["Cultist", "Micah", "Nurse", "Ruth"]);
  });

  it("leaves out the healer if they can't heal themselves", () => {
    expect(
      getPatientOptions({
        healer,
        canHealSelf: false,
        targets: [{ actorUuid: healer.uuid, name: "Nurse" }],
        others: [micah],
      }),
    ).toEqual([micah]);
  });
});
