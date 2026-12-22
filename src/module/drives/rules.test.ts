import { describe, expect, it } from "vitest";

import { getDriveChange } from "./rules";

describe("getDriveChange", () => {
  it.each([
    // a third of the pool, if that's more than 4
    ["hard", 12, -4],
    ["hard", 14, -4],
    ["hard", 15, -5],
    ["hard", 20, -6],
    // nothing left to take a third of
    ["hard", 0, -4],
    ["hard", -3, -4],
    ["soft", 20, -2],
  ] as const)(
    "resisting a %s driver with %i Stability",
    (kind, pool, change) => {
      expect(getDriveChange(kind, "resist", pool)).toBe(change);
    },
  );

  it("obeying gives back 2 for a hard driver, 1 for a soft one", () => {
    expect(getDriveChange("hard", "obey", 3)).toBe(2);
    expect(getDriveChange("soft", "obey", 3)).toBe(1);
  });
});
