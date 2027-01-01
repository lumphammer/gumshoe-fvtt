import { systemId } from "../constants";
import { assertGame } from "./isGame";

/**
 * Modules which install presets, from before there was a flag for it (see
 * `hasPresets` in the types package's README).
 */
const unflaggedPresetModuleIds = [
  "swords-of-the-serpentine",
  "toc-2e-quickstart",
  "trail-of-cthulhu-2e",
];

const hasPresets = (module: foundry.packages.Module) => {
  // it's whatever they've put in their manifest
  const flags = module.flags as Record<string, any> | undefined;
  return (
    flags?.[systemId]?.hasPresets === true ||
    unflaggedPresetModuleIds.includes(module.id)
  );
};

/** Whether it could be turned on, as far as Foundry and our versions go. */
const isUsable = (module: foundry.packages.Module) => {
  assertGame(game);
  if (module.unavailable) return false;
  const { Module } = foundry.packages;
  const hasRequirements = Array.from(module.relationships?.requires ?? [])
    .filter(({ type }) => type === "module")
    .every(({ id, compatibility }) => {
      const required = game.modules.get(id ?? "");
      return (
        required !== undefined &&
        Module.testDependencyCompatibility(compatibility, required)
      );
    });
  if (!hasRequirements) return false;
  const systems = Array.from(module.relationships?.systems ?? []);
  if (systems.length === 0) return true;
  const us = systems.find(({ id }) => id === systemId);
  return (
    us !== undefined &&
    Module.testDependencyCompatibility(us.compatibility, game.system)
  );
};

/**
 * The titles of modules which have presets, but aren't turned on. Presets are
 * installed by a module's code, which isn't loaded until it is, so this goes
 * by their manifests. In a new world, that's all of them.
 */
export const getInactivePresetModules = () => {
  assertGame(game);
  return Array.from(game.modules.values())
    .filter(
      (module) => !module.active && hasPresets(module) && isUsable(module),
    )
    .map(({ id, title }) => ({ id, title }))
    .sort((a, b) => a.title.localeCompare(b.title));
};
