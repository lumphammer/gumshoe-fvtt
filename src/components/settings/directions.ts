import { createDirection } from "@lumphammer/minirouter";

export const choosePreset = createDirection("choosePreset");
export const settingsChanges = createDirection("settingsChanges");
export const settingsHistory = createDirection("settingsHistory");
// (by its id)
export const settingsHistoryEntry = createDirection<string>(
  "settingsHistoryEntry",
);
export const coreSettings = createDirection("coreSettings");
export const combatSettings = createDirection("combatSettings");
export const equipmentSettings = createDirection("equipmentSettings");
export const actorSettings = createDirection("actorSettings");
export const abilitySettings = createDirection("abilitySettings");
export const stabilitySettings = createDirection("stabilitySettings");
export const cardsSettings = createDirection("cardsSettings");
export const miscSettings = createDirection("miscSettings");
