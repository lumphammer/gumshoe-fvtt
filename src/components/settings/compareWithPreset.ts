import type { Direction } from "@lumphammer/minirouter";
import type { PresetV1 } from "@lumphammer/investigator-fvtt-types";
import { createContext } from "react";

import { isSameSetting } from "../../settings/compareSettings";
import type { SettingsDict } from "../../settings/settings";
import { getPresetUpdates, type PresetUpdate } from "./getPresetUpdates";
import { getInstalledPresetValues, type PresetValues } from "./presetValues";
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
 *   has (unless it only differs because the preset has changed since).
 */
export type SettingStatus = "unsaved" | "modified";

export type SettingsComparison = {
  /** the preset's values, if it's one we have */
  preset: PresetValues | null;
  /** what's changed in the preset, for the GM to take or leave */
  updates: PresetUpdate[];
  saved: SettingsDict;
  /** those with a status, in the order the settings window has them */
  statuses: ReadonlyMap<PageSetting, SettingStatus>;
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
  const preset = getInstalledPresetValues(presets, draft.systemPreset);
  const updates = getPresetUpdates(draft, draft.presetBaseline, preset);
  // these are the preset's doing, not the GM's
  const outOfDate = new Set(
    updates
      .filter(({ isCustomised }) => !isCustomised)
      .flatMap(({ setting }) => getFieldSettings(setting)),
  );
  const getStatus = (setting: PageSetting): SettingStatus | undefined =>
    // (as saving decides what's changed)
    JSON.stringify(draft[setting]) !== JSON.stringify(saved[setting])
      ? "unsaved"
      : !outOfDate.has(setting) && isModified(setting, draft[setting], preset)
        ? "modified"
        : undefined;
  return {
    preset,
    updates,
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
