import { describe, expect, it } from "vitest";

import { defaultSettings, pathOfCthulhuPreset } from "../../presets";
import { makePresetBaseline } from "../../settings/presetBaseline";
import type { SettingsDict } from "../../settings/settings";
import { compareWithPreset, getChangedFields } from "./compareWithPreset";
import { getPresetUpdates } from "./getPresetUpdates";
import { getPresetValues } from "./presetValues";

const systemPreset = "test";
const old = { ...pathOfCthulhuPreset, useBoost: false, occupationLabel: "Job" };
const baseline = makePresetBaseline(systemPreset, old);
const world = { ...getPresetValues(old), systemPreset };
const updated = getPresetValues({
  ...old,
  useBoost: true,
  occupationLabel: "Trade",
});

describe("getPresetUpdates", () => {
  it("finds nothing if the preset's the same, whatever the world has", () => {
    const customised = { ...world, useBoost: true };
    expect(
      getPresetUpdates(customised, baseline, getPresetValues(old)),
    ).toEqual([]);
  });

  it("offers what's changed, and says what the GM has customised", () => {
    const customised = { ...world, occupationLabel: "Calling" };
    expect(getPresetUpdates(customised, baseline, updated)).toEqual([
      { setting: "occupationLabel", isCustomised: true },
      { setting: "useBoost", isCustomised: false },
    ]);
  });

  it("doesn't offer what the world has anyway", () => {
    expect(
      getPresetUpdates({ ...world, useBoost: true }, baseline, updated),
    ).toEqual([{ setting: "occupationLabel", isCustomised: false }]);
  });

  it("takes a setting that's newer than the baseline to have been its default", () => {
    const { useBoost, ...values } = baseline.values;
    expect(
      getPresetUpdates(
        { ...world, useBoost: defaultSettings.useBoost },
        { ...baseline, values },
        { ...getPresetValues(old), useBoost: !defaultSettings.useBoost },
      ),
    ).toEqual([{ setting: "useBoost", isCustomised: false }]);
  });

  it("offers the automatic fire rules as one", () => {
    const before = {
      ...old,
      useLethalityAndAutofire: true,
      useMarginAutofire: false,
    };
    const now = {
      ...old,
      useLethalityAndAutofire: false,
      useMarginAutofire: true,
    };
    expect(
      getPresetUpdates(
        { ...getPresetValues(before), systemPreset },
        makePresetBaseline(systemPreset, before),
        getPresetValues(now),
      ),
    ).toEqual([{ setting: "useLethalityAndAutofire", isCustomised: false }]);
  });

  it("leaves a field alone if the preset's invalid for part of it", () => {
    const broken = {
      ...old,
      useLethalityAndAutofire: "no",
      useMarginAutofire: !old.useMarginAutofire,
    } as unknown as typeof old;
    expect(getPresetUpdates(world, baseline, getPresetValues(broken))).toEqual(
      [],
    );
  });

  it.each([
    ["there's no baseline", null, updated],
    ["it's another preset's", { ...baseline, presetId: "other" }, updated],
    ["it's incomplete", { presetId: systemPreset, undecided: [] }, updated],
    ["the preset isn't installed", baseline, null],
  ])("finds nothing if %s", (_, stored, preset) => {
    expect(getPresetUpdates(world, stored, preset)).toEqual([]);
  });
});

it("doesn't count what the preset's changed as the GM's modifications", () => {
  const settings = {
    ...world,
    occupationLabel: "Calling",
    presetBaseline: baseline,
  } as unknown as SettingsDict;
  const comparison = compareWithPreset(settings, settings, {
    [systemPreset]: { ...old, useBoost: true, occupationLabel: "Trade" },
  });
  expect(getChangedFields(comparison)).toEqual([
    { setting: "occupationLabel", status: "modified" },
  ]);
});
