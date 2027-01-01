import { systemId } from "../constants";
import { assertGame } from "../functions/isGame";
import { defaultSettings } from "../presets";
import { runtimeConfig } from "../runtime";
import {
  guessPresetBaseline,
  makePresetBaseline,
} from "../settings/presetBaseline";
import { settings } from "../settings/settings";

/** The world's preset, if it's installed and it's one we can read. */
const getWorldPreset = () => {
  const presetId = settings.systemPreset.get();
  const preset = Object.hasOwn(runtimeConfig.presets, presetId)
    ? runtimeConfig.presets[presetId]
    : undefined;
  // a module written in JS could install anything
  return (preset?.schemaVersion as unknown) === "v1" && preset
    ? { presetId, preset }
    : undefined;
};

const isStored = (key: string) => {
  assertGame(game);
  return (
    game.settings.storage.get("world")?.getSetting(`${systemId}.${key}`) !==
    undefined
  );
};

/**
 * Give a world a baseline for its preset if it hasn't got one: it's from
 * before we kept them, or something wrote `systemPreset` by itself. If the
 * preset isn't installed (its module may be off), this waits until it is.
 *
 * Call this before anything else writes settings, because it depends on which
 * are stored. A new world gets its real baseline straight afterwards.
 *
 * @param alreadyAskedKeys settings the GM has been asked about, so they count
 *   as decided even if they aren't stored
 */
export const recordPresetBaseline = async (
  alreadyAskedKeys: readonly string[],
) => {
  assertGame(game);
  if (!game.users.activeGM?.isSelf) return;
  const world = getWorldPreset();
  if (!world || settings.presetBaseline.get()?.presetId === world.presetId) {
    return;
  }
  await settings.presetBaseline.set(
    guessPresetBaseline(
      world.presetId,
      world.preset,
      defaultSettings,
      (key) => !isStored(key) && !alreadyAskedKeys.includes(key),
    ),
  );
};

/**
 * The GM has decided about these settings, whatever they decided: bring the
 * baseline up to date with the preset for them.
 */
export const markPresetSettingsDecided = async (keys: readonly string[]) => {
  const world = getWorldPreset();
  const baseline = settings.presetBaseline.get();
  if (!world || baseline?.presetId !== world.presetId) return;
  const { values } = makePresetBaseline(world.presetId, world.preset);
  await settings.presetBaseline.set({
    ...baseline,
    values: {
      ...baseline.values,
      ...Object.fromEntries(
        Object.entries(values).filter(([key]) => keys.includes(key)),
      ),
    },
  });
};
