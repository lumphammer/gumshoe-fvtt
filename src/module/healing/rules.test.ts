import { describe, expect, it } from "vitest";

import type { HealingConfig, Patient } from "./rules";
import {
  canHeal,
  getHealingOffer,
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

describe("getHealingOffer", () => {
  const offer = (options: Partial<Parameters<typeof getHealingOffer>[0]>) =>
    getHealingOffer({
      config: firstAid,
      spend: 2,
      isSelf: false,
      patient: hurt,
      canSeePool: true,
      ...options,
    });
  const heal = { kinds: ["heal"], problem: null, excess: null };

  it("only offers to stabilise someone Seriously Wounded", () => {
    expect(offer({})).toEqual(heal);
    expect(offer({ patient: wounded })).toEqual({
      ...heal,
      kinds: ["steady"],
      problem: "seriouslyWounded",
    });
  });

  it("has nothing for them if it can't stabilise", () => {
    expect(
      offer({ patient: wounded, config: { ...firstAid, steadyCost: 0 } }),
    ).toEqual({ ...heal, problem: "seriouslyWounded" });
  });

  it("offers lucidity whatever their Stability", () => {
    const kinds = ["steady", "heal"];
    expect(offer({ config: triage, patient: shaken })).toEqual({
      ...heal,
      kinds,
    });
    expect(offer({ config: triage, patient: { ...shaken, pool: 7 } })).toEqual({
      ...heal,
      kinds,
      problem: "full",
    });
  });

  // they've lost 3, and each point restores 2
  it.each([2, 4])("warns that %s points is more than they need", (spend) => {
    expect(offer({ spend, patient: { ...hurt, pool: 5 } })).toEqual({
      ...heal,
      excess: { missing: 3, spend: 2 },
    });
  });

  it("doesn't warn when it's no more than they need", () => {
    expect(offer({ spend: 1, patient: { ...hurt, pool: 5 } })).toEqual(heal);
    expect(offer({ spend: 0, patient: { ...hurt, pool: 5 } })).toEqual(heal);
    // 1 a point on yourself
    expect(
      offer({ spend: 3, isSelf: true, patient: { ...hurt, pool: 5 } }),
    ).toEqual(heal);
  });

  it("doesn't give away a pool the player can't see", () => {
    for (const pool of [5, 8]) {
      expect(
        offer({ spend: 6, patient: { ...hurt, pool }, canSeePool: false }),
      ).toEqual(heal);
    }
  });

  it.each([
    ["dead", { ...hurt, woundState: "dead" as const }],
    ["noPool", null],
  ])("says when they can't be healed: %s", (problem, patient) => {
    expect(offer({ patient })).toEqual({ ...heal, problem });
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
