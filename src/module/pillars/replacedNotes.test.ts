import { expect, it } from "vitest";

import { isNotesFieldReplaced } from "./replacedNotes";

const off = { pillarsOn: false, sourcesOn: false, disordersOn: false };
const on = { pillarsOn: true, sourcesOn: true, disordersOn: true };

it.each([
  ["Pillars of Sanity", "pillarsOn"],
  [" pillars of sanity ", "pillarsOn"],
  ["Sources of Stability", "sourcesOn"],
  ["Disorders", "disordersOn"],
] as const)("%j is replaced when %s", (name, key) => {
  expect(isNotesFieldReplaced(name, { ...off, [key]: true })).toBe(true);
  expect(isNotesFieldReplaced(name, { ...on, [key]: false })).toBe(false);
});

it("leaves other notes alone", () => {
  expect(isNotesFieldReplaced("Notes", on)).toBe(false);
});
