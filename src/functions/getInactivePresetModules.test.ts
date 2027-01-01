import { beforeEach, describe, expect, it } from "vitest";

import { getInactivePresetModules } from "./getInactivePresetModules";

const flags = { investigator: { hasPresets: true } };
const system = (id: string, compatibility = {}) => ({
  relationships: { systems: new Set([{ id, compatibility }]) },
});

const setModules = (modules: Record<string, object>) => {
  Object.assign(game, {
    modules: new Map(
      Object.entries(modules).map(([id, module]) => [
        id,
        { id, title: id, active: false, unavailable: false, ...module },
      ]),
    ),
  });
};

const find = () => getInactivePresetModules().map(({ id }) => id);

describe("getInactivePresetModules", () => {
  beforeEach(() => {
    class TestGame {}
    Object.assign(globalThis, {
      foundry: {
        Game: TestGame,
        packages: {
          Module: {
            testDependencyCompatibility: ({ minimum = 0 }) => minimum <= 10,
          },
        },
      },
      game: Object.assign(new TestGame(), { system: {} }),
    });
  });

  it("finds modules which say they have presets, by title", () => {
    setModules({
      b: { flags },
      a: { flags, ...system("investigator") },
      other: {},
      odd: { flags: { investigator: null } },
    });
    expect(find()).toEqual(["a", "b"]);
  });

  it("finds those from before there was a flag", () => {
    setModules({ "trail-of-cthulhu-2e": { flags: {} } });
    expect(find()).toEqual(["trail-of-cthulhu-2e"]);
  });

  it("leaves out those which are on, or can't be turned on", () => {
    const requires = (id: string, compatibility = {}) => ({
      relationships: {
        requires: new Set([{ id, type: "module", compatibility }]),
      },
    });
    setModules({
      needsMissing: { flags, ...requires("gone") },
      needsNewerModule: { flags, ...requires("on", { minimum: 11 }) },
      on: { flags, active: true },
      unavailable: { flags, unavailable: true },
      otherSystem: { flags, ...system("dnd5e") },
      needsNewer: { flags, ...system("investigator", { minimum: 11 }) },
    });
    expect(find()).toEqual([]);
  });
});
