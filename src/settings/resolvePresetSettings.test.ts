import type { PresetV1 } from "@lumphammer/investigator-fvtt-types";
import { describe, expect, it } from "vitest";

import { defaultSettings } from "../presets";
import { normalizeAbilityCategories } from "./abilityCategories";
import { resolvePresetSettings } from "./resolvePresetSettings";

/** The defaults as a resolved preset has them: categories are objects */
const resolvedDefaults = {
  ...defaultSettings,
  investigativeAbilityCategories: normalizeAbilityCategories(
    defaultSettings.investigativeAbilityCategories,
  ),
  generalAbilityCategories: normalizeAbilityCategories(
    defaultSettings.generalAbilityCategories,
  ),
};

describe("resolvePresetSettings", () => {
  it("fills in defaults for everything the preset doesn't set", () => {
    const resolved = resolvePresetSettings({
      schemaVersion: "v1",
      displayName: "Test",
      defaultThemeName: "tealTheme",
      useBoost: true,
      // only what the test needs; the rest are required by the type
    } as PresetV1);
    expect(resolved).toEqual({
      ...resolvedDefaults,
      displayName: "Test",
      defaultThemeName: "tealTheme",
      useBoost: true,
    });
  });

  it("resets settings a preset leaves out to their defaults", () => {
    expect(defaultSettings.useCards).toBe(false);
    const resolved = resolvePresetSettings({
      ...defaultSettings,
      useCards: undefined,
    });
    expect(resolved.useCards).toBe(false);
  });

  it("drops anything that isn't part of a preset", () => {
    const resolved = resolvePresetSettings({
      ...defaultSettings,
      firstRun: false,
      systemPreset: "somethingElse",
    } as PresetV1);
    expect(resolved).toEqual(resolvedDefaults);
  });

  it("keeps the preset's values over the defaults", () => {
    const resolved = resolvePresetSettings({
      ...defaultSettings,
      useCards: true,
      longNotes: ["Mine"],
    });
    expect(resolved.useCards).toBe(true);
    expect(resolved.longNotes).toEqual(["Mine"]);
  });

  it("turns range spends on with Extended Range, for a preset from before they were split", () => {
    const resolved = resolvePresetSettings({
      schemaVersion: "v1",
      displayName: "Older",
      useExtendedRange: true,
    } as PresetV1);
    expect(resolved.useExtendedRange).toBe(true);
    expect(resolved.useRangeSpends).toBe(true);
  });

  it("turns ability categories given as names into objects", () => {
    const resolved = resolvePresetSettings({
      ...defaultSettings,
      investigativeAbilityCategories: [
        "Academic",
        { name: "Technical", iconPath: "technical.svg" },
        { name: "Interpersonal", iconPath: "" },
      ],
      generalAbilityCategories: ["General"],
    });
    expect(resolved.investigativeAbilityCategories).toEqual([
      { name: "Academic" },
      { name: "Technical", iconPath: "technical.svg" },
      { name: "Interpersonal" },
    ]);
    expect(resolved.generalAbilityCategories).toEqual([{ name: "General" }]);
  });

  it("leaves invalid ability categories for the validator to reject", () => {
    const resolved = resolvePresetSettings({
      ...defaultSettings,
      investigativeAbilityCategories: [null],
    } as unknown as PresetV1);
    expect(resolved.investigativeAbilityCategories).toEqual([null]);
  });
});
