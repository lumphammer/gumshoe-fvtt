import { describe, expect, it } from "vitest";

import { isDetailLossEdit } from "./detailLossEdits";

describe("isDetailLossEdit", () => {
  it.each([
    [{ kind: "lose", itemId: "abc", smashed: false }, true],
    [{ kind: "lose", itemId: "abc", smashed: true }, true],
    [{ kind: "testMade" }, true],
    [{ kind: "lose", itemId: "", smashed: false }, false],
    [{ kind: "lose", itemId: "abc" }, false],
    [{ kind: "lose", itemId: "abc", smashed: "yes" }, false],
    [{ kind: "lose", itemId: "abc", smashed: true, extra: 1 }, false],
    [{ kind: "testMade", extra: 1 }, false],
    [{ kind: "other" }, false],
    [null, false],
    [[], false],
  ])("%j: %s", (x, expected) => {
    expect(isDetailLossEdit(x)).toBe(expected);
  });
});
