import { getTranslated } from "../../functions/getTranslated";
import { assertGame } from "../../functions/isGame";
import type { DeepReadonly } from "../../module/snapshots/createSnapshotStore";
import type { SettingsHistoryEntry } from "../../settings/settingsHistory";
import { fieldSettings, settingPages } from "./settingPages";

export type HistoryEntry = DeepReadonly<SettingsHistoryEntry>;

/** how many settings to name before counting the rest */
const namesShown = 3;

/** The fields an entry changed, by the setting which stands for each. */
export const getEntryFields = ({ changes }: HistoryEntry) =>
  fieldSettings.filter((setting) => Object.hasOwn(changes, setting));

export const formatHistoryTime = (time: number) => {
  assertGame(game);
  return new Intl.DateTimeFormat(game.i18n.lang, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(time);
};

const titles = {
  preset: "HistoryPreset",
  update: "HistoryUpdate",
  import: "HistoryImport",
  applied: "HistoryApplied",
};

/** What happened, in a line: what for, or the names of the settings. */
export const describeHistoryEntry = (
  entry: HistoryEntry,
  names: Record<string, string>,
) => {
  if (entry.kind !== "edited") {
    return getTranslated(titles[entry.kind], { PresetName: entry.presetName });
  }
  const labels = getEntryFields(entry).map((setting) =>
    getTranslated(settingPages[setting].label, names),
  );
  // don't say "1 more" when there's room to say what it is
  const shown =
    labels.length > namesShown + 1 ? labels.slice(0, namesShown) : labels;
  // (many are questions, which commas look odd after)
  const list = shown.join(" · ");
  return shown.length === labels.length
    ? list
    : getTranslated("NamesAndNMore", {
        Names: list,
        N: String(labels.length - shown.length),
      });
};
