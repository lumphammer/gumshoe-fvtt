import type { PresetV1 } from "@lumphammer/investigator-fvtt-types";

import { npcPackName, packNames, systemId } from "./constants";

const abilityIconPath = (file: string) =>
  `systems/${systemId}/assets/icons/ability/${file}`;

const academicCategory = {
  name: "Academic",
  iconPath: abilityIconPath("open_book.svg"),
};
const interpersonalCategory = {
  name: "Interpersonal",
  iconPath: abilityIconPath("speech-bubble.svg"),
};
const technicalCategory = {
  name: "Technical",
  iconPath: abilityIconPath("hex_nut.svg"),
};
const psychicPowersCategory = {
  name: "Psychic Powers",
  iconPath: abilityIconPath("planchette.svg"),
};
const specialCategory = {
  name: "Special",
  iconPath: abilityIconPath("special.svg"),
};
const generalCategory = {
  name: "General",
  iconPath: abilityIconPath("fist.svg"),
};

/** Anyone can use any General ability, with no penalty (GUMSHOE SRD, p. 55) */
const forgivingZeroRated = {
  needsRating: false,
  difficultyModifier: 0,
  oneIsDamagingFailure: false,
  damageModifier: 0,
};

/**
 * You can't use a General ability you have no rating in (GUMSHOE SRD, p. 55),
 * which is most games' rule
 */
const unforgivingZeroRated = { ...forgivingZeroRated, needsRating: true };

/**
 * "Fighting Without Abilities": anyone can attack, but does -2 damage, and with
 * a firearm, a 1 hits yourself or an ally (Trail of Cthulhu, The Esoterrorists,
 * Fear Itself)
 */
const fightingWithoutAbilities = {
  ...forgivingZeroRated,
  oneIsDamagingFailure: true,
  damageModifier: -2,
};

/**
 * The value of every preset-controlled setting before any preset is applied.
 * It's each setting's registered default, so it's what a world reads for a
 * setting it has never stored, including one added after the world last
 * saved its settings. It's also the base layer under every preset.
 *
 * So changing a value here changes existing worlds. Settings added from now
 * on default to off (or neutral), and presets turn them on.
 */
export const defaultSettings: Required<PresetV1> = {
  schemaVersion: "v1",
  displayName: "Defaults",
  defaultThemeName: "tealTheme",
  investigativeAbilityCategories: [
    academicCategory,
    interpersonalCategory,
    technicalCategory,
  ],
  generalAbilityCategories: [generalCategory],
  combatAbilities: ["Scuffling", "Weapons", "Firearms", "Athletics"],
  occupationLabel: "Occupation",
  personalDetails: [{ name: "Drive", type: "item" }],
  longNotes: [
    "Notes, Contacts etc.",
    "Occupational Benefits",
    "Pillars of Sanity",
    "Sources of Stability",
  ],
  newPCPacks: [`${systemId}.${packNames.pathOfCthulhuAbilities}`],
  newNPCPacks: [`${systemId}.${npcPackName}`],
  useBoost: false,
  hideTestDifficulty: false,
  defaultTestDifficulty: null,
  useExhaustion: false,
  useHurtPenalties: false,
  useSurprise: false,
  surpriseLowersHitThreshold: false,
  useDarkness: false,
  useMastery: false,
  havenRefreshCount: 0,
  havenExcludedAbilities: ["Health", "Magic", "Sanity", "Stability"],
  useConsciousnessTests: false,
  zeroRatedTests: forgivingZeroRated,
  zeroRatedAttacks: forgivingZeroRated,
  useMwStyleAbilities: false,
  mwUseAlternativeItemTypes: false,
  useMwInjuryStatus: false,
  genericOccupation: "Investigator",
  mwHiddenShortNotes: [],
  showEmptyInvestigativeCategories: false,
  investigativeAbilityLayout: "grouped",
  generalAbilityLayout: "grouped",
  pcStats: {
    hitThreshold: {
      name: "Hit threshold",
      default: 3,
      placement: "combat",
    },
  },
  npcStats: {
    hitThreshold: {
      name: "Hit threshold",
      default: 3,
    },
    armor: {
      name: "Armor",
      default: 0,
    },
    alertness: {
      name: "Alertness",
      default: 0,
    },
    stealth: {
      name: "Stealth",
      default: 0,
    },
    stabilityLoss: {
      name: "Stability Loss",
      default: 0,
    },
  },
  useNpcCombatBonuses: false,
  useTurnPassingInitiative: false,
  initiativeOrder: "ratingThenPool",
  npcsDieBelowZero: false,
  hitThresholdAbility: "",
  // on everywhere: it only adds targets to attack cards, and nothing is
  // applied until someone asks
  useDamageApplication: true,
  useGunfireOnHumans: false,
  useCriticalHits: false,
  useCalledShots: false,
  // Night's Black Agents, p. 72
  calledShotLocations: [
    { name: "Torso", hitThreshold: 1, weaponDamage: 0, unarmedDamage: 0 },
    { name: "Gut", hitThreshold: 2, weaponDamage: 0, unarmedDamage: 0 },
    { name: "Head", hitThreshold: 2, weaponDamage: 2, unarmedDamage: 0 },
    { name: "Limb", hitThreshold: 2, weaponDamage: 0, unarmedDamage: 0 },
    {
      name: "Chest, from the front",
      hitThreshold: 2,
      weaponDamage: 2,
      unarmedDamage: 0,
    },
    {
      name: "Chest, from behind",
      hitThreshold: 4,
      weaponDamage: 2,
      unarmedDamage: 0,
    },
    { name: "Heart", hitThreshold: 3, weaponDamage: 3, unarmedDamage: 0 },
    { name: "Throat", hitThreshold: 3, weaponDamage: 2, unarmedDamage: 2 },
    {
      name: "Mouth or face",
      hitThreshold: 3,
      weaponDamage: 0,
      unarmedDamage: 0,
    },
    { name: "Eye", hitThreshold: 4, weaponDamage: 0, unarmedDamage: 3 },
    { name: "Joint", hitThreshold: 3, weaponDamage: 0, unarmedDamage: 2 },
    {
      name: "Hand or foot",
      hitThreshold: 3,
      weaponDamage: 0,
      unarmedDamage: 0,
    },
    {
      name: "Something in their hand",
      hitThreshold: 3,
      weaponDamage: 0,
      unarmedDamage: 0,
    },
    {
      name: "Something large they’re carrying",
      hitThreshold: 1,
      weaponDamage: 0,
      unarmedDamage: 0,
    },
    { name: "Windshield", hitThreshold: 1, weaponDamage: 0, unarmedDamage: 0 },
    {
      name: "A specific window",
      hitThreshold: 2,
      weaponDamage: 0,
      unarmedDamage: 0,
    },
    { name: "Tire", hitThreshold: 3, weaponDamage: 0, unarmedDamage: 0 },
    { name: "Headlight", hitThreshold: 4, weaponDamage: 0, unarmedDamage: 0 },
  ],
  unarmedAbility: "",
  useLethalityAndAutofire: false,
  useMarginAutofire: false,
  useStayDown: false,
  useEmptyGuns: false,
  useTwoPistols: false,
  useKillingFever: false,
  clearJamAbility: "Mechanics",
  useShotDryAndJams: false,
  useExtendedRange: false,
  useWalkingFire: false,
  useWoundStatusEffects: false,
  walkingFireSpendAbilities: ["Athletics"],
  fullAutoSpendAbilities: ["Athletics", "Stability"],
  equipmentCategories: {
    general: {
      name: "General",
      fields: {},
    },
    // jqx7v_b6gq$agk440wrca: {
    //   name: "Spells",
    //   fields: {
    //     ctgl8__c9bqkyecw9bnra: {
    //       name: "Type",
    //       type: "string",
    //       default: "",
    //     },
    //   },
    // },
    // q5_505vww9i1bok$i4od8: {
    //   name: "Tomes",
    //   fields: {},
    // },
  },
  useStabilityRules: false,
  stabilityAbility: "Stability",
  useSanityRules: false,
  sanityAbility: "Sanity",
  sanityCapAbility: "Cthulhu Mythos",
  sanityCapBase: 10,
  useStabilityStates: false,
  stabilityStates: {
    shaken: { name: "Shaken", upTo: 0 },
    shattered: { name: "Shattered", upTo: -6 },
    gone: { name: "Gone", upTo: -12 },
  },
  useBonds: false,
  bondRebuildSpendCategory: "Interpersonal",
  usePillarsOfSanity: false,
  pillarLossStat: "",
  useRevelationLosses: false,
  // Trail of Cthulhu 2e, PG p. 110, and Hypersensitivity (p. 52)
  revelationLosses: [
    { name: "Distant from their concerns", stability: 2, sanity: 0 },
    {
      name: "A danger to innocents",
      stability: 3,
      sanity: 1,
    },
    {
      name: "A danger to them, or global",
      stability: 4,
      sanity: 2,
    },
    { name: "Hypersensitivity", stability: 0, sanity: 1 },
  ],
  useSourcesOfStability: false,
  stabilityPerSource: 3,
  useSourceTests: false,
  sourceTestSpendCategory: "Interpersonal",
  useDisorders: false,
  disordersName: "",
  useTrauma: false,
  traumaTypes: [],
  useNetworkContacts: false,
  networkAbility: "Network",
  useCards: false,
  cardCategories: [],
};

export const pathOfCthulhuPreset: Required<PresetV1> = {
  ...defaultSettings,
  displayName: "Trail of Cthulhu (built-in)",
  // resisting one costs Stability, obeying gives some back
  personalDetails: [{ name: "Drive", type: "item", drive: true }],
  hideTestDifficulty: true,
  // Player's Guide p. 86, and "Fighting Without Abilities" (p. 100)
  zeroRatedTests: unforgivingZeroRated,
  zeroRatedAttacks: fightingWithoutAbilities,
  newNPCPacks: [`${systemId}.${packNames.pathOfCthulhuNPCAbilities}`],
  useWoundStatusEffects: true,
  useHurtPenalties: true,
  useSurprise: true,
  useStabilityRules: true,
  useSanityRules: true,
  sanityCapAbility: "Cthulhu Mythos",
  sanityCapBase: 10,
  usePillarsOfSanity: true,
  useRevelationLosses: true,
  // for Pulp games, which use Sources (PG p. 116)
  useSourceTests: true,
  // PG p. 112
  useDisorders: true,
  disordersName: "Mental Trauma",
  useStabilityStates: true,
  stabilityStates: {
    shaken: { name: "Shaken", upTo: 0 },
    shattered: { name: "Blasted", upTo: -6 },
    gone: { name: "Doomed", upTo: -12 },
  },
  useTrauma: true,
  traumaTypes: [
    {
      id: "nonMythos",
      name: "Non-mythos",
      difficulty: 4,
      adaptedDifficulty: 4,
      causesSanityLoss: false,
      useAdaptation: false,
      cappedAbilities: [],
      capsBonds: false,
      refreshPenalty: 0,
    },
    {
      id: "mythos",
      name: "Mythos",
      difficulty: 5,
      adaptedDifficulty: 5,
      causesSanityLoss: true,
      useAdaptation: false,
      cappedAbilities: [],
      capsBonds: false,
      refreshPenalty: 0,
    },
  ],
  havenRefreshCount: 3,
  hitThresholdAbility: "Athletics",
  useConsciousnessTests: true,
};

/**
 * For games with a single kind of Stability test, at the standard Difficulty
 * 4 (Night's Black Agents, Fear Itself, The Esoterrorists)
 */
const basicTraumaType: Required<PresetV1>["traumaTypes"][number] = {
  id: "trauma",
  name: "Trauma",
  difficulty: 4,
  adaptedDifficulty: 4,
  causesSanityLoss: false,
  useAdaptation: false,
  cappedAbilities: [],
  capsBonds: false,
  refreshPenalty: 0,
};

/** Night's Black Agents and The Esoterrorists name the last state this way */
const incurablyInsaneStabilityStates: Required<PresetV1>["stabilityStates"] = {
  shaken: { name: "Shaken", upTo: 0 },
  shattered: { name: "Shattered", upTo: -6 },
  gone: { name: "Incurably Insane", upTo: -12 },
};

export const niceBlackAgentsPreset: PresetV1 = {
  schemaVersion: "v1",
  displayName: "Night's Black Agents (built-in)",
  defaultThemeName: "niceTheme",
  investigativeAbilityCategories: [
    academicCategory,
    interpersonalCategory,
    technicalCategory,
  ],
  generalAbilityCategories: [generalCategory],
  combatAbilities: ["Hand-to-Hand", "Weapons", "Shooting", "Athletics"],
  occupationLabel: "Background",
  personalDetails: [
    { name: "Drive", type: "item" },
    { name: "Previous Patron", type: "item" },
  ],
  longNotes: ["Covers", "Network Contacts", "Trust"],
  newPCPacks: [`${systemId}.${packNames.niceBlackAgentsAbilities}`],
  newNPCPacks: [`${systemId}.${packNames.niceBlackAgentsNPCAbilities}`],
  useBoost: false,
  // p. 50: no exception for fighting
  zeroRatedTests: unforgivingZeroRated,
  zeroRatedAttacks: unforgivingZeroRated,
  useMwStyleAbilities: false,
  mwUseAlternativeItemTypes: false,
  useMwInjuryStatus: false,
  genericOccupation: "Investigator",
  pcStats: pathOfCthulhuPreset.pcStats,
  npcStats: pathOfCthulhuPreset.npcStats,
  // p. 92 (and Cover and Network never refresh)
  havenRefreshCount: 3,
  havenExcludedAbilities: ["Cover", "Health", "Network", "Stability"],
  hitThresholdAbility: "Athletics",
  useConsciousnessTests: true,
  equipmentCategories: { general: { name: "General", fields: {} } },
  npcsDieBelowZero: true,
  useWoundStatusEffects: true,
  useHurtPenalties: true,
  useSurprise: true,
  useDarkness: true,
  useCriticalHits: true,
  useCalledShots: true,
  unarmedAbility: "Hand-to-Hand",
  useStabilityRules: true,
  useStabilityStates: true,
  stabilityStates: incurablyInsaneStabilityStates,
  // three, whatever the rating (pp. 35–36)
  useSourcesOfStability: true,
  stabilityPerSource: 0,
  // pp. 82–87
  useDisorders: true,
  useTrauma: true,
  traumaTypes: [basicTraumaType],
  useNetworkContacts: true,
};

export const nothingToFearPreset: PresetV1 = {
  schemaVersion: "v1",
  displayName: "Fear Itself (built-in)",
  defaultThemeName: "fearTheme",
  investigativeAbilityCategories: [
    academicCategory,
    interpersonalCategory,
    technicalCategory,
    psychicPowersCategory,
  ],
  generalAbilityCategories: [generalCategory],
  combatAbilities: ["Scuffling", "Shooting", "Athletics"],
  occupationLabel: "Concept",
  personalDetails: [],
  longNotes: ["Risk Factors", "Sources of Stability", "Notes"],
  newPCPacks: [`${systemId}.${packNames.nothingToFearAbilities}`],
  newNPCPacks: [`${systemId}.${packNames.nothingToFearNPCAbilities}`],
  useBoost: false,
  // pp. 33, 41
  zeroRatedTests: unforgivingZeroRated,
  zeroRatedAttacks: fightingWithoutAbilities,
  useMwStyleAbilities: false,
  mwUseAlternativeItemTypes: false,
  useMwInjuryStatus: false,
  genericOccupation: "Investigator",
  pcStats: pathOfCthulhuPreset.pcStats,
  npcStats: pathOfCthulhuPreset.npcStats,
  havenRefreshCount: 3,
  havenExcludedAbilities: ["Health", "Stability"],
  hitThresholdAbility: "Athletics",
  useConsciousnessTests: true,
  equipmentCategories: { general: { name: "General", fields: {} } },
  useWoundStatusEffects: true,
  useHurtPenalties: true,
  useSurprise: true,
  useStabilityRules: true,
  // p. 16
  useSourcesOfStability: true,
  // p. 48
  useDisorders: true,
  useTrauma: true,
  traumaTypes: [basicTraumaType],
};

export const pallidStarsPreset: PresetV1 = {
  schemaVersion: "v1",
  displayName: "Ashen Stars (built-in)",
  defaultThemeName: "pallidTheme",
  investigativeAbilityCategories: [
    academicCategory,
    interpersonalCategory,
    technicalCategory,
    specialCategory,
  ],
  generalAbilityCategories: [generalCategory],
  combatAbilities: ["Scuffling", "Shooting"],
  occupationLabel: "Species",
  personalDetails: [
    { name: "Drive", type: "item" },
    { name: "Groundside Post", type: "item" },
    { name: "Warpside Post", type: "item" },
  ],
  longNotes: [
    "Personal Arc",
    "Cybernetic Enhancements",
    "Viroware Enhancements",
    "What You Did During The War",
  ],
  newPCPacks: [`${systemId}.${packNames.pallidStarsAbilities}`],
  newNPCPacks: [`${systemId}.${npcPackName}`],
  useBoost: true,
  useMwStyleAbilities: false,
  mwUseAlternativeItemTypes: false,
  useMwInjuryStatus: false,
  genericOccupation: "Investigator",
  pcStats: pathOfCthulhuPreset.pcStats,
  npcStats: pathOfCthulhuPreset.npcStats,
  // a time-out
  havenRefreshCount: 4,
  havenExcludedAbilities: ["Health"],
  hitThresholdAbility: "Athletics",
  useConsciousnessTests: true,
  equipmentCategories: {
    general: {
      name: "Gear",
      fields: {},
    },
    I5ujOaf_930T5m6XF59w0: {
      name: "Cybernetics",
      fields: {
        achu_d$31aq461l3pn1zs: {
          name: "Upkeep",
          type: "number",
          default: 0,
          min: 0,
        },
      },
    },
    omvQkNoORdSNhVgI42hYi: {
      name: "Viroware",
      fields: {
        YdjIcb6lTZpa07DynCO1C: {
          name: "Upkeep",
          type: "number",
          default: 0,
          min: 0,
        },
      },
    },
  },
  useWoundStatusEffects: true,
  useHurtPenalties: true,
  useSurprise: true,
};

export const castingTheRunesPreset: PresetV1 = {
  schemaVersion: "v1",
  displayName: "Casting the Runes (built-in)",
  defaultThemeName: "antiquarianTheme",
  investigativeAbilityCategories: [
    academicCategory,
    interpersonalCategory,
    technicalCategory,
  ],
  generalAbilityCategories: [generalCategory],
  combatAbilities: ["Scuffling", "Weapons"],
  occupationLabel: "Occupation",
  personalDetails: [{ name: "Drive", type: "item" }],
  longNotes: [
    "Income",
    "Contacts",
    "Magic",
    "Sources of Stability",
    "Things Encountered",
  ],
  newPCPacks: [`${systemId}.${packNames.castingTheRunesAbilities}`],
  newNPCPacks: [`${systemId}.${npcPackName}`],
  useBoost: false,
  useMwStyleAbilities: false,
  mwUseAlternativeItemTypes: false,
  useMwInjuryStatus: false,
  genericOccupation: "Investigator",
  pcStats: pathOfCthulhuPreset.pcStats,
  npcStats: pathOfCthulhuPreset.npcStats,
  useStabilityRules: true,
  // it doesn't say how many
  useSourcesOfStability: true,
  stabilityPerSource: 0,
  equipmentCategories: { general: { name: "General", fields: {} } },
};

export const moribundWorldPreset: PresetV1 = {
  schemaVersion: "v1",
  displayName: "Dying Earth (built-in)",
  defaultThemeName: "olderThanMemoryTheme",
  investigativeAbilityCategories: [],
  generalAbilityCategories: [
    "Persuade",
    "Rebuff",
    "Attack",
    "Defense",
    "Resist",
    "Magic",
    "Health",
    generalCategory,
  ],
  combatAbilities: [
    "Strength",
    "Speed",
    "Finesse",
    "Cunning",
    "Ferocity",
    "Caution",
  ],
  occupationLabel: "Précis",
  personalDetails: [{ name: "Series level", type: "item" }],
  longNotes: [
    "General",
    "Facial Features",
    "Hair",
    "Notable Mannerisms",
    "Costume",
  ],
  newPCPacks: [`${systemId}.${packNames.moribundWorldAbilities}`],
  newNPCPacks: [`${systemId}.${packNames.moribundWorldAbilities}`],
  useBoost: false,
  // "Caught Without the Right Ability": a penalty of 1 to the roll
  zeroRatedTests: { ...forgivingZeroRated, difficultyModifier: 1 },
  zeroRatedAttacks: { ...forgivingZeroRated, difficultyModifier: 1 },
  useMwStyleAbilities: true,
  mwUseAlternativeItemTypes: true,
  mwHiddenShortNotes: ["Sympathy points"],
  useMwInjuryStatus: true,
  genericOccupation: "Character",
  pcStats: pathOfCthulhuPreset.pcStats,
  npcStats: pathOfCthulhuPreset.npcStats,
};

export const esoterroristsPreset: PresetV1 = {
  schemaVersion: "v1",
  displayName: "The Esoterrorists (built-in)",
  defaultThemeName: "unsafeRealityTheme",
  investigativeAbilityCategories: [
    academicCategory,
    interpersonalCategory,
    technicalCategory,
  ],
  generalAbilityCategories: [generalCategory],
  combatAbilities: ["Scuffling", "Shooting", "Athletics"],
  occupationLabel: "Off-duty Occupation",
  personalDetails: [],
  longNotes: ["Notes"],
  newPCPacks: [`${systemId}.${packNames.esoterroristsAbilities}`],
  newNPCPacks: [`${systemId}.${npcPackName}`],
  useBoost: false,
  // pp. 10, 27
  zeroRatedTests: unforgivingZeroRated,
  zeroRatedAttacks: fightingWithoutAbilities,
  useMwStyleAbilities: false,
  mwUseAlternativeItemTypes: false,
  useMwInjuryStatus: false,
  genericOccupation: "Investigator",
  pcStats: pathOfCthulhuPreset.pcStats,
  npcStats: pathOfCthulhuPreset.npcStats,
  hitThresholdAbility: "Athletics",
  useConsciousnessTests: true,
  equipmentCategories: { general: { name: "General", fields: {} } },
  useWoundStatusEffects: true,
  useStabilityRules: true,
  useStabilityStates: true,
  stabilityStates: incurablyInsaneStabilityStates,
  // p. 32
  useDisorders: true,
  useTrauma: true,
  traumaTypes: [basicTraumaType],
};

export const mutantCityBluesPreset: PresetV1 = {
  schemaVersion: "v1",
  displayName: "Mutant City Blues (built-in)",
  defaultThemeName: "mutantCityBlueTheme",
  investigativeAbilityCategories: [
    academicCategory,
    interpersonalCategory,
    technicalCategory,
    "Investigative Powers",
  ],
  generalAbilityCategories: [
    "Focus",
    "Physical",
    "Presence",
    "Focus Powers",
    "Physical Powers",
    "Presence Powers",
  ],
  combatAbilities: ["Scuffling", "Shooting"],
  occupationLabel: "Concept",
  personalDetails: [],
  longNotes: ["Notes"],
  newPCPacks: [
    `${systemId}.${packNames.mutantCityBluesAbilities}`,
    `${systemId}.${packNames.mutantCityBluesPowers}`,
  ],
  newNPCPacks: [`${systemId}.${npcPackName}`],
  useBoost: false,
  // p. 84: "a -2 penalty to your roll"
  zeroRatedTests: { ...forgivingZeroRated, difficultyModifier: 2 },
  zeroRatedAttacks: { ...forgivingZeroRated, difficultyModifier: 2 },
  useMwStyleAbilities: false,
  mwUseAlternativeItemTypes: false,
  useMwInjuryStatus: false,
  genericOccupation: "Detective",
  pcStats: {
    hitThreshold: {
      name: "Hit threshold",
      default: 3,
      placement: "combat",
    },
  },
  npcStats: {
    hitThreshold: {
      name: "Hit threshold",
      default: 3,
    },
  },
  hitThresholdAbility: "Athletics",
  useConsciousnessTests: true,
  equipmentCategories: { general: { name: "General", fields: {} } },
  useCards: true,
  cardCategories: [
    {
      id: "stress",
      singleName: "Stress",
      pluralName: "Stresses",
      styleKey: "stress",
      threshold: 3,
      thresholdType: "none",
    },
    {
      id: "grf",
      singleName: "Genetic Risk Factor",
      pluralName: "Genetic Risk Factors",
      styleKey: "grf",
      threshold: 3,
      thresholdType: "none",
    },
  ],
  useWoundStatusEffects: true,
};

export const fallOfDeltaGreenPreset: PresetV1 = {
  schemaVersion: "v1",
  displayName: "Fall of DELTA GREEN (built-in)",
  hideTestDifficulty: true,
  defaultThemeName: "deltaGroovyTheme",
  investigativeAbilityCategories: [
    academicCategory,
    interpersonalCategory,
    technicalCategory,
  ],
  generalAbilityCategories: [generalCategory],
  combatAbilities: [
    "Unarmed Combat",
    "Melee Weapons",
    "Firearms",
    "Heavy Weapons",
    "Fighting",
  ],
  occupationLabel: "Department",
  personalDetails: [
    { name: "Military Service", type: "item" },
    { name: "Motivation", type: "text" },
  ],
  longNotes: ["Service Record/Bio", "Disorders", "Notes"],
  newPCPacks: [`${systemId}.${packNames.fallOfDeltaGreenAbilities}`],
  newNPCPacks: [`${systemId}.${packNames.fallOfDeltaGreenOpponentAbilities}`],
  useBoost: false,
  // p. 082: no exception for fighting
  zeroRatedTests: unforgivingZeroRated,
  zeroRatedAttacks: unforgivingZeroRated,
  useMwStyleAbilities: false,
  mwUseAlternativeItemTypes: false,
  useMwInjuryStatus: false,
  genericOccupation: "Agent",
  showEmptyInvestigativeCategories: true,
  pcStats: pathOfCthulhuPreset.pcStats,
  npcStats: pathOfCthulhuPreset.npcStats,
  // p. 126
  havenRefreshCount: 3,
  havenExcludedAbilities: [
    "Bureaucracy",
    "Health",
    "Network",
    "Sanity",
    "Stability",
  ],
  hitThresholdAbility: "Athletics",
  useConsciousnessTests: true,
  useDamageApplication: true,
  useGunfireOnHumans: true,
  useCriticalHits: true,
  useCalledShots: true,
  unarmedAbility: "Unarmed Combat",
  // its own table (p. 102): a few places differ from Night's Black Agents
  calledShotLocations: [
    { name: "Torso", hitThreshold: 1, weaponDamage: 0, unarmedDamage: 0 },
    { name: "Gut", hitThreshold: 2, weaponDamage: 0, unarmedDamage: 0 },
    { name: "Head", hitThreshold: 2, weaponDamage: 2, unarmedDamage: 0 },
    { name: "Limb", hitThreshold: 2, weaponDamage: 0, unarmedDamage: 0 },
    {
      name: "Chest, from the front",
      hitThreshold: 2,
      weaponDamage: 2,
      unarmedDamage: 0,
    },
    { name: "Heart", hitThreshold: 3, weaponDamage: 3, unarmedDamage: 0 },
    { name: "Throat", hitThreshold: 3, weaponDamage: 3, unarmedDamage: 2 },
    {
      name: "Mouth or face",
      hitThreshold: 3,
      weaponDamage: 0,
      unarmedDamage: 2,
    },
    { name: "Eye", hitThreshold: 4, weaponDamage: 2, unarmedDamage: 3 },
    { name: "Joint", hitThreshold: 3, weaponDamage: 0, unarmedDamage: 2 },
    { name: "Groin", hitThreshold: 3, weaponDamage: 0, unarmedDamage: 2 },
    {
      name: "Hand or foot",
      hitThreshold: 3,
      weaponDamage: 0,
      unarmedDamage: 0,
    },
    {
      name: "Something in their hand",
      hitThreshold: 3,
      weaponDamage: 0,
      unarmedDamage: 0,
    },
    {
      name: "Something large they’re carrying",
      hitThreshold: 1,
      weaponDamage: 0,
      unarmedDamage: 0,
    },
    {
      name: "One target in a small crowd",
      hitThreshold: 1,
      weaponDamage: 0,
      unarmedDamage: 0,
    },
    {
      name: "One target in a large crowd",
      hitThreshold: 2,
      weaponDamage: 0,
      unarmedDamage: 0,
    },
    { name: "Windshield", hitThreshold: 1, weaponDamage: 0, unarmedDamage: 0 },
    {
      name: "A specific window",
      hitThreshold: 2,
      weaponDamage: 0,
      unarmedDamage: 0,
    },
    { name: "Tail rotor", hitThreshold: 2, weaponDamage: 0, unarmedDamage: 0 },
    { name: "Tire", hitThreshold: 3, weaponDamage: 0, unarmedDamage: 0 },
    { name: "Headlight", hitThreshold: 4, weaponDamage: 0, unarmedDamage: 0 },
  ],
  useLethalityAndAutofire: true,
  useShotDryAndJams: true,
  useExtendedRange: true,
  useWalkingFire: true,
  useWoundStatusEffects: true,
  useHurtPenalties: true,
  useSurprise: true,
  walkingFireSpendAbilities: ["Athletics"],
  fullAutoSpendAbilities: ["Athletics", "Stability"],
  equipmentCategories: { general: { name: "General", fields: {} } },
  useStabilityRules: true,
  useSanityRules: true,
  sanityCapAbility: "The Unnatural",
  useStabilityStates: true,
  // pp. 123–125
  useDisorders: true,
  useBonds: true,
  useNetworkContacts: true,
  useTrauma: true,
  traumaTypes: [
    {
      // ids match actors' adaptation progress from before trauma types
      id: "violence",
      name: "Violence",
      difficulty: 4,
      adaptedDifficulty: 2,
      causesSanityLoss: false,
      useAdaptation: true,
      cappedAbilities: [
        "Flattery",
        "Inspiration",
        "Negotiation",
        "Reassurance",
      ],
      capsBonds: true,
      refreshPenalty: 0,
    },
    {
      id: "helplessness",
      name: "Helplessness",
      difficulty: 4,
      adaptedDifficulty: 2,
      causesSanityLoss: false,
      useAdaptation: true,
      cappedAbilities: [],
      capsBonds: false,
      refreshPenalty: 1,
    },
    {
      id: "unnatural",
      name: "The Unnatural",
      difficulty: 5,
      adaptedDifficulty: 5,
      causesSanityLoss: true,
      useAdaptation: false,
      cappedAbilities: [],
      capsBonds: false,
      refreshPenalty: 0,
    },
  ],
};

export const basePresets = {
  pathOfCthulhuPreset,
  niceBlackAgentsPreset,
  nothingToFearPreset,
  pallidStarsPreset,
  castingTheRunesPreset,
  moribundWorldPreset,
  esoterroristsPreset,
  mutantCityBluesPreset,
  fallOfDeltaGreenPreset,
};
