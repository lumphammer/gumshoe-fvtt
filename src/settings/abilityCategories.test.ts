import { describe, expect, it } from "vitest";

import { readStoredAbilityCategories } from "./abilityCategories";
import { withNormalizedCategories } from "./resolvePresetSettings";

describe("readStoredAbilityCategories", () => {
  it("reads names, as worlds stored them before icons", () => {
    expect(readStoredAbilityCategories(["Academic", "Technical"])).toEqual([
      { name: "Academic" },
      { name: "Technical" },
    ]);
  });

  it("drops anything that isn't a category, rather than throwing", () => {
    expect(
      readStoredAbilityCategories([
        null,
        3,
        { iconPath: "nameless.svg" },
        { name: "Academic", iconPath: "academic.svg" },
      ]),
    ).toEqual([{ name: "Academic", iconPath: "academic.svg" }]);
    expect(readStoredAbilityCategories("Academic")).toEqual([]);
  });
});

describe("withNormalizedCategories", () => {
  it("turns only the categories a partial preset has into objects", () => {
    expect(
      withNormalizedCategories({
        investigativeAbilityCategories: ["Academic"],
        useBoost: true,
      }),
    ).toEqual({
      investigativeAbilityCategories: [{ name: "Academic" }],
      useBoost: true,
    });
  });
});
