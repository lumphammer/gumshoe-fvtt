import { describe, expect, it } from "vitest";

import type { CrisisActorEntry, CrisisBond, CrisisRecord } from "./crisis";
import {
  areCrisisLossesValid,
  findBondWith,
  getCrisisTeammateCandidatesIn,
  getBondAfterLoss,
  getNewDeltaGreenBondRating,
  parseCrisisCall,
  parseCrisisRecord,
  serializeCrisisCall,
  planCrisis,
  serializeCrisisRecord,
} from "./crisis";

const bond = (
  name: string,
  points: number,
  extra: Partial<CrisisBond> = {},
): CrisisBond => ({
  id: name,
  name,
  points,
  isDeltaGreen: false,
  actorUuid: null,
  ...extra,
});

const bob = { uuid: "Actor.bob", name: "Bob" };
const carlos = { uuid: "Actor.carlos", name: "Carlos" };

describe("getNewDeltaGreenBondRating", () => {
  it.each([
    [[4, 3], 2],
    [[3], 2],
    [[1], 1],
    [[], 0],
    // only broken ones
    [[-1], 0],
  ])("highest of %j: %i", (points, expected) => {
    expect(
      getNewDeltaGreenBondRating(points.map((p, i) => bond(`b${i}`, p))),
    ).toBe(expected);
  });

  it("counts DELTA GREEN Bonds too", () => {
    expect(
      getNewDeltaGreenBondRating([
        bond("Zorah", 1),
        bond("Bob", 4, { isDeltaGreen: true }),
      ]),
    ).toBe(2);
  });
});

describe("findBondWith", () => {
  it("prefers an unbroken DELTA GREEN Bond, then any unbroken one", () => {
    const broken = bond("Bob (old)", -1, { actorUuid: bob.uuid });
    const ordinary = bond("Bob (cousin)", 2, { actorUuid: bob.uuid });
    const dg = bond("Bob", 1, { actorUuid: bob.uuid, isDeltaGreen: true });
    expect(findBondWith([broken, ordinary, dg], bob)).toBe(dg);
    expect(findBondWith([broken, ordinary], bob)).toBe(ordinary);
    expect(findBondWith([broken], bob)).toBe(broken);
    expect(findBondWith([bond("Mom", 3)], bob)).toBeUndefined();
  });
});

describe("planCrisis", () => {
  it("takes what's spent on the test off what a Bond can pay", () => {
    // A at 0 spends 1 on the test, which leaves it broken: it can't pay
    // the failure's cost too, so B has to
    const a = bond("A", 0);
    const b = bond("B", 4);
    const plan = planCrisis([a, b], [bob], undefined, { [a.id]: 1 });
    expect(plan.candidates.map((c) => [c.bond.name, c.maxLoss])).toEqual([
      ["B", 5],
    ]);
    expect(areCrisisLossesValid(plan, { [a.id]: 1 })).toBe(false);
    expect(areCrisisLossesValid(plan, { [b.id]: 1 })).toBe(true);
    // the new Bond's rating still comes from before the spends
    expect(plan.newRating).toBe(2);
  });

  it("lowers what a Bond can pay by its spend", () => {
    const a = bond("A", 3);
    const plan = planCrisis([a], [bob], undefined, { [a.id]: 2 });
    expect(plan.candidates.map((c) => c.maxLoss)).toEqual([2]);
  });

  it("follows the book's first example: two new Bonds cost one point", () => {
    const plan = planCrisis(
      [bond("Zorah", 4), bond("Jerome", 4)],
      [bob, carlos],
    );
    expect(plan.newRating).toBe(2);
    expect(plan.changes).toEqual([
      { kind: "new", teammate: bob, after: 2 },
      { kind: "new", teammate: carlos, after: 2 },
    ]);
    expect(plan.lossesOwed).toBe(1);
    expect(plan.lossesRequired).toBe(1);
  });

  it("follows the book's second example: one point per Bond strengthened", () => {
    const bobBond = bond("Bob", 2, { isDeltaGreen: true, actorUuid: bob.uuid });
    const carlosBond = bond("Carlos", 2, {
      isDeltaGreen: true,
      actorUuid: carlos.uuid,
    });
    const plan = planCrisis(
      [bond("Night shift", 4), bond("Jerome", 4), bobBond, carlosBond],
      [bob, carlos],
    );
    expect(plan.changes).toEqual([
      { kind: "strengthen", teammate: bob, bond: bobBond, after: 3 },
      { kind: "strengthen", teammate: carlos, bond: carlosBond, after: 3 },
    ]);
    expect(plan.lossesOwed).toBe(2);
    // only the ordinary Bonds pay
    expect(plan.candidates.map((c) => c.bond.name)).toEqual([
      "Night shift",
      "Jerome",
    ]);
  });

  it("re-forms a broken Bond as a new one, sharing the one-point cost", () => {
    const gone = bond("Bob", -1, { isDeltaGreen: true, actorUuid: bob.uuid });
    const plan = planCrisis([bond("Mom", 3), gone], [bob, carlos]);
    expect(plan.changes).toEqual([
      { kind: "reform", teammate: bob, bond: gone, after: 2 },
      { kind: "new", teammate: carlos, after: 2 },
    ]);
    expect(plan.lossesOwed).toBe(1);
  });

  it("strengthens no higher than 4, but it still costs", () => {
    const bobBond = bond("Bob", 4, { isDeltaGreen: true, actorUuid: bob.uuid });
    const plan = planCrisis([bond("Mom", 3), bobBond], [bob]);
    expect(plan.changes[0].after).toBe(4);
    expect(plan.lossesOwed).toBe(1);
  });

  it("caps new and strengthened Bonds when Adapted to Violence", () => {
    const bobBond = bond("Bob", 2, { isDeltaGreen: true, actorUuid: bob.uuid });
    const plan = planCrisis([bond("Mom", 4), bobBond], [bob, carlos], 2);
    expect(plan.newRating).toBe(2);
    expect(plan.changes).toEqual([
      { kind: "strengthen", teammate: bob, bond: bobBond, after: 2 },
      { kind: "new", teammate: carlos, after: 2 },
    ]);
    // strengthening at the cap still costs, as at 4
    expect(plan.lossesOwed).toBe(2);
  });

  it("starts new Bonds below the cap when the highest Bond is low", () => {
    expect(planCrisis([bond("Mom", 1)], [bob], 2).newRating).toBe(1);
  });

  it("doesn't take the cost from a Bond the crisis is about", () => {
    // Bob is also family: an ordinary Bond, strengthened
    const cousin = bond("Cousin Bob", 2, { actorUuid: bob.uuid });
    const plan = planCrisis([bond("Mom", 3), cousin], [bob]);
    expect(plan.changes[0]).toMatchObject({ kind: "strengthen", after: 3 });
    expect(plan.candidates.map((c) => c.bond.name)).toEqual(["Mom"]);
  });

  it("only takes what's left: other Bonds can go down to broken", () => {
    const bobBond = bond("Bob", 2, { isDeltaGreen: true, actorUuid: bob.uuid });
    const carlosBond = bond("Carlos", 2, {
      isDeltaGreen: true,
      actorUuid: carlos.uuid,
    });
    const plan = planCrisis(
      [bond("Mom", 0), bond("Gone", -1), bobBond, carlosBond],
      [bob, carlos, { uuid: "Actor.dana", name: "Dana" }],
    );
    // 1 for Dana, 2 for Bob and Carlos, but Mom can only lose 1
    expect(plan.lossesOwed).toBe(3);
    expect(plan.lossesRequired).toBe(1);
    expect(plan.candidates).toEqual([{ bond: bond("Mom", 0), maxLoss: 1 }]);
  });

  it("costs nothing with nobody to bond with", () => {
    const plan = planCrisis([bond("Mom", 3)], []);
    expect(plan.lossesOwed).toBe(0);
  });
});

describe("areCrisisLossesValid", () => {
  const plan = planCrisis(
    [
      bond("Mom", 3),
      bond("Jerome", 1),
      bond("Bob", 2, { isDeltaGreen: true, actorUuid: bob.uuid }),
      bond("Carlos", 2, { isDeltaGreen: true, actorUuid: carlos.uuid }),
    ],
    [bob, carlos],
  );

  it.each([
    ["split", { Mom: 1, Jerome: 1 }, true],
    ["both from one Bond", { Mom: 2 }, true],
    ["down to broken", { Jerome: 2 }, true],
    ["past broken", { Jerome: 3 }, false],
    ["too few", { Mom: 1 }, false],
    ["too many", { Mom: 2, Jerome: 1 }, false],
    ["from a DELTA GREEN Bond", { Mom: 1, Bob: 1 }, false],
    ["from an unknown Bond", { Mom: 1, Nobody: 1 }, false],
    ["negative", { Mom: 3, Jerome: -1 }, false],
    ["zeroes are fine", { Mom: 2, Jerome: 0, Bob: 0 }, true],
  ])("%s", (_, losses, expected) => {
    expect(areCrisisLossesValid(plan, losses)).toBe(expected);
  });
});

describe("getBondAfterLoss", () => {
  it.each([
    [3, 1, 2],
    [0, 1, -1],
    [0, 3, -1],
  ])("%i losing %i: %i", (points, loss, expected) => {
    expect(getBondAfterLoss(points, loss)).toBe(expected);
  });
});

describe("parseCrisisRecord", () => {
  const record: CrisisRecord = {
    difficulty: 6,
    modifiers: [
      { kind: "stabilityState", state: "shaken", amount: 1 },
      { kind: "exhausted", amount: 1 },
    ],
    die: 2,
    total: 3,
    succeeded: false,
    spends: [{ name: "Stability", spend: 1 }],
    changes: [
      { kind: "new", name: "Carlos", before: null, after: 2 },
      { kind: "strengthen", name: "Bob", before: 2, after: 3 },
    ],
    losses: [{ name: "Mom", before: 3, after: 1 }],
  };

  it("round-trips", () => {
    expect(parseCrisisRecord(serializeCrisisRecord(record))).toEqual(record);
  });

  it("reads a card from before modifiers were noted as having none", () => {
    const { modifiers: _, ...older } = record;
    expect(parseCrisisRecord(JSON.stringify(older))?.modifiers).toEqual([]);
  });

  it("leaves out modifiers which don't make sense", () => {
    const text = JSON.stringify({
      ...record,
      modifiers: [
        { kind: "stabilityState", state: "fine", amount: 1 },
        { kind: "mystery", amount: 1 },
        { kind: "exhausted" },
        { kind: "exhausted", amount: 1 },
      ],
    });
    expect(parseCrisisRecord(text)?.modifiers).toEqual([
      { kind: "exhausted", amount: 1 },
    ]);
  });

  it.each([
    ["missing", null],
    ["not JSON", "{"],
    ["a bad kind", JSON.stringify({ ...record, changes: [{ kind: "x" }] })],
    ["a bad loss", JSON.stringify({ ...record, losses: [{ name: "Mom" }] })],
    ["no outcome", JSON.stringify({ ...record, succeeded: undefined })],
  ])("rejects %s", (_, text) => {
    expect(parseCrisisRecord(text)).toBeNull();
  });
});

describe("parseCrisisCall", () => {
  it("round-trips", () => {
    const call = { members: [bob, carlos] };
    expect(parseCrisisCall(serializeCrisisCall(call))).toEqual(call);
  });

  it.each([
    ["missing", null],
    ["not JSON", "{"],
    ["no members", "{}"],
    ["a bad member", JSON.stringify({ members: [{ uuid: 1 }] })],
  ])("rejects %s", (_, text) => {
    expect(parseCrisisCall(text)).toBeNull();
  });
});

describe("getCrisisTeammateCandidatesIn", () => {
  const entry = (
    id: string,
    type: string,
    memberIds: string[] | null = null,
  ): CrisisActorEntry => ({
    id,
    uuid: `Actor.${id}`,
    type,
    name: id,
    memberIds,
  });

  it("offers every other PC when the Agent's in no party", () => {
    const actors = [
      entry("zed", "pc"),
      entry("agent", "pc"),
      entry("amy", "pc"),
      entry("cultist", "npc"),
    ];
    expect(getCrisisTeammateCandidatesIn(actors, "agent")).toEqual([
      { uuid: "Actor.amy", name: "amy" },
      { uuid: "Actor.zed", name: "zed" },
    ]);
  });

  it("offers the other members of the Agent's parties, NPCs included, once each", () => {
    const actors = [
      entry("agent", "pc"),
      entry("bea", "pc"),
      entry("handler", "npc"),
      entry("outsider", "pc"),
      entry("party1", "party", ["agent", "bea", "missing"]),
      entry("party2", "party", ["agent", "bea", "handler"]),
      entry("party3", "party", ["outsider"]),
    ];
    expect(getCrisisTeammateCandidatesIn(actors, "agent")).toEqual([
      { uuid: "Actor.bea", name: "bea" },
      { uuid: "Actor.handler", name: "handler" },
    ]);
  });
});
