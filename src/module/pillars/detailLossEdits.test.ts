import { describe, expect, it } from "vitest";

import { isDetailLossEdit } from "./detailLossEdits";

describe("isDetailLossEdit", () => {
  it.each([
    [{ kind: "lose", entryId: "abc", smashed: false }, true],
    [{ kind: "lose", entryId: "abc", smashed: true }, true],
    [{ kind: "testMade" }, true],
    [{ kind: "lose", entryId: "", smashed: false }, false],
    [{ kind: "lose", entryId: "abc" }, false],
    [{ kind: "lose", entryId: "abc", smashed: "yes" }, false],
    [{ kind: "lose", entryId: "abc", smashed: true, extra: 1 }, false],
    [{ kind: "testMade", extra: 1 }, false],
    [{ kind: "other" }, false],
    [null, false],
    [[], false],
  ])("%j: %s", (x, expected) => {
    expect(isDetailLossEdit(x)).toBe(expected);
  });
});
