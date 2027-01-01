import Case from "case";
import { describe, expect, it } from "vitest";

import en from "../../../public/lang/en.json";
import enMoribundWorld from "../../../public/lang/moribundWorld/en.json";
import { customSystem } from "../../constants";
import { defaultSettings, pathOfCthulhuPreset } from "../../presets";
import { makePresetBaseline } from "../../settings/presetBaseline";
import { resolvePresetSettings } from "../../settings/resolvePresetSettings";
import type { SettingsDict } from "../../settings/settings";
import {
  compareWithPreset,
  getChangedFields,
  getStatusUnder,
} from "./compareWithPreset";
import {
  abilitySettings,
  actorSettings,
  combatSettings,
  coreSettings,
} from "./directions";
import { combatAbilities, combatOptions } from "./Combat/directions";
import { settingPages } from "./settingPages";

const presetId = "pathOfCthulhuPreset";
const presets = { [presetId]: pathOfCthulhuPreset };

// (only the settings which matter here)
const applied = {
  ...resolvePresetSettings(pathOfCthulhuPreset),
  systemPreset: presetId,
  presetBaseline: makePresetBaseline(presetId, pathOfCthulhuPreset),
  customThemePath: "",
  debugTranslations: false,
} as unknown as SettingsDict;

describe("compareWithPreset", () => {
  it("finds nothing when a preset's just been applied", () => {
    const comparison = compareWithPreset(applied, applied, presets);
    expect(getChangedFields(comparison)).toEqual([]);
  });

  it("tells modified from unsaved, and unsaved wins", () => {
    const saved = {
      ...applied,
      useBoost: !applied.useBoost,
      useMastery: !applied.useMastery,
      combatAbilities: [...applied.combatAbilities, "Shouting"],
    };
    const draft = { ...saved, useMastery: applied.useMastery };
    const comparison = compareWithPreset(draft, saved, presets);
    expect(getChangedFields(comparison)).toEqual([
      { setting: "useBoost", status: "modified" },
      { setting: "useMastery", status: "unsaved" },
      { setting: "combatAbilities", status: "modified" },
    ]);
    expect(getStatusUnder(comparison, abilitySettings)).toBe("unsaved");
    expect(getStatusUnder(comparison, combatSettings)).toBe("modified");
    expect(getStatusUnder(comparison, combatAbilities)).toBe("modified");
    expect(getStatusUnder(comparison, combatOptions)).toBeUndefined();
    expect(getStatusUnder(comparison, actorSettings)).toBeUndefined();
  });

  it("minds the order of combat abilities, as the first is the default", () => {
    const saved = {
      ...applied,
      combatAbilities: [...applied.combatAbilities].reverse(),
    };
    expect(getChangedFields(compareWithPreset(saved, saved, presets))).toEqual([
      { setting: "combatAbilities", status: "modified" },
    ]);
  });

  it("leaves out what isn't valid in a module's preset", () => {
    const broken = {
      ...pathOfCthulhuPreset,
      zeroRatedTests: null,
      useBoost: "yes",
    } as unknown as typeof pathOfCthulhuPreset;
    const saved = { ...applied, useMastery: !applied.useMastery };
    const comparison = compareWithPreset(saved, saved, {
      [presetId]: broken,
    });
    expect(comparison.preset).not.toHaveProperty("zeroRatedTests");
    expect(comparison.preset).not.toHaveProperty("useBoost");
    expect(getChangedFields(comparison)).toEqual([
      { setting: "useMastery", status: "modified" },
    ]);
  });

  it("doesn't mind the order of a selection", () => {
    const havenExcludedAbilities = ["Health", "Magic"];
    const other = { ...pathOfCthulhuPreset, havenExcludedAbilities };
    const saved = {
      ...applied,
      havenExcludedAbilities: [...havenExcludedAbilities].reverse(),
    };
    expect(
      getChangedFields(compareWithPreset(saved, saved, { [presetId]: other })),
    ).toEqual([]);
  });

  it("counts both automatic fire settings as one", () => {
    const saved = {
      ...applied,
      useLethalityAndAutofire: true,
      useMarginAutofire: true,
    };
    const before = {
      ...applied,
      useLethalityAndAutofire: false,
      useMarginAutofire: false,
    };
    expect(getChangedFields(compareWithPreset(saved, before, presets))).toEqual(
      [{ setting: "useLethalityAndAutofire", status: "unsaved" }],
    );
  });

  it.each([customSystem, "aModuleThatIsOff", "toString"])(
    "can't say what's modified without the preset (%s)",
    (systemPreset) => {
      const saved = { ...applied, systemPreset, useBoost: !applied.useBoost };
      const comparison = compareWithPreset(saved, saved, presets);
      expect(comparison.preset).toBeNull();
      expect(getChangedFields(comparison)).toEqual([]);
    },
  );

  it("compares with the preset that's been picked, before it's saved", () => {
    const other = { ...pathOfCthulhuPreset, useBoost: !applied.useBoost };
    const draft = {
      ...applied,
      ...resolvePresetSettings(other),
      systemPreset: "other",
    } as SettingsDict;
    const comparison = compareWithPreset(draft, applied, { ...presets, other });
    expect(getStatusUnder(comparison, coreSettings)).toBe("unsaved");
    expect(comparison.preset).toMatchObject({ useBoost: !applied.useBoost });
  });
});

describe("settingPages", () => {
  it("has every setting a preset controls", () => {
    const { schemaVersion, displayName, ...controlled } = defaultSettings;
    expect(Object.keys(settingPages)).toEqual(
      expect.arrayContaining(Object.keys(controlled)),
    );
  });

  it.each(Object.entries(settingPages))(
    "has a label for %s",
    (_, { label }) => {
      expect({ ...en, ...enMoribundWorld }).toHaveProperty([
        `investigator.${Case.pascal(label)}`,
      ]);
    },
  );
});
