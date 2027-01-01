import type { PresetV1 } from "@lumphammer/investigator-fvtt-types";

import { resolvePresetSettings } from "../../settings/resolvePresetSettings";
import { settings } from "../../settings/settings";
import { type PageSetting, pageSettings } from "./settingPages";

export type PresetValues = Partial<Record<PageSetting, unknown>>;

/**
 * What a preset has for each setting. Modules' presets can be written in JS and
 * have anything in them, so leave out what isn't valid.
 */
export const getPresetValues = (preset: PresetV1): PresetValues => {
  const resolved: PresetValues = resolvePresetSettings(preset);
  return Object.fromEntries(
    pageSettings
      .filter((setting) => {
        if (!Object.hasOwn(resolved, setting)) return false;
        const { validator } = settings[setting];
        return !validator || validator.safeParse(resolved[setting]).success;
      })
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
