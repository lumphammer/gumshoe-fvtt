import { expect, it } from "vitest";

import { getDarknessHitThresholdModifier, isDarkness } from "./rules";

// Trail of Cthulhu 2e, PG p. 97 (extended range isn't in the table)
it.each([
  ["none", [0, 0, 0, 0, 0]],
  ["night", [0, 0, 1, 1, 1]],
  ["dark", [0, 1, 2, 2, 2]],
  ["pitchBlack", [1, 2, 3, 3, 3]],
] as const)("%s adds %j as the range grows", (darkness, expected) => {
  expect(
    [
      "point blank",
      "close range",
      "near range",
      "long range",
      "extended range",
    ].map((range) => getDarknessHitThresholdModifier(darkness, range)),
  ).toEqual(expected);
});

it("knows a level of darkness", () => {
  expect(isDarkness("dark")).toBe(true);
  expect(isDarkness("gloomy")).toBe(false);
  expect(isDarkness(undefined)).toBe(false);
});
