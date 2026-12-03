import type {
  AbilityCategory,
  PresetV1,
} from "@lumphammer/investigator-fvtt-types";

import { defaultSettings } from "../presets";
import { abilityCategoriesValidator } from "./validators/abilityCategoriesValidator";
import { withSplitSettings } from "./withSplitSettings";

/**
 * A preset's values as the settings hold them: ability categories can be
 * plain names in a preset, but are always objects in a setting.
 */
export type ResolvedPreset = Omit<
  Required<PresetV1>,
  "investigativeAbilityCategories" | "generalAbilityCategories"
> & {
  investigativeAbilityCategories: AbilityCategory[];
  generalAbilityCategories: AbilityCategory[];
};

/**
 * A preset from a module written in JS could have anything here: leave what
 * isn't valid alone, for the validator to reject when it's applied.
 */
const normalizeCategoriesIfValid = (value: unknown): AbilityCategory[] => {
  const parsed = abilityCategoriesValidator.safeParse(value);
  return parsed.success ? parsed.data : (value as AbilityCategory[]);
};

const categoryKeys = [
  "investigativeAbilityCategories",
  "generalAbilityCategories",
] as const;

/**
 * A preset (or part of one) with its ability categories as the settings hold
 * them: objects, never names. Everything that writes a preset's values, or
 * compares them with the settings, goes through here.
 */
export const withNormalizedCategories = <T extends Partial<PresetV1>>(
  preset: T,
): T => {
  const normalized = { ...preset };
  for (const key of categoryKeys) {
    if (normalized[key] !== undefined) {
      normalized[key] = normalizeCategoriesIfValid(normalized[key]);
    }
  }
  return normalized;
};

/**
 * Every setting a preset controls: the preset's own values, over
 * `defaultSettings` for anything it leaves out. Applying a preset must reset
 * what it doesn't mention, or settings from the last preset (or ones added to
 * the system since the preset was written) would carry over.
 *
 * Only `PresetV1`'s keys are taken from the preset: anything else on the
 * object (a module might build its preset from an exported settings dict) is
 * dropped, so a preset can't write settings like `firstRun` or `systemPreset`.
 */
export const resolvePresetSettings = (
  presetAsWritten: PresetV1,
): ResolvedPreset => {
  const preset = withSplitSettings(presetAsWritten);
  const resolved = Object.fromEntries(
    Object.entries(defaultSettings).map(([key, defaultValue]) => {
      const value: unknown = Object.hasOwn(preset, key)
        ? preset[key as keyof PresetV1]
        : undefined;
      // a key that's there but `undefined` means "not set", like a missing one
      return [key, value === undefined ? defaultValue : value];
    }),
  ) as Required<PresetV1>;
  return withNormalizedCategories(resolved) as ResolvedPreset;
};
