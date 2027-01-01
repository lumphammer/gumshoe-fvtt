import type { Direction } from "@lumphammer/minirouter";
import type { PresetV1 } from "@lumphammer/investigator-fvtt-types";
import { createContext } from "react";

import { isSameSetting } from "../../settings/compareSettings";
import { resolvePresetSettings } from "../../settings/resolvePresetSettings";
import { settings, type SettingsDict } from "../../settings/settings";
import {
  fieldSettings,
  getFieldSettings,
  type PageSetting,
  pageSettings,
  settingPages,
} from "./settingPages";

/**
 * - `unsaved`: it's been changed in the settings window, and not saved.
 * - `modified`: it's saved (or never been changed), and isn't what the preset
 *   has.
 */
export type SettingStatus = "unsaved" | "modified";

export type PresetValues = Partial<Record<PageSetting, unknown>>;

export type SettingsComparison = {
  /** the preset's values, if it's one we have */
  preset: PresetValues | null;
  saved: SettingsDict;
  /** those with a status, in the order the settings window has them */
  statuses: ReadonlyMap<PageSetting, SettingStatus>;
};

/**
 * What a preset has for each setting. Modules' presets can be written in JS and
 * have anything in them, so leave out what isn't valid.
 */
const getPresetValues = (preset: PresetV1): PresetValues => {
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

/** Whether a setting isn't what the preset has (if the preset has it). */
export const isModified = (
  setting: PageSetting,
  value: unknown,
  preset: SettingsComparison["preset"],
) =>
  preset !== null &&
  Object.hasOwn(preset, setting) &&
  !isSameSetting(
    preset[setting],
    value,
    settingPages[setting].isUnordered !== true,
  );

/**
 * What the GM has changed: the settings in the window, compared with those
 * which are saved, and with the preset (the one that's chosen in the window,
 * as it is now).
 */
export const compareWithPreset = (
  draft: SettingsDict,
  saved: SettingsDict,
  presets: Record<string, PresetV1>,
): SettingsComparison => {
  const source = Object.hasOwn(presets, draft.systemPreset)
    ? presets[draft.systemPreset]
    : undefined;
  // a module written in JS could install anything
  const preset =
    source && (source.schemaVersion as unknown) === "v1"
      ? getPresetValues(source)
      : null;
  const getStatus = (setting: PageSetting): SettingStatus | undefined =>
    // (as saving decides what's changed)
    JSON.stringify(draft[setting]) !== JSON.stringify(saved[setting])
      ? "unsaved"
      : isModified(setting, draft[setting], preset)
        ? "modified"
        : undefined;
  return {
    preset,
    saved,
    statuses: new Map(
      pageSettings.flatMap((setting) => {
        const status = getStatus(setting);
        return status ? [[setting, status] as const] : [];
      }),
    ),
  };
};

/** The status of some settings together: unsaved if any of them are. */
export const getStatusOf = (
  { statuses }: SettingsComparison,
  settings: readonly PageSetting[],
): SettingStatus | undefined => {
  const found = settings.map((setting) => statuses.get(setting));
  return found.find((s) => s === "unsaved") ?? found.find((s) => s);
};

/** The status of everything on a page, and the pages under it. */
export const getStatusUnder = (
  comparison: SettingsComparison,
  direction: unknown,
) =>
  getStatusOf(
    comparison,
    pageSettings.filter((setting) =>
      settingPages[setting].page.includes(direction as Direction),
    ),
  );

/**
 * The fields with a status, by the setting which stands for each, in the order
 * the settings window has them.
 */
export const getChangedFields = (comparison: SettingsComparison) =>
  fieldSettings.flatMap((setting) => {
    const status = getStatusOf(comparison, getFieldSettings(setting));
    return status ? [{ setting, status }] : [];
  });

export const ComparisonContext = createContext<SettingsComparison | null>(null);
