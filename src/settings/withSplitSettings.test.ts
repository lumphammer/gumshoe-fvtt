import { describe, expect, it } from "vitest";

import { withSplitSettings } from "./withSplitSettings";

describe("withSplitSettings", () => {
  it("takes range spends from Extended Range when it's missing", () => {
    expect(withSplitSettings({ useExtendedRange: true })).toEqual({
      useExtendedRange: true,
      useRangeSpends: true,
    });
    expect(withSplitSettings({ useExtendedRange: false })).toEqual({
      useExtendedRange: false,
      useRangeSpends: false,
    });
  });

  it("keeps range spends when they're given", () => {
    expect(
      withSplitSettings({ useExtendedRange: true, useRangeSpends: false }),
    ).toEqual({ useExtendedRange: true, useRangeSpends: false });
  });

  it("leaves out both when neither is given", () => {
    expect(withSplitSettings({})).toEqual({});
  });
});
