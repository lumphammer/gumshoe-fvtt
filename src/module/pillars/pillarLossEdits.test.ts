import { describe, expect, it } from "vitest";

import { isPillarLossEdit } from "./pillarLossEdits";

describe("isPillarLossEdit", () => {
  it.each([
    [{ kind: "lose", pillarId: "abc", smashed: false }, true],
    [{ kind: "lose", pillarId: "abc", smashed: true }, true],
    [{ kind: "testMade" }, true],
    [{ kind: "lose", pillarId: "", smashed: false }, false],
    [{ kind: "lose", pillarId: "abc" }, false],
    [{ kind: "lose", pillarId: "abc", smashed: "yes" }, false],
    [{ kind: "lose", pillarId: "abc", smashed: true, extra: 1 }, false],
    [{ kind: "testMade", extra: 1 }, false],
    [{ kind: "other" }, false],
    [null, false],
    [[], false],
  ])("%j: %s", (x, expected) => {
    expect(isPillarLossEdit(x)).toBe(expected);
  });
});
