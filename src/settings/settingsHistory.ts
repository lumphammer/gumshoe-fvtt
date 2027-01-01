/**
 * How settings came to be changed:
 *
 * - `edited`: by hand, in the settings window
 * - `preset`: by choosing a preset there
 * - `update`: by taking what's changed in the preset
 * - `import`: from a file
 * - `applied`: by a module or macro, with `CONFIG.Investigator.applyPreset`
 */
export type SettingsHistoryKind =
  | "edited"
  | "preset"
  | "update"
  | "import"
  | "applied";

/**
 * One time our settings were saved. It has what it needs to make sense by
 * itself, as its user and preset may have gone, and not every change is
 * recorded.
 */
export interface SettingsHistoryEntry {
  id: string;
  /** a timestamp */
  time: number;
  userName: string;
  kind: SettingsHistoryKind;
  /** the preset it's about, or the world's */
  presetName: string;
  /** by setting (some may have been removed from the system since) */
  changes: Record<string, { from: unknown; to: unknown }>;
}

/**
 * How many to keep. They're in a world setting, which everyone is sent when
 * they join.
 */
export const maximumSettingsHistory = 100;
