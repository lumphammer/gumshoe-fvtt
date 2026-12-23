// Notes fields which the Psyche tab replaces. Our presets have some for
// Pillars of Sanity and Sources of Stability, from before those were items,
// and characters may still have things written there. Pure: keep Foundry out
// of this file.

/**
 * Whether a notes field has been replaced: it's called what a section of the
 * Psyche tab is, and that section's on. A field that's been given another
 * name isn't, so the worst that happens is one too many.
 */
export function isNotesFieldReplaced(
  name: string,
  { pillarsOn, sourcesOn }: { pillarsOn: boolean; sourcesOn: boolean },
): boolean {
  switch (name.trim().toLowerCase()) {
    case "pillars of sanity":
      return pillarsOn;
    case "sources of stability":
      return sourcesOn;
    default:
      return false;
  }
}
