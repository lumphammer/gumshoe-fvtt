import { describe, expect, it } from "vitest";

import { getListChanges, isSameSetting } from "./compareSettings";

describe("isSameSetting", () => {
  it.each([
    [1, 1, true],
    [1, 2, false],
    [null, null, true],
    [null, 4, false],
    ["", "Athletics", false],
    [[], [], true],
    [{ a: 1, b: undefined }, { a: 1 }, true],
  ])("compares %j and %j", (a, b, expected) => {
    expect(isSameSetting(a, b, true)).toBe(expected);
  });

  it("ignores the order of an item's properties", () => {
    expect(
      isSameSetting(
        [{ name: "A", iconPath: "a.svg" }],
        [{ iconPath: "a.svg", name: "A" }],
        true,
      ),
    ).toBe(true);
  });

  it("only minds the order of a list if it matters", () => {
    expect(isSameSetting(["a", "b"], ["b", "a"], true)).toBe(false);
    expect(isSameSetting(["a", "b"], ["b", "a"], false)).toBe(true);
    const a = { x: { name: "X" }, y: { name: "Y" } };
    const b = { y: { name: "Y" }, x: { name: "X" } };
    expect(isSameSetting(a, b, true)).toBe(false);
  });

  it("minds the order of an equipment category's fields", () => {
    const a = { name: "A", type: "string" };
    const b = { name: "B", type: "string" };
    const before = { weapon: { name: "Weapon", fields: { a, b } } };
    const after = { weapon: { name: "Weapon", fields: { b, a } } };
    expect(isSameSetting(before, structuredClone(before), true)).toBe(true);
    expect(isSameSetting(before, after, true)).toBe(false);
    expect(getListChanges(before, after)?.changed).toEqual(["Weapon"]);
  });

  it("counts repeated items", () => {
    expect(isSameSetting(["a", "a"], ["a"], false)).toBe(false);
  });
});

describe("getListChanges", () => {
  it("says what's been added, removed and changed, by name", () => {
    expect(
      getListChanges(
        { ht: { name: "Hit Threshold", default: 3 }, armor: { name: "Armor" } },
        {
          ht: { name: "Hit Threshold", default: 4 },
          luck: { name: "Luck" },
        },
      ),
    ).toEqual({
      added: ["Luck"],
      removed: ["Armor"],
      changed: ["Hit Threshold"],
      reordered: false,
    });
  });

  it("follows items with an id when they're renamed", () => {
    expect(
      getListChanges([{ id: "1", name: "Old" }], [{ id: "1", name: "New" }]),
    ).toMatchObject({ added: [], removed: [], changed: ["New"] });
  });

  it("isn't for anything which isn't a list", () => {
    expect(getListChanges("a", ["a"])).toBeUndefined();
  });
});
