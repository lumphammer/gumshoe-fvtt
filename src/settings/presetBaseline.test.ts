import { describe, expect, it } from "vitest";

import {
  defaultSettings,
  fallOfDeltaGreenPreset,
  pathOfCthulhuPreset,
} from "../presets";
import {
  getImportedPresetBaseline,
  guessPresetBaseline,
  makePresetBaseline,
} from "./presetBaseline";

describe("makePresetBaseline", () => {
  it("has a value for every setting a preset controls, and nothing else", () => {
    const { presetId, values } = makePresetBaseline(
      "fodg",
      fallOfDeltaGreenPreset,
    );
    expect(presetId).toBe("fodg");
    expect(values.useLethalityAndAutofire).toBe(true);
    const { schemaVersion, displayName, ...controlled } = defaultSettings;
    expect(Object.keys(values).sort()).toEqual(Object.keys(controlled).sort());
  });
});

describe("guessPresetBaseline", () => {
  const guess = (undecided: string[]) =>
    guessPresetBaseline("toc", pathOfCthulhuPreset, defaultSettings, (key) =>
      undecided.includes(key),
    );

  it("takes decided settings to have come from the preset as it is", () => {
    expect(guess([])).toEqual(makePresetBaseline("toc", pathOfCthulhuPreset));
  });

  it("gives undecided settings their defaults", () => {
    expect(guess(["useTrauma"])).toEqual({
      presetId: "toc",
      values: {
        ...makePresetBaseline("toc", pathOfCthulhuPreset).values,
        useTrauma: false,
      },
    });
  });
});

describe("getImportedPresetBaseline", () => {
  const presets = { toc: pathOfCthulhuPreset, fodg: fallOfDeltaGreenPreset };
  const saved = { presetId: "toc", values: { useTrauma: false } };
  const draft = { presetId: "other", values: {} };
  const current = { saved, draft };

  it("leaves the draft's alone if the file doesn't name a preset", () => {
    expect(getImportedPresetBaseline(undefined, current, presets)).toBe(draft);
  });

  it("goes back to the world's if the file's for the same preset", () => {
    expect(getImportedPresetBaseline("toc", current, presets)).toBe(saved);
  });

  it("uses the file's preset as it is now", () => {
    expect(getImportedPresetBaseline("fodg", current, presets)).toEqual(
      makePresetBaseline("fodg", fallOfDeltaGreenPreset),
    );
  });

  it("has none if the file's preset isn't installed", () => {
    expect(getImportedPresetBaseline("nope", current, presets)).toBeNull();
  });
});
