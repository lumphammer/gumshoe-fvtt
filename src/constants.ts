import system from "../public/system.json";

// we could use id from package, but the typings work better if this is
// constant typed
export const systemId = "investigator";
export const version = system.version;
export const defaultMigratedSystemVersion = "0.0.0";
export const defaultSystemPreset = "pathOfCthulhuPreset";
export const templatesPath = `systems/${systemId}/templates` as const;
export const reactTemplatePath =
  `${templatesPath}/react-application.hbs` as const;
export const customSystem = "customSystem";
export const genericOccupationDefault = "Investigator";
export const inputThrottleTime = 500;

/**
 * Where the types package's JSON schemas are published, by file name (also
 * each one's `$id`): scripts/jsonSchemas.ts.
 */
export const jsonSchemaBaseUrl =
  "https://cdn.jsdelivr.net/npm/@lumphammer/investigator-fvtt-types@1/schemas/";
export const settingsExportSchemaUrl = `${jsonSchemaBaseUrl}settings-export-v1.schema.json`;

// item types
export const investigativeAbility = "investigativeAbility";
export const generalAbility = "generalAbility";
export const equipment = "equipment";
export const weapon = "weapon";
export const pc = "pc";
export const npc = "npc";
export const party = "party";
export const mwItem = "mwItem";
export const personalDetail = "personalDetail";
export const card = "card";
export const bond = "bond";
export const networkContact = "networkContact";
export const dedicatedPool = "dedicatedPool";
export const pillarOfSanity = "pillarOfSanity";
export const sourceOfStability = "sourceOfStability";
export const disorder = "disorder";

// assets
// all generated through https://game-icons.net/
export const investigativeAbilityIcon = `/systems/${systemId}/assets/icons/magnifying-glass.webp`;
export const generalAbilityIcon = `/systems/${systemId}/assets/icons/fist.webp`;
export const weaponIcon = `/systems/${systemId}/assets/icons/trench-knife.webp`;
export const equipmentIcon = `/systems/${systemId}/assets/icons/shopping-bag.webp`;
export const pcIcon = `/systems/${systemId}/assets/icons/sherlock-holmes.webp`;
export const npcIcon = `/systems/${systemId}/assets/icons/cowled.webp`;
export const partyIcon = `/systems/${systemId}/assets/icons/dark-squad.webp`;
export const personalDetailIcon = `/systems/${systemId}/assets/icons/notebook.webp`;
export const cardIcon = `/systems/${systemId}/assets/icons/card.webp`;
export const bondIcon = `/systems/${systemId}/assets/icons/transfuse.webp`;
export const networkContactIcon = `/systems/${systemId}/assets/icons/rotary-phone.webp`;
export const dedicatedPoolIcon = `/systems/${systemId}/assets/icons/magnifying-glass.webp`;
export const pillarOfSanityIcon = `/systems/${systemId}/assets/icons/ionic-column.webp`;
export const sourceOfStabilityIcon = `/systems/${systemId}/assets/icons/anchor.webp`;
export const disorderIcon = `/systems/${systemId}/assets/icons/brainstorm.webp`;
export const challengeIcon = `/systems/${systemId}/assets/icons/peaks.webp`;

// packs

export const packNames = {
  niceBlackAgentsAbilities: "niceBlackAgentsAbilities",
  nothingToFearAbilities: "nothingToFearAbilities",
  nothingToFearNPCAbilities: "nothingToFearNPCAbilities",
  pallidStarsAbilities: "pallidStarsAbilities",
  pathOfCthulhuAbilities: "pathOfCthulhuAbilities",
  pathOfCthulhuNPCAbilities: "pathOfCthulhuNPCAbilities",
  srdAbilities: "srdAbilities",
  castingTheRunesAbilities: "castingTheRunesAbilities",
  moribundWorldAbilities: "moribundWorldAbilities",
  esoterroristsAbilities: "esoterroristsAbilities",
  niceBlackAgentsNPCAbilities: "niceBlackAgentsNPCAbilities",
  mutantCityBluesAbilities: "mutantCityBluesAbilities",
  mutantCityBluesNPCAbilities: "mutantCityBluesNPCAbilities",
  mutantCityBluesPowers: "mutantCityBluesPowers",
  fallOfDeltaGreenAbilities: "fallOfDeltaGreenAbilities",
  fallOfDeltaGreenOpponentAbilities: "fallOfDeltaGreenOpponentAbilities",
  fallOfDeltaGreenWeapons: "fallOfDeltaGreenWeapons",
} as const;

export const npcPackName = "opponentAbilities";

// hooks
export const newPCPacksUpdated = `${systemId}.newPCPacksUpdated`;
export const newNPCPacksUpdated = `${systemId}.newNPCPacksUpdated`;
export const settingsSaved = `${systemId}.settingsSaved`;
export const requestTurnPass = `${systemId}.requestTurnPass`;
export const socketScope = `system.${systemId}`;
export const settingsCloseAttempted = `${systemId}.settingsCloseAttempted`;
export const themeHMR = `${systemId}:themeHMR`;
/** a theme or preset was installed into `runtimeConfig` */
export const runtimeConfigChanged = `${systemId}.runtimeConfigChanged`;
export const nextTurn = `${systemId}.nextTurn`;
export const editAttack = `${systemId}.editAttack`;
export const editAbilityTest = `${systemId}.editAbilityTest`;
export const requestHealing = `${systemId}.requestHealing`;
export const requestGroupTest = `${systemId}.requestGroupTest`;
export const editPillarLoss = `${systemId}.editPillarLoss`;

// css classes
export const abilityChatMessageClassName = "investigator-ability-test";
export const htmlDataItemId = "data-item-id";
export const htmlDataActorId = "data-actor-id";
export const htmlDataMode = "data-mode";
export const htmlDataModeTest = "test";
export const htmlDataModeSpend = "spend";
export const htmlDataModeAttack = "attack";
export const htmlDataModeMwTest = "mw-test";
export const htmlDataModeMwWallop = "mw-wallop";
export const htmlDataModeMwNegate = "mw-negate";
export const htmlDataModePush = "push";
export const htmlDataModeBondRebuild = "bond-rebuild";
export const htmlDataModeSourceTest = "source-test";
export const htmlDataModeResistTest = "resist-test";
export const htmlDataModeBondEstablish = "bond-establish";
export const htmlDataModeBondCrisis = "bond-crisis";
export const htmlDataModeBondCrisisCall = "bond-crisis-call";
export const htmlDataModeStabilityTest = "stability-test";
export const htmlDataModeConsciousnessCall = "consciousness-call";
export const htmlDataModeConsciousnessTest = "consciousness-test";
export const htmlDataModeNetworkContact = "network-contact";
export const htmlDataModePoolSpend = "pool-spend";
export const htmlDataRange = "data-range";
export const htmlDataBondSpends = "data-bond-spends";
/** points from dedicated pools on a spend */
export const htmlDataPoolSpends = "data-pool-spends";
export const htmlDataBondRebuild = "data-bond-rebuild";
export const htmlDataSourceTest = "data-source-test";
export const htmlDataResistTest = "data-resist-test";
export const htmlDataBondEstablish = "data-bond-establish";
export const htmlDataBondCrisis = "data-bond-crisis";
export const htmlDataBondCrisisCall = "data-bond-crisis-call";
export const htmlDataNetworkContact = "data-network-contact";
export const htmlDataStabilityState = "data-stability-state";
export const htmlDataStabilityTest = "data-stability-test";
export const htmlDataConsciousness = "data-consciousness";
export const htmlDataWeaponId = "data-weapon-id";
export const htmlDataName = "data-name";
export const htmlDataImageUrl = "data-image-url";
export const htmlDataMwDifficulty = "data-mw-difficulty";
export const htmlDataMwBoonLevy = "data-mw-boon-levy";
export const htmlDataMwReRoll = "data-mw-re-roll";
export const htmlDataMwPool = "data-mw-pool";
/** a zero-rated ability whose rules make a 1 a damaging failure */
export const htmlDataMwOneFails = "data-mw-one-fails";
export const htmlDataTokenId = "data-token-id";

// other?
export const mwWallopCost = 5;
export const mwNegateCost = 3;
export const defaultCustomThemePath = "investigator_themes";

// flags

export const passingTurnsRemaining = "passingTurnsRemaining";
export const extraPassingTurns = "extraPassingTurns";
export const extraCssClasses = "extraCssClasses";
export const journalMemories = "journalMemories";
export const journalMemory = "journalMemory";

// magic values

export const occupationSlotIndex = -1;

/**
 * Where usage stats go (see `src/usageStats`). Setting this to null turns
 * usage stats off: nothing is asked or sent, and the settings page is hidden.
 */
export const usageStatsEndpoint: string | null =
  "https://ingest.stats.lumphammer.net/v1/report";
