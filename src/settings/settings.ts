import type {
  AbilityCategory,
  AbilityLayout,
  InitiativeOrder,
  PresetV1,
} from "@lumphammer/investigator-fvtt-types";
import { z } from "zod";

import type { DocumentMemoryCollection } from "../components/journalEditorSheet/documentMemory";
import * as c from "../constants";
import { mapValues } from "../functions/utilities";
import type { MigrationFlags } from "../migrations/types";
import { defaultSettings } from "../presets";
import { runtimeConfig } from "../runtime";
import type { Theme } from "../themes/theme";
import type { Mandatory } from "../types";
import {
  createSetting,
  createSettingArrayOfString,
  createSettingBoolean,
  createSettingString,
} from "./createSettings";
import {
  normalizeAbilityCategories,
  readStoredAbilityCategories,
} from "./abilityCategories";
import { abilityCategoriesValidator } from "./validators/abilityCategoriesValidator";
import type { SettingsHistoryEntry } from "./settingsHistory";
import type { StoredPresetBaseline } from "./presetBaseline";
import { calledShotLocationsValidator } from "./validators/calledShotsValidator";
import { initiativeOrderValidator } from "./validators/initiativeOrderValidator";
import { abilityLayoutValidator } from "./validators/abilityLayoutValidator";
import { cardCategoriesValidator } from "./validators/cardCategoriesValidator";
import { equipmentCategoriesValidator } from "./validators/equipmentCategoriesValidator";
import { personalDetailsValidator } from "./validators/personalDetailsValidator";
import {
  stabilityStatesValidator,
  revelationLossesValidator,
  traumaTypesValidator,
} from "./validators/stabilityValidators";
import { statsValidator } from "./validators/statsValidator";
import { zeroRatedRulesValidator } from "./validators/zeroRatedValidator";

export const settings = {
  combatAbilities: createSettingArrayOfString({
    key: "combatAbilities",
    name: "Combat abilities",
    default: defaultSettings.combatAbilities,
  }),
  customThemePath: createSettingString({
    key: "customThemePath",
    name: "Custom theme path",
    default: c.defaultCustomThemePath,
    exportable: false as const,
  }),
  debugTranslations: createSettingBoolean({
    key: "debugTranslations",
    name: "Debug translations?",
    default: false,
    exportable: false,
  }),
  defaultThemeName: createSettingString({
    key: "defaultThemeName",
    name: "Default sheet theme",
    default: defaultSettings.defaultThemeName,
    choices: mapValues(
      (theme: Theme) => theme.displayName,
      runtimeConfig.themes,
    ),
  }),
  generalAbilityCategories: createSetting<AbilityCategory[]>()(
    Array,
    abilityCategoriesValidator,
  )({
    key: "generalAbilityCategories",
    name: "General ability categories",
    default: normalizeAbilityCategories(
      defaultSettings.generalAbilityCategories,
    ),
    normalize: readStoredAbilityCategories,
  }),
  genericOccupation: createSettingString({
    key: "genericOccupation",
    name: "Generic occupation",
    default: defaultSettings.genericOccupation,
  }),
  investigativeAbilityCategories: createSetting<AbilityCategory[]>()(
    Array,
    abilityCategoriesValidator,
  )({
    key: "investigativeAbilityCategories",
    name: "Investigative ability categories",
    default: normalizeAbilityCategories(
      defaultSettings.investigativeAbilityCategories,
    ),
    normalize: readStoredAbilityCategories,
  }),
  longNotes: createSettingArrayOfString({
    key: "longNotes",
    name: "Long Notes",
    default: defaultSettings.longNotes,
  }),
  mwHiddenShortNotes: createSettingArrayOfString({
    key: "mwHiddenShortNotes",
    name: "Hidden short notes",
    default: [],
  }),
  mwUseAlternativeItemTypes: createSettingBoolean({
    key: "mwUseAlternativeItemTypes",
    name: "Use alternative item types",
    default: false,
  }),
  newNPCPacks: createSettingArrayOfString({
    key: "newNPCPacks",
    name: "Compendium packs for new NPCs",
    default: defaultSettings.newNPCPacks,
    onChange: (newPacks: string[]) => {
      Hooks.call(c.newNPCPacksUpdated, newPacks);
    },
  }),
  newPCPacks: createSettingArrayOfString({
    key: "newPCPacks",
    name: "Compendium packs for new PCs",
    default: defaultSettings.newPCPacks,
    onChange: (newPacks: string[]) => {
      Hooks.call(c.newPCPacksUpdated, newPacks);
    },
  }),
  occupationLabel: createSettingString({
    key: "occupationLabel",
    name: 'What do we call "Occupation"?',
    default: defaultSettings.occupationLabel,
  }),
  /**
   * @deprecated
   * Use personalDetails instead
   */
  shortNotes: createSettingArrayOfString({
    key: "shortNotes",
    name: "Short Notes",
    default: [""],
    exportable: false,
  }),
  showEmptyInvestigativeCategories: createSettingBoolean({
    key: "showEmptyInvestigativeCategories",
    name: "Show empty investigative categories?",
    default: defaultSettings.showEmptyInvestigativeCategories,
  }),
  investigativeAbilityLayout: createSetting<AbilityLayout>()(
    String,
    abilityLayoutValidator,
  )({
    key: "investigativeAbilityLayout",
    name: "Show investigative abilities as",
    default: defaultSettings.investigativeAbilityLayout,
  }),
  generalAbilityLayout: createSetting<AbilityLayout>()(
    String,
    abilityLayoutValidator,
  )({
    key: "generalAbilityLayout",
    name: "Show general abilities as",
    default: defaultSettings.generalAbilityLayout,
  }),
  systemMigrationVersion: createSettingString({
    key: "systemMigrationVersion",
    name: "System migration version",
    default: c.defaultMigratedSystemVersion,
    exportable: false,
    managedBySettingsForm: false,
  }),
  systemPreset: createSettingString({
    key: "systemPreset",
    name: "System preset",
    default: "pathOfCthulhuPreset",
  }),
  /**
   * The preset's values when it was last applied. The settings window saves
   * it if they've chosen a preset, and otherwise leaves it alone, in case
   * it's changed since the window opened.
   */
  presetBaseline: createSetting<StoredPresetBaseline | null>()(Object)({
    key: "presetBaseline",
    name: "Preset baseline",
    default: null,
    exportable: false,
  }),
  /**
   * Whether this is a new world whose GM hasn't chosen a preset (or to keep
   * the one it started with). Saved like `presetBaseline`.
   */
  awaitingPresetChoice: createSettingBoolean({
    key: "awaitingPresetChoice",
    name: "Waiting for the GM to choose a preset?",
    default: false,
    exportable: false,
  }),
  useBoost: createSettingBoolean({
    key: "useBoost",
    name: "Use Boost",
    default: defaultSettings.useBoost,
  }),
  useExhaustion: createSettingBoolean({
    key: "useExhaustion",
    name: "Use the Exhausted condition?",
    default: defaultSettings.useExhaustion,
  }),
  useHurtPenalties: createSettingBoolean({
    key: "useHurtPenalties",
    name: "Does being Hurt affect tests and spends?",
    default: defaultSettings.useHurtPenalties,
  }),
  havenRefreshCount: createSetting<number>()(
    Number,
    z.number().int().nonnegative(),
  )({
    key: "havenRefreshCount",
    name: "How many General abilities can be refreshed in a safe haven?",
    default: defaultSettings.havenRefreshCount,
  }),
  havenExcludedAbilities: createSettingArrayOfString({
    key: "havenExcludedAbilities",
    name: "Abilities which can't be refreshed in a safe haven",
    default: defaultSettings.havenExcludedAbilities,
  }),
  useSurprise: createSettingBoolean({
    key: "useSurprise",
    name: "Use the Surprised status?",
    default: defaultSettings.useSurprise,
  }),
  surpriseLowersHitThreshold: createSettingBoolean({
    key: "surpriseLowersHitThreshold",
    name: "Are surprised targets easier to hit?",
    default: defaultSettings.surpriseLowersHitThreshold,
  }),
  useDarkness: createSettingBoolean({
    key: "useDarkness",
    name: "Does darkness affect Hit Thresholds?",
    default: defaultSettings.useDarkness,
  }),
  useMastery: createSettingBoolean({
    key: "useMastery",
    name: "Can PCs buy an extra die with a rating of 8+ (Mastery)?",
    default: defaultSettings.useMastery,
  }),
  useConsciousnessTests: createSettingBoolean({
    key: "useConsciousnessTests",
    name: "Use consciousness tests?",
    default: defaultSettings.useConsciousnessTests,
  }),
  zeroRatedTests: createSetting<Mandatory<PresetV1["zeroRatedTests"]>>()(
    Object,
    zeroRatedRulesValidator,
  )({
    key: "zeroRatedTests",
    name: "Tests with zero-rated abilities",
    default: defaultSettings.zeroRatedTests,
  }),
  zeroRatedAttacks: createSetting<Mandatory<PresetV1["zeroRatedAttacks"]>>()(
    Object,
    zeroRatedRulesValidator,
  )({
    key: "zeroRatedAttacks",
    name: "Attacks with zero-rated abilities",
    default: defaultSettings.zeroRatedAttacks,
  }),
  hideTestDifficulty: createSettingBoolean({
    key: "hideTestDifficulty",
    name: "Hide test Difficulty",
    default: defaultSettings.hideTestDifficulty,
  }),
  // null (ask the GM) survives: Foundry doesn't cast null
  defaultTestDifficulty: createSetting<number | null>()(
    Number,
    z.number().int().nullable(),
  )({
    key: "defaultTestDifficulty",
    name: "Default test Difficulty",
    default: defaultSettings.defaultTestDifficulty,
  }),
  useMwInjuryStatus: createSettingBoolean({
    key: "useMwInjuryStatus",
    name: "Use injury status",
    default: false,
  }),
  useMwStyleAbilities: createSettingBoolean({
    key: "useMwStyleAbilities",
    name: "Use Moribund World-style abilities",
    default: false,
  }),
  useNpcCombatBonuses: createSettingBoolean({
    key: "useNpcCombatBonuses",
    name: "Use NPC Combat Bonuses?",
    default: defaultSettings.useNpcCombatBonuses,
  }),
  useTurnPassingInitiative: createSettingBoolean({
    key: "useTurnPassingInitiative",
    name: "Use turn-passing initiative?",
    default: defaultSettings.useTurnPassingInitiative,
  }),
  initiativeOrder: createSetting<InitiativeOrder>()(
    String,
    initiativeOrderValidator,
  )({
    key: "initiativeOrder",
    name: "Calculate initiative by",
    default: defaultSettings.initiativeOrder,
  }),
  npcsDieBelowZero: createSettingBoolean({
    key: "npcsDieBelowZero",
    name: "Do NPCs die below 0 Health?",
    default: defaultSettings.npcsDieBelowZero,
  }),
  hitThresholdAbility: createSettingString({
    key: "hitThresholdAbility",
    name: "Ability which raises Hit Threshold at a rating of 8",
    default: defaultSettings.hitThresholdAbility,
  }),
  useDamageApplication: createSettingBoolean({
    key: "useDamageApplication",
    name: "Use damage application?",
    default: defaultSettings.useDamageApplication,
  }),
  useGunfireOnHumans: createSettingBoolean({
    key: "useGunfireOnHumans",
    name: "Use gunfire on humans?",
    default: defaultSettings.useGunfireOnHumans,
  }),
  useCriticalHits: createSettingBoolean({
    key: "useCriticalHits",
    name: "Use critical hits?",
    default: defaultSettings.useCriticalHits,
  }),
  useLethalityAndAutofire: createSettingBoolean({
    key: "useLethalityAndAutofire",
    name: "Use Lethality and autofire?",
    default: defaultSettings.useLethalityAndAutofire,
  }),
  useShotDryAndJams: createSettingBoolean({
    key: "useShotDryAndJams",
    name: "Use Shot Dry and jams?",
    default: defaultSettings.useShotDryAndJams,
  }),
  useExtendedRange: createSettingBoolean({
    key: "useExtendedRange",
    name: "Use Extended Range and range spends?",
    default: defaultSettings.useExtendedRange,
  }),
  useWalkingFire: createSettingBoolean({
    key: "useWalkingFire",
    name: "Use walking fire?",
    default: defaultSettings.useWalkingFire,
  }),
  useWoundStatusEffects: createSettingBoolean({
    key: "useWoundStatusEffects",
    name: "Apply wound status effects?",
    default: defaultSettings.useWoundStatusEffects,
  }),
  useMarginAutofire: createSettingBoolean({
    key: "useMarginAutofire",
    name: "Use automatic fire with extra damage by margin?",
    default: defaultSettings.useMarginAutofire,
  }),
  useStayDown: createSettingBoolean({
    key: "useStayDown",
    name: "Use “…And Stay Down!”?",
    default: defaultSettings.useStayDown,
  }),
  useEmptyGuns: createSettingBoolean({
    key: "useEmptyGuns",
    name: "Do guns run out on a roll of 1, instead of counting ammo?",
    default: defaultSettings.useEmptyGuns,
  }),
  useTwoPistols: createSettingBoolean({
    key: "useTwoPistols",
    name: "Can two pistols be fired at once?",
    default: defaultSettings.useTwoPistols,
  }),
  useKillingFever: createSettingBoolean({
    key: "useKillingFever",
    name: "Use A Killing Fever?",
    default: defaultSettings.useKillingFever,
  }),
  clearJamAbility: createSettingString({
    key: "clearJamAbility",
    name: "Ability which clears jams",
    default: defaultSettings.clearJamAbility,
  }),
  useCalledShots: createSettingBoolean({
    key: "useCalledShots",
    name: "Use called shots?",
    default: defaultSettings.useCalledShots,
  }),
  unarmedAbility: createSettingString({
    key: "unarmedAbility",
    name: "Ability for unarmed attacks",
    default: defaultSettings.unarmedAbility,
  }),
  calledShotLocations: createSetting<
    Mandatory<PresetV1["calledShotLocations"]>
  >()(
    Array,
    calledShotLocationsValidator,
  )({
    key: "calledShotLocations",
    name: "Called shot locations",
    default: defaultSettings.calledShotLocations,
  }),
  walkingFireSpendAbilities: createSettingArrayOfString({
    key: "walkingFireSpendAbilities",
    name: "Walking fire spend abilities",
    default: defaultSettings.walkingFireSpendAbilities,
  }),
  fullAutoSpendAbilities: createSettingArrayOfString({
    key: "fullAutoSpendAbilities",
    name: "Full-auto spend abilities",
    default: defaultSettings.fullAutoSpendAbilities,
  }),

  // ///////////////////////////////////////////////////////////////////////////
  // object settings
  personalDetails: createSetting<Mandatory<PresetV1["personalDetails"]>>()(
    Object,
    personalDetailsValidator,
  )({
    key: "personalDetails",
    name: "Personal details",
    default: defaultSettings.personalDetails,
  }),

  pcStats: createSetting<PresetV1["pcStats"]>()(Object, statsValidator)({
    key: "pcStats",
    name: "What stats should PCs have?",
    default: defaultSettings.pcStats,
  }),

  npcStats: createSetting<PresetV1["npcStats"]>()(Object, statsValidator)({
    key: "npcStats",
    name: "What stats should NPCs have?",
    default: defaultSettings.npcStats,
  }),

  equipmentCategories: createSetting<
    Mandatory<PresetV1["equipmentCategories"]>
  >()(
    Object,
    equipmentCategoriesValidator,
  )({
    key: "equipmentCategories",
    name: "Equipment categories",
    default: defaultSettings.equipmentCategories,
  }),

  migrationFlags: createSetting<MigrationFlags>()(Object)({
    key: "migrationFlags",
    name: "Migration flags",
    default: {
      actor: {},
      item: {},
      compendium: {},
      journal: {},
      macro: {},
      scene: {},
      rollTable: {},
      playlist: {},
      world: {},
    },
    exportable: false,
    managedBySettingsForm: false,
  }),

  /**
   * How many times a migration run has failed since the last successful one.
   * Once this hits `maximumAutomaticMigrationAttempts` we stop retrying on
   * startup and wait for the GM to ask for a retry from the settings dialog.
   *
   * Note this counts runs, not individual migrations: while it is exhausted,
   * migrations added by a later system version also wait for that manual
   * retry, which is deliberate - replaying a newer migration on top of a world
   * an older one failed to migrate is not safe.
   */
  migrationAttempts: createSetting<number>()(Number)({
    key: "migrationAttempts",
    name: "Migration attempts",
    default: 0,
    exportable: false,
    managedBySettingsForm: false,
  }),

  /** The error from the most recent failed migration run, for the GM to see. */
  migrationLastError: createSettingString({
    key: "migrationLastError",
    name: "Last migration error",
    default: "",
    exportable: false,
    managedBySettingsForm: false,
  }),

  firstRun: createSettingBoolean({
    key: "firstRun",
    name: "First run?",
    default: true,
    exportable: false,
    managedBySettingsForm: false,
  }),

  /**
   * Whether the page for setting up a new world is in the settings menu: from
   * the first run, until the GM says they're done with it.
   */
  showNewWorldPage: createSettingBoolean({
    key: "showNewWorldPage",
    name: "Show the page for setting up a new world?",
    default: false,
    exportable: false,
    managedBySettingsForm: false,
  }),

  /**
   * Whether an older version asked this world's GM about the Trail of Cthulhu
   * preset's Stability and Sanity rules (see `getTrailOfCthulhuKeysAsked`).
   */
  offeredTrailOfCthulhuRules: createSettingBoolean({
    key: "offeredTrailOfCthulhuRules",
    name: "Offered Trail of Cthulhu rules?",
    default: false,
    exportable: false,
    managedBySettingsForm: false,
  }),

  /**
   * Each time our settings have been saved, oldest first (see
   * `recordSettingsChange`).
   */
  settingsHistory: createSetting<SettingsHistoryEntry[]>()(Array)({
    key: "settingsHistory",
    name: "Settings history",
    default: [],
    exportable: false,
    managedBySettingsForm: false,
  }),

  journalMemories: createSetting<DocumentMemoryCollection>()(Object)({
    key: c.journalMemories,
    name: "Journal memories",
    default: {},
    exportable: false,
    managedBySettingsForm: false,
  }),

  useStabilityRules: createSettingBoolean({
    key: "useStabilityRules",
    name: "Use Stability rules?",
    default: defaultSettings.useStabilityRules,
  }),
  stabilityAbility: createSettingString({
    key: "stabilityAbility",
    name: "Name of Stability ability",
    default: defaultSettings.stabilityAbility,
  }),
  useSanityRules: createSettingBoolean({
    key: "useSanityRules",
    name: "Use Sanity rules?",
    default: defaultSettings.useSanityRules,
  }),
  sanityAbility: createSettingString({
    key: "sanityAbility",
    name: "Name of Sanity ability",
    default: defaultSettings.sanityAbility,
  }),
  sanityCapAbility: createSettingString({
    key: "sanityCapAbility",
    name: "Sanity rating capped by",
    default: defaultSettings.sanityCapAbility,
  }),
  sanityCapBase: createSetting<number>()(Number, z.number())({
    key: "sanityCapBase",
    name: "Sanity cap before that",
    default: defaultSettings.sanityCapBase,
  }),
  useStabilityStates: createSettingBoolean({
    key: "useStabilityStates",
    name: "Use Stability states?",
    default: defaultSettings.useStabilityStates,
  }),
  stabilityStates: createSetting<Mandatory<PresetV1["stabilityStates"]>>()(
    Object,
    stabilityStatesValidator,
  )({
    key: "stabilityStates",
    name: "Stability states",
    default: defaultSettings.stabilityStates,
  }),
  useBonds: createSettingBoolean({
    key: "useBonds",
    name: "Use Bonds?",
    default: defaultSettings.useBonds,
  }),
  bondRebuildSpendCategory: createSettingString({
    key: "bondRebuildSpendCategory",
    name: "Category spent when rebuilding Bonds",
    default: defaultSettings.bondRebuildSpendCategory,
  }),
  usePillarsOfSanity: createSettingBoolean({
    key: "usePillarsOfSanity",
    name: "Use Pillars of Sanity?",
    default: defaultSettings.usePillarsOfSanity,
  }),
  pillarLossStat: createSettingString({
    key: "pillarLossStat",
    name: "Stat raised for each Pillar lost",
    default: defaultSettings.pillarLossStat,
  }),
  useRevelationLosses: createSettingBoolean({
    key: "useRevelationLosses",
    name: "Does using the ability which caps Sanity cost points?",
    default: defaultSettings.useRevelationLosses,
  }),
  revelationLosses: createSetting<Mandatory<PresetV1["revelationLosses"]>>()(
    Array,
    revelationLossesValidator,
  )({
    key: "revelationLosses",
    name: "What revelations cost",
    default: defaultSettings.revelationLosses,
  }),
  useSourcesOfStability: createSettingBoolean({
    key: "useSourcesOfStability",
    name: "Use Sources of Stability?",
    default: defaultSettings.useSourcesOfStability,
  }),
  stabilityPerSource: createSetting<number>()(Number, z.number())({
    key: "stabilityPerSource",
    name: "Stability rating points for each Source",
    default: defaultSettings.stabilityPerSource,
  }),
  useSourceTests: createSettingBoolean({
    key: "useSourceTests",
    name: "Regain Stability by testing it with a Source?",
    default: defaultSettings.useSourceTests,
  }),
  sourceTestSpendCategory: createSettingString({
    key: "sourceTestSpendCategory",
    name: "Category spent on tests with Sources",
    default: defaultSettings.sourceTestSpendCategory,
  }),
  useDisorders: createSettingBoolean({
    key: "useDisorders",
    name: "Use disorders?",
    default: defaultSettings.useDisorders,
  }),
  disordersName: createSettingString({
    key: "disordersName",
    name: "What disorders are called",
    default: defaultSettings.disordersName,
  }),
  useTrauma: createSettingBoolean({
    key: "useTrauma",
    name: "Use trauma?",
    default: defaultSettings.useTrauma,
  }),
  traumaTypes: createSetting<Mandatory<PresetV1["traumaTypes"]>>()(
    Array,
    traumaTypesValidator,
  )({
    key: "traumaTypes",
    name: "Trauma types",
    default: defaultSettings.traumaTypes,
  }),
  useNetworkContacts: createSettingBoolean({
    key: "useNetworkContacts",
    name: "Use Network contacts?",
    default: defaultSettings.useNetworkContacts,
  }),
  networkAbility: createSettingString({
    key: "networkAbility",
    name: "Name of Network ability",
    default: defaultSettings.networkAbility,
  }),

  useCards: createSettingBoolean({
    key: "useCards",
    name: "Use cards?",
    default: false,
  }),

  cardCategories: createSetting<Mandatory<PresetV1["cardCategories"]>>()(
    Object,
    cardCategoriesValidator,
  )({
    key: "cardCategories",
    name: "What stats should PCs have?",
    default: defaultSettings.cardCategories,
  }),

  notifyItemAddedToActor: createSettingBoolean({
    key: "notifyItemAddedToActor",
    name: "Notify when an item is added to an actor",
    default: false,
  }),
};

// -----------------------------------------------------------------------------

export const getDefaultGeneralAbilityCategory = () => {
  const cat = settings.generalAbilityCategories.get()[0]?.name;
  if (!cat) {
    throw new Error("No general ability categories found in system settings");
  }
  return cat;
};

export const getDefaultInvestigativeAbilityCategory = () => {
  const cat = settings.investigativeAbilityCategories.get()[0]?.name;
  if (!cat) {
    throw new Error(
      "No investigative ability categories found in system settings",
    );
  }
  return cat;
};

export type SettingsDict = {
  [Property in keyof typeof settings]: ReturnType<
    (typeof settings)[Property]["get"]
  >;
};

export const getSettingsDict = () =>
  mapValues((x) => x.get(), settings) as SettingsDict;

const valObj = Object.fromEntries(
  Object.entries(settings)
    .filter(([_, setting]) => !!setting.validator && setting.exportable)
    .map(([key, setting]) => [key, setting.validator?.optional()]),
);

export const superValidator = z.object(valObj as any).strict();
