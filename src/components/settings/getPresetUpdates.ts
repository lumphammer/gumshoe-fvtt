import { defaultSettings } from "../../presets";
import { runtimeConfig } from "../../runtime";
import { isSameSetting } from "../../settings/compareSettings";
import type { StoredPresetBaseline } from "../../settings/presetBaseline";
import { settings, type SettingsDict } from "../../settings/settings";
import {
  getInstalledPresetValues,
  getPresetValues,
  type PresetValues,
} from "./presetValues";
import {
  fieldSettings,
  getFieldSettings,
  type PageSetting,
  settingPages,
} from "./settingPages";

/** A setting which the world's preset has changed since the GM last saw to it */
export type PresetUpdate = {
  /** the setting which stands for the field (see `settingPages`) */
  setting: PageSetting;
  /** whether it isn't what the preset had, so it's the GM's own */
  isCustomised: boolean;
};

/**
 * What's changed in the world's preset since its baseline, apart from what the
 * world has anyway.
 *
 * @param preset what the world's preset has now, or null if it isn't installed
 */
export const getPresetUpdates = (
  world: Pick<SettingsDict, "systemPreset"> & PresetValues,
  baseline: StoredPresetBaseline | null,
  preset: PresetValues | null,
): PresetUpdate[] => {
  if (
    !preset ||
    baseline?.presetId !== world.systemPreset ||
    !("values" in baseline)
  ) {
    return [];
  }
  const before: PresetValues = {
    // a setting the baseline doesn't have is newer than it, so the world has
    // been using its default
    ...getPresetValues(defaultSettings),
    ...baseline.values,
  };
  return fieldSettings.flatMap((setting) => {
    const inField = getFieldSettings(setting).filter((key) =>
      Object.hasOwn(preset, key),
    );
    const isSame = (a: PresetValues, b: PresetValues) =>
      inField.every((key) =>
        isSameSetting(a[key], b[key], settingPages[key].isUnordered !== true),
      );
    return isSame(before, preset) || isSame(world, preset)
      ? []
      : [{ setting, isCustomised: !isSame(world, before) }];
  });
};

/** Whether the world's preset has changes for its GM to see to. */
export const hasPresetUpdates = () => {
  const systemPreset = settings.systemPreset.get();
  const baseline = settings.presetBaseline.get();
  const preset = getInstalledPresetValues(runtimeConfig.presets, systemPreset);
  if (!preset || !baseline) return false;
  const world: PresetValues = Object.fromEntries(
    Object.keys(preset).map((key) => [key, settings[key as PageSetting].get()]),
  );
  return (
    getPresetUpdates({ ...world, systemPreset }, baseline, preset).length > 0
  );
};
