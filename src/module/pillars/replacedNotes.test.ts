import { expect, it } from "vitest";

import { isNotesFieldReplaced } from "./replacedNotes";

it.each([
  ["Pillars of Sanity", true, false, true],
  [" pillars of sanity ", true, false, true],
  ["Pillars of Sanity", false, true, false],
  ["Sources of Stability", false, true, true],
  ["Sources of Stability", true, false, false],
  ["Notes", true, true, false],
])(
  "%j with Pillars %s and Sources %s: %s",
  (name, pillarsOn, sourcesOn, expected) => {
    expect(isNotesFieldReplaced(name, { pillarsOn, sourcesOn })).toBe(expected);
  },
);
