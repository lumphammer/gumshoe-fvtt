import { globSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  canFleeWith,
  countFoes,
  fleeingNames,
  getFleeingDifficulty,
} from "./rules";

const fighter = (
  actorUuid: string,
  disposition: number,
  { isPC = false, isDefeated = false } = {},
) => ({ actorUuid, disposition, isPC, isDefeated });

it("is Difficulty 3, plus 1 for each foe (PG p. 98)", () => {
  // Letitia and four ghouls
  expect(getFleeingDifficulty(4)).toBe(7);
});

describe("countFoes", () => {
  const fight = [
    fighter("Letitia", 1),
    fighter("Martin", 1),
    fighter("bystander", 0),
    fighter("ghoul", -1),
    fighter("another ghoul", -1),
    fighter("dead ghoul", -1, { isDefeated: true }),
  ];

  it("counts the other side's, if they're still standing", () => {
    expect(countFoes(fight, "Letitia")).toBe(2);
    expect(countFoes(fight, "ghoul")).toBe(2);
    expect(countFoes(fight, "bystander")).toBe(2);
  });

  it("never counts a PC as hostile, whatever their token says", () => {
    const newTokens = [
      fighter("Letitia", -1, { isPC: true }),
      fighter("Martin", -1, { isPC: true }),
      fighter("ghoul", -1),
    ];
    expect(countFoes(newTokens, "Letitia")).toBe(1);
    expect(countFoes(newTokens, "ghoul")).toBe(2);
  });

  it("is null for someone who isn't in the fight", () => {
    expect(countFoes(fight, "Boothroyd")).toBe(null);
  });
});

it("knows what every translation of our packs calls Fleeing", () => {
  const files = globSync("public/lang/babele/*/investigator.*Abilities.json");
  const names = files.flatMap((file) => {
    const { entries } = JSON.parse(readFileSync(file, "utf8")) as {
      entries: Record<string, { name?: string }>;
    };
    return entries["Fleeing"]?.name ?? [];
  });
  expect(names.length).toBeGreaterThan(0);
  expect(names.filter((name) => !fleeingNames.includes(name))).toEqual([]);
});

it("is for Fleeing, or the ability behind Hit Threshold", () => {
  expect(canFleeWith("Fleeing", "Athletics")).toBe(true);
  expect(canFleeWith("Athletics", "Athletics")).toBe(true);
  expect(canFleeWith("Driving", "Athletics")).toBe(false);
});
