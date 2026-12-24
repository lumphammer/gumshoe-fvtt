import { describe, expect, it } from "vitest";

import {
  getAssists,
  getAssistsToRoll,
  getGroupDifficultyModifiers,
  resolveJoin,
} from "./rules";

const who = { actorUuid: "Actor.l", name: "Letitia" };
const ability = (pool: number, rollPerPoint = 1) => ({
  uuid: "Actor.l.Item.a",
  pool,
  rollPerPoint,
});

describe("resolveJoin", () => {
  it("charges 1 to come along, which adds nothing to the roll", () => {
    expect(resolveJoin(who, ability(4), null)).toMatchObject({
      kind: "paid",
      spend: 1,
      toRoll: 0,
      abilityUuid: "Actor.l.Item.a",
    });
  });

  it.each([
    ["with an empty pool", ability(0)],
    ["below 0", ability(-3)],
    ["without the ability", null],
  ])("lets someone come along %s, for nothing", (_, theirs) => {
    expect(resolveJoin(who, theirs, null)).toMatchObject({
      kind: "unpaid",
      spend: 0,
      toRoll: 0,
      abilityUuid: "",
    });
  });

  it("adds all but 1 of an assistant's points", () => {
    expect(resolveJoin(who, ability(3), 3)).toMatchObject({
      kind: "assist",
      spend: 3,
      toRoll: 2,
    });
    // Fleeing adds 2 for each point
    expect(resolveJoin(who, ability(3, 2), 3)?.toRoll).toBe(4);
  });

  it.each([
    [ability(3), 4],
    [ability(3), 1],
    [ability(3), -2],
    [ability(3), 2.5],
    [null, 2],
  ])("won't assist from %j with %d", (theirs, assist) => {
    expect(resolveJoin(who, theirs, assist)).toBeNull();
  });
});

it("adds 2 to the Difficulty for each one who can't pay", () => {
  expect(
    getGroupDifficultyModifiers([
      { kind: "paid" },
      { kind: "unpaid" },
      { kind: "assist" },
      { kind: "unpaid" },
    ]),
  ).toEqual([{ kind: "piggybacking", amount: 4 }]);
  expect(getGroupDifficultyModifiers([{ kind: "paid" }])).toEqual([]);
});

it("adds up what the assistants give", () => {
  const helpers = [
    resolveJoin(who, ability(3), 3)!,
    resolveJoin({ actorUuid: "Actor.m", name: "Martin" }, ability(5), null)!,
    resolveJoin({ actorUuid: "Actor.b", name: "Boothroyd" }, ability(5), 2)!,
  ];
  expect(getAssists(helpers)).toEqual([
    { name: "Letitia", spend: 3, toRoll: 2 },
    { name: "Boothroyd", spend: 2, toRoll: 1 },
  ]);
  expect(getAssistsToRoll(getAssists(helpers))).toBe(3);
});
