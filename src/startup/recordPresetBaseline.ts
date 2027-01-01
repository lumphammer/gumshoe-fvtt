import { customSystem, systemId } from "../constants";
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
 * Whether this is the one client which should write it: not everyone who's an
 * active GM can (an assistant may not be allowed to change settings).
 */
const isOurJob = () => {
  assertGame(game);
  return (
    (game.users.activeGM?.isSelf ?? false) &&
    (game.user?.can("SETTINGS_MODIFY") ?? false)
  );
};

/**
 * Give a world a baseline for its preset if it hasn't got one: it's from
 * before we kept them, or something wrote `systemPreset` by itself. If the
 * preset isn't installed, this notes what it needs to do it when it is.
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
  const presetId = settings.systemPreset.get();
  if (!isOurJob() || presetId === customSystem) return;
  const stored = settings.presetBaseline.get();
  const current = stored?.presetId === presetId ? stored : null;
  if (current && "values" in current) return;

  const undecided = Object.keys(defaultSettings).filter(
    (key) =>
      Object.hasOwn(settings, key) &&
      ((!isStored(key) && !alreadyAskedKeys.includes(key)) ||
        current?.undecided.includes(key)),
  );
  const world = getWorldPreset();
  if (world) {
    await settings.presetBaseline.set(
      guessPresetBaseline(presetId, world.preset, defaultSettings, (key) =>
        undecided.includes(key),
      ),
    );
  } else if (!current) {
    await settings.presetBaseline.set({ presetId, undecided });
  }
};

/**
 * The GM has decided about these settings, whatever they decided: bring the
 * baseline up to date with the preset for them.
 */
export const markPresetSettingsDecided = async (keys: readonly string[]) => {
  const world = getWorldPreset();
  const baseline = settings.presetBaseline.get();
  if (
    !isOurJob() ||
    !world ||
    baseline?.presetId !== world.presetId ||
    !("values" in baseline)
  ) {
    return;
  }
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
