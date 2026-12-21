// How darkness changes Hit Thresholds (Trail of Cthulhu 2e, PG p. 97; Fall
// of DELTA GREEN, p. 084; Night's Black Agents). Pure functions: keep
// Foundry out of this file.

export const darknessValues = ["none", "night", "dark", "pitchBlack"] as const;

export type Darkness = (typeof darknessValues)[number];

export function isDarkness(x: unknown): x is Darkness {
  return (darknessValues as readonly unknown[]).includes(x);
}

/**
 * Added to a target's Hit Threshold when they're lit up: carrying a light,
 * or caught in the glow of one
 */
export const litUpHitThresholdModifier = -1;

/** At point blank, at close range, and any further */
const hitThresholdModifiers: Record<Darkness, readonly number[]> = {
  none: [0, 0, 0],
  night: [0, 0, 1],
  dark: [0, 1, 2],
  pitchBlack: [1, 2, 3],
};

/** `rangeName` is as an attack stores it, e.g. "close range" */
export function getDarknessHitThresholdModifier(
  darkness: Darkness,
  rangeName: string,
): number {
  const distance =
    rangeName === "point blank" ? 0 : rangeName === "close range" ? 1 : 2;
  return hitThresholdModifiers[darkness][distance];
}
