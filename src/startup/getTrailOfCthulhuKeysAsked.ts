import type { PresetV1 } from "@lumphammer/investigator-fvtt-types";

import { settings } from "../settings/settings";

/**
 * 10.134 and 10.135 asked the GMs of Trail of Cthulhu worlds whether to turn on
 * Stability and Sanity rules. These are the ones it always asked about: 10.134
 * left some out, and we can't tell which version asked.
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
] as const satisfies readonly (keyof PresetV1)[];

/** The settings we know we've already asked this world's GM about, here. */
export const getTrailOfCthulhuKeysAsked = (): readonly string[] =>
  settings.offeredTrailOfCthulhuRules.get() &&
  settings.systemPreset.get() === "pathOfCthulhuPreset"
    ? keysAlwaysOffered
    : [];
