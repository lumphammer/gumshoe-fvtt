import type { PresetV1 } from "@lumphammer/investigator-fvtt-types";

import { resolvePresetSettings } from "../../settings/resolvePresetSettings";
import { settings } from "../../settings/settings";
import {
  fieldSettings,
  getFieldSettings,
  type PageSetting,
} from "./settingPages";

export type PresetValues = Partial<Record<PageSetting, unknown>>;

export const isValidValue = (setting: PageSetting, value: unknown) => {
  const { validator } = settings[setting];
  return !validator || validator.safeParse(value).success;
};

/**
 * What a preset has for each setting. Modules' presets can be written in JS and
 * have anything in them, so leave out what isn't valid (and what shares a field
 * with it, as they only make sense together).
 */
export const getPresetValues = (preset: PresetV1): PresetValues => {
  const resolved: PresetValues = resolvePresetSettings(preset);
  const isValid = (setting: PageSetting) =>
    Object.hasOwn(resolved, setting) &&
    isValidValue(setting, resolved[setting]);
  return Object.fromEntries(
    fieldSettings
      .map(getFieldSettings)
      .filter((inField) => inField.every(isValid))
      .flat()
      .map((setting) => [setting, resolved[setting]]),
  );
};

/** What a preset has, or null if it isn't installed, or isn't one we can read. */
export const getInstalledPresetValues = (
  presets: Record<string, PresetV1>,
  presetId: string,
): PresetValues | null => {
  const preset = Object.hasOwn(presets, presetId)
    ? presets[presetId]
    : undefined;
  // a module written in JS could install anything
  return preset && (preset.schemaVersion as unknown) === "v1"
    ? getPresetValues(preset)
    : null;
};
