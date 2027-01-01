import { describe, expect, it } from "vitest";

import { pathOfCthulhuPreset } from "../../presets";
import { resolvePresetSettings } from "../../settings/resolvePresetSettings";
import type { SettingsDict } from "../../settings/settings";
import { getSettingsChanges } from "./recordSettingsChange";

const before = {
  ...resolvePresetSettings(pathOfCthulhuPreset),
  systemPreset: "pathOfCthulhuPreset",
  useLethalityAndAutofire: false,
  useMarginAutofire: false,
  havenExcludedAbilities: ["Health", "Magic"],
} as unknown as SettingsDict;

describe("getSettingsChanges", () => {
  it("finds nothing if nothing's changed", () => {
    expect(getSettingsChanges(before, structuredClone(before))).toEqual({});
  });

  it("has the old and new values of what's changed", () => {
    const after = {
      ...before,
      useBoost: !before.useBoost,
      systemPreset: "custom",
    };
    expect(getSettingsChanges(before, after)).toEqual({
      systemPreset: { from: "pathOfCthulhuPreset", to: "custom" },
      useBoost: { from: before.useBoost, to: !before.useBoost },
    });
  });

  it("keeps settings which share a field together", () => {
    expect(
      getSettingsChanges(before, { ...before, useMarginAutofire: true }),
    ).toEqual({
      useLethalityAndAutofire: { from: false, to: false },
      useMarginAutofire: { from: false, to: true },
    });
  });

  it("leaves out our own housekeeping, and changes which don't matter", () => {
    expect(
      getSettingsChanges(before, {
        ...before,
        presetBaseline: null,
        firstRun: true,
        havenExcludedAbilities: ["Magic", "Health"],
      }),
    ).toEqual({});
  });
});
