import type { Direction } from "@lumphammer/minirouter";

import type { SettingsDict } from "../../settings/settings";
import * as ability from "./Abilities/directions";
import * as actor from "./Actors/directions";
import * as combat from "./Combat/directions";
import {
  abilitySettings,
  actorSettings,
  cardsSettings,
  combatSettings,
  coreSettings,
  equipmentSettings,
  miscSettings,
  stabilitySettings,
} from "./directions";
import * as misc from "./Misc/directions";
import * as stability from "./Stability/directions";

/** Settings which aren't for the GM to change in the settings window */
type InternalSetting =
  | "awaitingPresetChoice"
  | "firstRun"
  | "journalMemories"
  | "migrationAttempts"
  | "migrationFlags"
  | "migrationLastError"
  | "offeredTrailOfCthulhuRules"
  | "presetBaseline"
  | "settingsHistory"
  | "shortNotes"
  | "showNewWorldPage"
  | "systemMigrationVersion";

export type PageSetting = Exclude<keyof SettingsDict, InternalSetting>;

export type SettingInfo = {
  /** the way to the page it's on, from the settings menu */
  page: readonly Direction[];
  /**
   * what it's called, to translate. It can use {Stability}, {Sanity} and
   * {AbilityName} (the one that caps Sanity)
   */
  label: string;
  /** a list (or an object) whose order doesn't matter */
  isUnordered?: true;
  /** the setting it shares a field with, which stands for both of them */
  sharesFieldWith?: PageSetting;
};

const core = [coreSettings];
const combatOptions = [combatSettings, combat.combatOptions];
const abilityOptions = [abilitySettings, ability.abilityOptions];
const dyingEarth = [miscSettings, misc.dyingEarthOptions];

/**
 * Where to find each setting, in the order the settings window has them. If
 * this doesn't compile, there's a new setting: say which page it's on, or that
 * it's internal.
 */
export const settingPages: Record<PageSetting, SettingInfo> = {
  systemPreset: { page: core, label: "System Preset" },
  defaultThemeName: { page: core, label: "Visual Theme" },

  occupationLabel: {
    page: [actorSettings, actor.pcOptions],
    label: "Occupation Label",
  },
  genericOccupation: {
    page: [actorSettings, actor.pcOptions],
    label: "Generic Occupation",
  },
  notifyItemAddedToActor: {
    page: [actorSettings, actor.pcOptions],
    label: "ItemAddedNotifications",
  },
  personalDetails: {
    page: [actorSettings, actor.personalDetails],
    label: "Personal details",
  },
  longNotes: {
    page: [actorSettings, actor.notesFields],
    label: "Notes Fields",
  },
  pcStats: { page: [actorSettings, actor.pcStats], label: "PC Stats" },
  npcStats: { page: [actorSettings, actor.npcStats], label: "NPC Stats" },

  investigativeAbilityLayout: {
    page: [abilitySettings, ability.investigativeAbilityCategories],
    label: "Show investigative abilities as",
  },
  investigativeAbilityCategories: {
    page: [abilitySettings, ability.investigativeAbilityCategories],
    label: "Investigative ability categories",
  },
  generalAbilityLayout: {
    page: [abilitySettings, ability.generalAbilityCategories],
    label: "Show general abilities as",
  },
  generalAbilityCategories: {
    page: [abilitySettings, ability.generalAbilityCategories],
    label: "General ability categories",
  },
  newPCPacks: {
    page: [abilitySettings, ability.pcAbilityPacks],
    label: "PC Ability compendiums",
    isUnordered: true,
  },
  newNPCPacks: {
    page: [abilitySettings, ability.npcAbilityPacks],
    label: "NPC Ability compendiums",
    isUnordered: true,
  },
  useBoost: { page: abilityOptions, label: "Can Abilities be Boosted?" },
  defaultTestDifficulty: { page: abilityOptions, label: "Default Difficulty" },
  hideTestDifficulty: {
    page: abilityOptions,
    label: "Hide the Difficulty from players when the GM sets it?",
  },
  useExhaustion: {
    page: abilityOptions,
    label: "Use the Exhausted condition?",
  },
  useHurtPenalties: {
    page: abilityOptions,
    label: "Does being Hurt affect tests and spends?",
  },
  useMastery: {
    page: abilityOptions,
    label: "Can PCs buy an extra die with a rating of 8+ (Mastery)?",
  },
  showEmptyInvestigativeCategories: {
    page: abilityOptions,
    label: "Show empty Investigative categories?",
  },
  zeroRatedTests: {
    page: [abilitySettings, ability.zeroRatedAbilities],
    label: "Zero-rated tests",
    isUnordered: true,
  },
  zeroRatedAttacks: {
    page: [abilitySettings, ability.zeroRatedAbilities],
    label: "Zero-rated attacks",
    isUnordered: true,
  },
  havenRefreshCount: {
    page: [abilitySettings, ability.safeHavens],
    label: "How many General abilities can be refreshed?",
  },
  havenExcludedAbilities: {
    page: [abilitySettings, ability.safeHavens],
    label: "HavenExcludedAbilities",
    isUnordered: true,
  },
  useNetworkContacts: {
    page: [abilitySettings, ability.networkContacts],
    label: "Use Network contacts?",
  },
  networkAbility: {
    page: [abilitySettings, ability.networkContacts],
    label: "Name of Network ability",
  },

  useNpcCombatBonuses: {
    page: combatOptions,
    label: "Use NPC Combat bonuses?",
  },
  useTurnPassingInitiative: {
    page: combatOptions,
    label: "Use turn-passing initiative?",
  },
  initiativeOrder: { page: combatOptions, label: "Calculate initiative by" },
  hitThresholdAbility: {
    page: combatOptions,
    label: "Ability which raises Hit Threshold at a rating of 8",
  },
  useExtendedRange: {
    page: combatOptions,
    label: "Use Extended Range and range spends?",
  },
  useEmptyGuns: {
    page: combatOptions,
    label: "Do guns run out on a roll of 1, instead of counting ammo?",
  },
  useTwoPistols: {
    page: combatOptions,
    label: "Can two pistols be fired at once?",
  },
  useSurprise: { page: combatOptions, label: "Use the Surprised status?" },
  useDamageApplication: {
    page: combatOptions,
    label: "Use damage application?",
  },
  surpriseLowersHitThreshold: {
    page: combatOptions,
    label: "Are surprised targets easier to hit?",
  },
  useDarkness: {
    page: combatOptions,
    label: "Does darkness affect Hit Thresholds?",
  },
  useGunfireOnHumans: { page: combatOptions, label: "Use gunfire on humans?" },
  useCriticalHits: { page: combatOptions, label: "Use critical hits?" },
  useLethalityAndAutofire: {
    page: combatOptions,
    label: "Automatic fire rules",
  },
  useMarginAutofire: {
    page: combatOptions,
    label: "Automatic fire rules",
    sharesFieldWith: "useLethalityAndAutofire",
  },
  clearJamAbility: { page: combatOptions, label: "Ability which clears jams" },
  useStayDown: { page: combatOptions, label: "UseStayDown" },
  useKillingFever: {
    page: combatOptions,
    label: "Use A Killing Fever (pay for combat options with Stability)?",
  },
  useShotDryAndJams: { page: combatOptions, label: "Use Shot Dry and jams?" },
  useWalkingFire: { page: combatOptions, label: "Use walking fire?" },
  npcsDieBelowZero: {
    page: combatOptions,
    label: "Do NPCs die below 0 Health?",
  },
  useConsciousnessTests: {
    page: combatOptions,
    label: "Use consciousness tests?",
  },
  useWoundStatusEffects: {
    page: combatOptions,
    label: "Apply wound status effects?",
  },
  combatAbilities: {
    page: [combatSettings, combat.combatAbilities],
    // (in order: the first is what new characters and weapons start with)
    label: "Combat abilities",
  },
  useCalledShots: {
    page: [combatSettings, combat.calledShots],
    label: "Use called shots?",
  },
  unarmedAbility: {
    page: [combatSettings, combat.calledShots],
    label: "Ability for unarmed attacks",
  },
  calledShotLocations: {
    page: [combatSettings, combat.calledShots],
    label: "Called shot locations",
  },
  fullAutoSpendAbilities: {
    page: [combatSettings, combat.fullAutoSpendAbilities],
    label: "Full-auto spend abilities",
    isUnordered: true,
  },
  walkingFireSpendAbilities: {
    page: [combatSettings, combat.walkingFireSpendAbilities],
    label: "Walking fire spend abilities",
    isUnordered: true,
  },

  equipmentCategories: {
    page: [equipmentSettings],
    label: "Equipment categories",
  },

  useCards: { page: [cardsSettings], label: "Use cards?" },
  cardCategories: { page: [cardsSettings], label: "Card categories" },

  useStabilityRules: { page: [stabilitySettings], label: "UseStabilityRules" },
  stabilityAbility: {
    page: [stabilitySettings],
    label: "NameOfStabilityAbility",
  },
  useSanityRules: { page: [stabilitySettings], label: "UseSanityRules" },
  sanityAbility: { page: [stabilitySettings], label: "NameOfSanityAbility" },
  sanityCapAbility: {
    page: [stabilitySettings],
    label: "SanityRatingCappedBy",
  },
  sanityCapBase: { page: [stabilitySettings], label: "BaseSanityCap" },
  useStabilityStates: {
    page: [stabilitySettings, stability.stabilityStates],
    label: "UseStabilityStates",
  },
  stabilityStates: {
    page: [stabilitySettings, stability.stabilityStates],
    label: "Stability states",
    isUnordered: true,
  },
  useBonds: {
    page: [stabilitySettings, stability.bondsSettings],
    label: "Use Bonds?",
  },
  bondRebuildSpendCategory: {
    page: [stabilitySettings, stability.bondsSettings],
    label: "Category spent when rebuilding Bonds",
  },
  usePillarsOfSanity: {
    page: [stabilitySettings, stability.pillarsSettings],
    label: "Use Pillars of Sanity?",
  },
  pillarLossStat: {
    page: [stabilitySettings, stability.pillarsSettings],
    label: "Stat raised for each Pillar lost",
  },
  useRevelationLosses: {
    page: [stabilitySettings, stability.revelationsSettings],
    label: "UseRevelationLosses",
  },
  revelationLosses: {
    page: [stabilitySettings, stability.revelationsSettings],
    label: "RevelationLosses",
  },
  useSourcesOfStability: {
    page: [stabilitySettings, stability.sourcesSettings],
    label: "Use Sources of Stability?",
  },
  stabilityPerSource: {
    page: [stabilitySettings, stability.sourcesSettings],
    label: "StabilityPerSource",
  },
  useSourceTests: {
    page: [stabilitySettings, stability.sourcesSettings],
    label: "UseSourceTests",
  },
  sourceTestSpendCategory: {
    page: [stabilitySettings, stability.sourcesSettings],
    label: "Category spent on the test",
  },
  useDisorders: {
    page: [stabilitySettings, stability.disordersSettings],
    label: "Use disorders?",
  },
  disordersName: {
    page: [stabilitySettings, stability.disordersSettings],
    label: "What to call them",
  },
  useTrauma: {
    page: [stabilitySettings, stability.traumaTypes],
    label: "Use trauma?",
  },
  traumaTypes: {
    page: [stabilitySettings, stability.traumaTypes],
    label: "Trauma types",
  },

  customThemePath: {
    page: [miscSettings, misc.customThemes],
    label: "Custom themes path",
  },
  useMwStyleAbilities: {
    page: dyingEarth,
    label: "Use Moribund World-style abilities",
  },
  mwUseAlternativeItemTypes: {
    page: dyingEarth,
    label: "Use alternative item types",
  },
  mwHiddenShortNotes: {
    page: dyingEarth,
    label: "Hidden short notes fields",
    isUnordered: true,
  },
  useMwInjuryStatus: { page: dyingEarth, label: "Use injury status" },
  debugTranslations: {
    page: [miscSettings, misc.developerOptions],
    label: "Debug translations?",
  },
};

export const pageSettings = Object.keys(settingPages) as PageSetting[];

/** The settings in a setting's field: itself, and any which share it. */
export const getFieldSettings = (setting: PageSetting): PageSetting[] =>
  pageSettings.filter(
    (other) =>
      other === setting || settingPages[other].sharesFieldWith === setting,
  );

/** One setting for each field: those which don't share another's. */
export const fieldSettings = pageSettings.filter(
  (setting) => settingPages[setting].sharesFieldWith === undefined,
);
