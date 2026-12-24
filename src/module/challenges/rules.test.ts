import { describe, expect, it } from "vitest";

import {
  adjustChallenge,
  getChallengeTotal,
  getContributionAmount,
  isAbilityAllowed,
  isOvercome,
  recordContribution,
} from "./rules";

const test = (total: number, die = 3) => ({
  die,
  total,
  difficulty: 4,
  oneAlwaysFails: false,
});

const contribution = (testId: string, amount: number) => ({
  testId,
  actorName: "Letitia",
  abilityName: "Athletics",
  amount,
  isSecret: false,
});

describe("getContributionAmount", () => {
  it("is the margin plus 1, or nothing for a failure (PG p. 85)", () => {
    // Letitia spends 3 and rolls 3; Martin spends 2 and rolls 1
    expect(getContributionAmount(test(6))).toBe(3);
    expect(getContributionAmount(test(3, 1))).toBe(0);
    // just making it still counts
    expect(getContributionAmount(test(4))).toBe(1);
  });

  it("is nothing when a 1 always fails", () => {
    expect(getContributionAmount({ ...test(9, 1), oneAlwaysFails: true })).toBe(
      0,
    );
  });
});

describe("the running total", () => {
  const contributions = [contribution("a", 3), contribution("b", 4)];

  it("adds up the tests and the GM's adjustment", () => {
    expect(getChallengeTotal({ contributions, adjustment: 0 })).toBe(7);
    expect(getChallengeTotal({ contributions, adjustment: -2 })).toBe(5);
    expect(getChallengeTotal({ contributions: [], adjustment: -2 })).toBe(0);
  });

  it("overcomes the challenge once it reaches its Difficulty", () => {
    const at = (challengeDifficulty: number) =>
      isOvercome({ contributions, adjustment: 0, challengeDifficulty });
    expect(at(8)).toBe(false);
    expect(at(7)).toBe(true);
  });

  it("can't be adjusted to below 0", () => {
    expect(adjustChallenge({ contributions, adjustment: 1 }, 2)).toBe(3);
    expect(adjustChallenge({ contributions, adjustment: 1 }, -20)).toBe(-7);
    // a success that paid for a setback turned out to be a failure
    expect(adjustChallenge({ contributions: [], adjustment: -7 }, 0)).toBe(0);
  });
});

describe("recordContribution", () => {
  const contributions = [contribution("a", 3)];

  it("adds a new test, and corrects one that changed", () => {
    expect(
      recordContribution(contributions, contribution("b", 1)),
    ).toHaveLength(2);
    expect(recordContribution(contributions, contribution("a", 0))).toEqual([
      contribution("a", 0),
    ]);
  });

  it("notices one being revealed or concealed", () => {
    const secret = { ...contribution("a", 3), isSecret: true };
    expect(recordContribution(contributions, secret)).toEqual([secret]);
  });

  it("keeps the list if nothing changed", () => {
    expect(recordContribution(contributions, contribution("a", 3))).toBe(
      contributions,
    );
  });
});

describe("isAbilityAllowed", () => {
  it("allows any if none are named", () => {
    expect(isAbilityAllowed([], "Athletics")).toBe(true);
    expect(isAbilityAllowed(["Athletics"], "Athletics")).toBe(true);
    expect(isAbilityAllowed(["Athletics"], "Driving")).toBe(false);
  });
});
