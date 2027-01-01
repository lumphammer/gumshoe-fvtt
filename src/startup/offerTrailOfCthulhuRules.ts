import type { PresetV1 } from "@lumphammer/investigator-fvtt-types";

import { confirmADoodleDo } from "../functions/confirmADoodleDo";
import { getTranslated } from "../functions/getTranslated";
import { assertGame } from "../functions/isGame";
import { pathOfCthulhuPreset } from "../presets";
import { settings } from "../settings/settings";
import { applyPresetSettings } from "./applyPresetSettings";
import { markPresetSettingsDecided } from "./recordPresetBaseline";

/** The Sanity & Stability settings, which the Trail of Cthulhu preset sets. */
const sanityAndStabilityKeys = [
  "useStabilityRules",
  "stabilityAbility",
  "useSanityRules",
  "sanityAbility",
  "sanityCapAbility",
  "sanityCapBase",
  "useStabilityStates",
  "stabilityStates",
  "useBonds",
  "bondRebuildSpendCategory",
  "usePillarsOfSanity",
  "pillarLossStat",
  "useRevelationLosses",
  "revelationLosses",
  "useSourcesOfStability",
  "stabilityPerSource",
  "useSourceTests",
  "sourceTestSpendCategory",
  "useTrauma",
  "traumaTypes",
] as const satisfies readonly (keyof PresetV1)[];

/**
 * The Trail of Cthulhu preset gained Stability and Sanity rules after worlds
 * were already using it. We don't turn them on in those worlds by ourselves,
 * because a campaign may not want them, and a world whose preset says Trail
 * of Cthulhu may just never have picked another. So we ask its GM, once.
 *
 * New worlds get the rules from the preset on their first run, so they're
 * never asked.
 */
export const offerTrailOfCthulhuRules = async () => {
  assertGame(game);
  if (
    !game.users.activeGM?.isSelf ||
    settings.offeredTrailOfCthulhuRules.get() ||
    settings.systemPreset.get() !== "pathOfCthulhuPreset" ||
    settings.useStabilityRules.get()
  ) {
    return;
  }
  const yes = await confirmADoodleDo({
    message: "TrailOfCthulhuRulesOffer",
    confirmText: "Yes please",
    cancelText: "No thanks",
    confirmIconClass: "fa-check",
    values: {
      Settings: getTranslated("SystemNameSystemSettings", {
        SystemName: getTranslated("SystemName"),
      }),
    },
    resolveFalseOnCancel: true,
  });
  await settings.offeredTrailOfCthulhuRules.set(true);
  if (yes) {
    await applyPresetSettings(pathOfCthulhuPreset, sanityAndStabilityKeys);
  }
  await markPresetSettingsDecided(sanityAndStabilityKeys);
};

/**
 * Those the offer was about before 10.134. Worlds which were offered the rules
 * then haven't been asked about the others, and we can't tell which did when.
 */
const keysAlwaysOffered = [
  "useStabilityRules",
  "stabilityAbility",
  "useSanityRules",
  "sanityAbility",
  "sanityCapAbility",
  "sanityCapBase",
  "useStabilityStates",
  "stabilityStates",
  "useBonds",
  "bondRebuildSpendCategory",
  "useTrauma",
  "traumaTypes",
] as const satisfies readonly (typeof sanityAndStabilityKeys)[number][];

/** The settings we know we've already asked this world's GM about, here. */
export const getTrailOfCthulhuKeysAsked = (): readonly string[] =>
  settings.offeredTrailOfCthulhuRules.get() &&
  settings.systemPreset.get() === "pathOfCthulhuPreset"
    ? keysAlwaysOffered
    : [];
