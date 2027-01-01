import type { PresetV1 } from "@lumphammer/investigator-fvtt-types";

import {
  resolvePresetSettings,
  type ResolvedPreset,
} from "./resolvePresetSettings";

type PresetValues = Omit<ResolvedPreset, "schemaVersion" | "displayName">;

/**
 * The world's preset as it was when the GM last applied it. Comparing it with
 * the preset as it is now, and with the settings, tells a setting the GM
 * changed from one the preset has changed since.
 *
 * - It's only about the world's preset if `presetId` is still the
 *   `systemPreset` setting: something else could have written that.
 * - A setting that's missing from `values` is newer than the baseline, so the
 *   world had its default.
 */
export interface PresetBaseline {
  presetId: string;
  values: Partial<PresetValues>;
}

/**
 * What we know about a world from before we kept baselines, while its preset
 * isn't installed (its module may be off): which settings the GM hasn't had a
 * say in. Saving the settings would lose that (see `guessPresetBaseline`).
 */
export interface PendingPresetBaseline {
  presetId: string;
  undecided: string[];
}

export type StoredPresetBaseline = PresetBaseline | PendingPresetBaseline;

const getPresetValues = (preset: PresetV1): PresetValues => {
  const { schemaVersion, displayName, ...values } =
    resolvePresetSettings(preset);
  return values;
};

/** The baseline for a preset that's being applied now. */
export const makePresetBaseline = (
  presetId: string,
  preset: PresetV1,
): PresetBaseline => ({ presetId, values: getPresetValues(preset) });

/**
 * The best baseline we can work out for a world which applied its preset
 * before we kept them.
 *
 * The settings window stored every setting when it saved, before baselines. So if one isn't
 * stored, it was added after the GM last saved, and they haven't had a say in
 * it: it gets its default, which is what the world has been using. We can't
 * tell what the preset had for the rest, so they get what it has now.
 */
export const guessPresetBaseline = (
  presetId: string,
  preset: PresetV1,
  defaults: PresetV1,
  isUndecided: (key: string) => boolean,
): PresetBaseline => {
  const defaultValues = getPresetValues(defaults);
  return {
    presetId,
    values: Object.fromEntries(
      Object.entries(getPresetValues(preset)).map(([key, value]) => [
        key,
        isUndecided(key) ? defaultValues[key as keyof PresetValues] : value,
      ]),
    ) as PresetValues,
  };
};

/**
 * The baseline after importing settings. Importing a world's own settings
 * doesn't change what it has seen of its preset. Another preset's settings
 * don't say how old they are, so they're compared with that preset as it is
 * now, if it's installed.
 */
export const getImportedPresetBaseline = (
  presetId: string | undefined,
  { draft, saved }: Record<"draft" | "saved", StoredPresetBaseline | null>,
  presets: Record<string, PresetV1>,
): StoredPresetBaseline | null => {
  if (presetId === undefined) return draft;
  // (not the draft's: they may have been trying out another preset)
  if (presetId === saved?.presetId) return saved;
  return Object.hasOwn(presets, presetId)
    ? makePresetBaseline(presetId, presets[presetId])
    : null;
};
