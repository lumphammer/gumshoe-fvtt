import { nanoid } from "nanoid";

import { customSystem } from "../../constants";
import { getTranslated } from "../../functions/getTranslated";
import { assertGame } from "../../functions/isGame";
import { systemLogger } from "../../functions/utilities";
import { runtimeConfig } from "../../runtime";
import { isSameSetting } from "../../settings/compareSettings";
import { settings, type SettingsDict } from "../../settings/settings";
import {
  maximumSettingsHistory,
  type SettingsHistoryEntry,
  type SettingsHistoryKind,
} from "../../settings/settingsHistory";
import { fieldSettings, getFieldSettings, settingPages } from "./settingPages";

/**
 * What's different between two lots of settings. Settings which share a field
 * go together, as they only make sense that way.
 */
export const getSettingsChanges = (
  before: SettingsDict,
  after: SettingsDict,
): SettingsHistoryEntry["changes"] =>
  Object.fromEntries(
    fieldSettings
      .map(getFieldSettings)
      .filter((inField) =>
        inField.some(
          (key) =>
            !isSameSetting(
              before[key],
              after[key],
              settingPages[key].isUnordered !== true,
            ),
        ),
      )
      .flat()
      .map((key) => [key, { from: before[key], to: after[key] }]),
  );

const getPresetName = (presetId: string) => {
  if (presetId === customSystem) return getTranslated("Custom");
  return Object.hasOwn(runtimeConfig.presets, presetId)
    ? runtimeConfig.presets[presetId].displayName
    : presetId;
};

const record = async (
  kind: SettingsHistoryKind,
  presetId: string,
  before: SettingsDict,
  written: Partial<SettingsDict>,
) => {
  assertGame(game);
  const changes = getSettingsChanges(before, { ...before, ...written });
  if (Object.keys(changes).length === 0) return;
  const entry: SettingsHistoryEntry = {
    id: nanoid(),
    time: Date.now(),
    userName: game.user.name,
    kind,
    presetName: getPresetName(presetId),
    changes,
  };
  await settings.settingsHistory.set(
    [...settings.settingsHistory.get(), entry].slice(-maximumSettingsHistory),
  );
};

let queue: Promise<void> = Promise.resolve();

/**
 * Add to the settings history, if anything's changed. Never rejects: by now
 * the settings have been saved, whatever happens to this. So there's no need
 * to wait for it, either.
 *
 * @param presetId the preset it's about, or the world's
 * @param written the settings which were saved, whether or not they changed
 */
export const recordSettingsChange = (
  kind: SettingsHistoryKind,
  presetId: string,
  before: SettingsDict,
  written: Partial<SettingsDict>,
): Promise<void> => {
  // (one at a time, as each adds to what's there)
  queue = queue
    .then(() => record(kind, presetId, before, written))
    .catch((error: unknown) => {
      systemLogger.error("Could not record a change to the settings", error);
    });
  return queue;
};
