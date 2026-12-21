import { describe, expect, it } from "vitest";

import { isHurtFrom } from "./rules";

describe("isHurtFrom", () => {
  it.each([
    // [statuses, health, hurt]
    [["hurt"], -3, true],
    [["seriouslyWounded"], -8, true],
    [["dead"], -12, true],
    [[], 5, false],
    // overridden by hand, either way
    [[], -3, false],
    [["hurt"], 5, true],
    [["exhausted"], 5, false],
  ])("goes by the status if it follows Health: %j, %i", (...args) => {
    const [statuses, health, expected] = args;
    expect(isHurtFrom({ statusesFollowHealth: true, statuses, health })).toBe(
      expected,
    );
  });

  it.each([
    [[], 1, false],
    [[], 0, true],
    [[], -8, true],
    [["hurt"], 5, true],
    [[], null, false],
  ])("goes by Health too if it doesn't: %j, %s", (...args) => {
    const [statuses, health, expected] = args;
    expect(isHurtFrom({ statusesFollowHealth: false, statuses, health })).toBe(
      expected,
    );
  });
});
