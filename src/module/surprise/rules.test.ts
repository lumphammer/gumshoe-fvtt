import { expect, it } from "vitest";

import { moveSurprisedToEnd } from "./rules";

it("moves whoever's surprised after everyone else, keeping their order", () => {
  expect(moveSurprisedToEnd(["a", "B", "c", "D"], (x) => x < "a")).toEqual([
    "a",
    "c",
    "B",
    "D",
  ]);
});
