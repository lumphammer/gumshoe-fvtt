import type { PresetV1 } from "@lumphammer/investigator-fvtt-types";

import { getPresetSettingChanges } from "../settings/getPresetSettingChanges";
import { withNormalizedCategories } from "../settings/resolvePresetSettings";
import { getSettingsDict, settings } from "../settings/settings";
import { withSplitSettings } from "../settings/withSplitSettings";

type WritableSettings = Record<
  string,
  { set: (value: unknown) => Promise<unknown> }
>;

export const listKeys = (keys: readonly string[]) =>
  keys.map((key) => `"${key}"`).join(", ") || "none";

/**
 * Write a preset's values for `keys` (by default, every setting it sets) into
 * the world's settings.
 *
 * The writes go out together (each is a socket round trip). If any fail, this
 * waits for the rest to finish, then throws, saying which were written and
 * which weren't: a failed write can't be rolled back. Otherwise, it returns
 * the keys it wrote.
 */
export const applyPresetSettings = async (
  presetAsWritten: PresetV1,
  keys?: readonly string[],
): Promise<string[]> => {
  // (first-run setup passes a preset as it was written)
  const preset = withSplitSettings(presetAsWritten);
  const changes = Object.entries(
    getPresetSettingChanges(
      withNormalizedCategories(preset),
      keys ?? Object.keys(preset).filter((key) => Object.hasOwn(settings, key)),
      getSettingsDict(),
    ),
  );
  const results = await Promise.allSettled(
    changes.map(([key, value]) =>
      (settings as unknown as WritableSettings)[key].set(value),
    ),
  );
  const keysWhere = (status: PromiseSettledResult<unknown>["status"]) =>
    changes.filter((_, i) => results[i].status === status).map(([key]) => key);
  const failed = keysWhere("rejected");
  const written = keysWhere("fulfilled");
  if (failed.length > 0) {
    throw new Error(
      `Could not write settings ${listKeys(failed)}. Settings written: ${listKeys(
        written,
      )}.`,
      {
        cause: (
          results.find(({ status }) => status === "rejected") as
            | PromiseRejectedResult
            | undefined
        )?.reason,
      },
    );
  }
  return written;
};
