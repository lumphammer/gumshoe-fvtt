import { expect, it } from "vitest";

import { settingsExportSchemaUrl } from "../constants";
import ashenStarsExport from "./test_data/ashen_stars_export.json";
import { validateImportedSettings } from "./validateImportedSettings";

/** The export, as it comes in: its ability categories were plain names */
const ashenStarsImported = {
  ...ashenStarsExport,
  generalAbilityCategories: [{ name: "General" }],
  investigativeAbilityCategories: [
    { name: "Academic" },
    { name: "Interpersonal" },
    { name: "Technical" },
    { name: "Special" },
  ],
};

it("should validate valid settings", () => {
  const validatedResult = validateImportedSettings(
    JSON.stringify(ashenStarsExport),
  );
  expect(validatedResult).toEqual(ashenStarsImported);
});

it("should preserve ability category icons through a round trip", () => {
  const exportedSettings = {
    investigativeAbilityCategories: [
      { name: "Academic", iconPath: "systems/investigator/academic.svg" },
      { name: "Interpersonal" },
    ],
    generalAbilityCategories: [{ name: "General" }],
  };
  expect(validateImportedSettings(JSON.stringify(exportedSettings))).toEqual(
    exportedSettings,
  );
});

it("should reject a misspelt key in an ability category", () => {
  expect(() =>
    validateImportedSettings(
      JSON.stringify({
        investigativeAbilityCategories: [
          { name: "Academic", iconpath: "academic.svg" },
        ],
      }),
    ),
  ).toThrow();
});

it("should reject an ability category without a name", () => {
  expect(() =>
    validateImportedSettings(
      JSON.stringify({
        investigativeAbilityCategories: [{ iconPath: "academic.svg" }],
      }),
    ),
  ).toThrow();
});

it("should accept an older export without the damage application settings", () => {
  const validatedResult = validateImportedSettings(
    JSON.stringify(ashenStarsExport),
  );
  expect(validatedResult).not.toHaveProperty("useDamageApplication");
  expect(validatedResult).not.toHaveProperty("useGunfireOnHumans");
  expect(validatedResult).not.toHaveProperty("useCriticalHits");
  expect(validatedResult).not.toHaveProperty("useLethalityAndAutofire");
  expect(validatedResult).not.toHaveProperty("fullAutoSpendAbilities");
  expect(validatedResult).not.toHaveProperty("useShotDryAndJams");
  expect(validatedResult).not.toHaveProperty("useExtendedRange");
  expect(validatedResult).not.toHaveProperty("useWalkingFire");
  expect(validatedResult).not.toHaveProperty("walkingFireSpendAbilities");
  expect(validatedResult).not.toHaveProperty("useWoundStatusEffects");
  for (const key of [
    "useStabilityRules",
    "stabilityAbility",
    "useSanityRules",
    "sanityAbility",
    "sanityCapAbility",
    "sanityCapBase",
    "useStabilityStates",
    "stabilityStates",
    "useBonds",
    "bondRebuildSpendCategory",
    "usePillarsOfSanity",
    "pillarLossStat",
    "useRevelationLosses",
    "revelationLosses",
    "useSourcesOfStability",
    "stabilityPerSource",
    "useSourceTests",
    "sourceTestSpendCategory",
    "useDisorders",
    "disordersName",
    "useTrauma",
    "traumaTypes",
    "useNetworkContacts",
    "networkAbility",
    "hideTestDifficulty",
    "defaultTestDifficulty",
    "useExhaustion",
    "useHurtPenalties",
    "useCalledShots",
    "calledShotLocations",
    "unarmedAbility",
    "useSurprise",
    "surpriseLowersHitThreshold",
    "useDarkness",
    "useMastery",
    "havenRefreshCount",
    "havenExcludedAbilities",
    "useConsciousnessTests",
    "initiativeOrder",
    "npcsDieBelowZero",
    "hitThresholdAbility",
    "zeroRatedTests",
    "zeroRatedAttacks",
    "investigativeAbilityLayout",
    "generalAbilityLayout",
  ]) {
    expect(validatedResult).not.toHaveProperty(key);
  }
});

it("should preserve the damage application settings through a round trip", () => {
  const exportedSettings = {
    useDamageApplication: true,
    useGunfireOnHumans: true,
    useCriticalHits: false,
    useLethalityAndAutofire: true,
    useMarginAutofire: true,
    useStayDown: true,
    useEmptyGuns: true,
    useTwoPistols: true,
    useKillingFever: true,
    clearJamAbility: "Mechanics",
    useShotDryAndJams: true,
    useExtendedRange: true,
    useWalkingFire: true,
    useCalledShots: true,
    calledShotLocations: [
      { name: "Nose", hitThreshold: 3, weaponDamage: 1, unarmedDamage: 2 },
    ],
    unarmedAbility: "Fisticuffs",
    useSurprise: true,
    surpriseLowersHitThreshold: true,
    useDarkness: true,
    useWoundStatusEffects: true,
    walkingFireSpendAbilities: ["Athletics"],
    fullAutoSpendAbilities: ["Athletics", "Sanity"],
  };

  expect(validateImportedSettings(JSON.stringify(exportedSettings))).toEqual(
    exportedSettings,
  );
});

it("should preserve the Sanity & Stability settings through a round trip", () => {
  const exportedSettings = {
    useStabilityRules: true,
    stabilityAbility: "Composure",
    useSanityRules: true,
    sanityAbility: "Humanity",
    sanityCapAbility: "Corruption",
    sanityCapBase: 8,
    useStabilityStates: true,
    stabilityStates: {
      shaken: { name: "Rattled", upTo: 1 },
      shattered: { name: "Broken", upTo: -4 },
      gone: { name: "Lost", upTo: -10 },
    },
    useBonds: true,
    bondRebuildSpendCategory: "Social",
    usePillarsOfSanity: true,
    pillarLossStat: "potential",
    useRevelationLosses: true,
    revelationLosses: [{ name: "The truth", stability: 4, sanity: 2 }],
    useSourcesOfStability: true,
    stabilityPerSource: 0,
    useSourceTests: true,
    sourceTestSpendCategory: "Social",
    useDisorders: true,
    disordersName: "Scars",
    useTrauma: true,
    traumaTypes: [
      {
        id: "gore",
        name: "Gore",
        difficulty: 3,
        adaptedDifficulty: 2,
        causesSanityLoss: false,
        useAdaptation: true,
        cappedAbilities: ["Charm"],
        capsBonds: true,
        refreshPenalty: 1,
      },
    ],
  };

  expect(validateImportedSettings(JSON.stringify(exportedSettings))).toEqual(
    exportedSettings,
  );
});

it("should preserve the ability layouts through a round trip", () => {
  const exportedSettings = {
    investigativeAbilityLayout: "list",
    generalAbilityLayout: "grouped",
  };
  expect(validateImportedSettings(JSON.stringify(exportedSettings))).toEqual(
    exportedSettings,
  );
});

it("should reject an unknown ability layout", () => {
  expect(() =>
    validateImportedSettings(
      JSON.stringify({ investigativeAbilityLayout: "columns" }),
    ),
  ).toThrow();
});

it("should preserve the Hurt penalties and Mastery settings through a round trip", () => {
  const exportedSettings = { useHurtPenalties: true, useMastery: true };

  expect(validateImportedSettings(JSON.stringify(exportedSettings))).toEqual(
    exportedSettings,
  );
});

it("should preserve the safe haven settings through a round trip", () => {
  const exportedSettings = {
    havenRefreshCount: 3,
    havenExcludedAbilities: ["Health"],
  };

  expect(validateImportedSettings(JSON.stringify(exportedSettings))).toEqual(
    exportedSettings,
  );
});

it("should preserve the consciousness tests and NPC death settings through a round trip", () => {
  const exportedSettings = {
    useConsciousnessTests: true,
    npcsDieBelowZero: true,
  };

  expect(validateImportedSettings(JSON.stringify(exportedSettings))).toEqual(
    exportedSettings,
  );
});

it("should preserve the initiative order and Hit Threshold ability through a round trip", () => {
  const exportedSettings = {
    initiativeOrder: "poolThenRating",
    hitThresholdAbility: "Athletics",
  };

  expect(validateImportedSettings(JSON.stringify(exportedSettings))).toEqual(
    exportedSettings,
  );
});

it("should reject an unknown initiative order", () => {
  expect(() =>
    validateImportedSettings(JSON.stringify({ initiativeOrder: "random" })),
  ).toThrow();
});

it("should preserve the Exhausted condition setting through a round trip", () => {
  const exportedSettings = { useExhaustion: true };

  expect(validateImportedSettings(JSON.stringify(exportedSettings))).toEqual(
    exportedSettings,
  );
});

it("should preserve the zero-rated ability rules through a round trip", () => {
  const exportedSettings = {
    zeroRatedTests: {
      needsRating: true,
      difficultyModifier: 0,
      oneIsDamagingFailure: false,
      damageModifier: 0,
    },
    zeroRatedAttacks: {
      needsRating: false,
      difficultyModifier: 1,
      oneIsDamagingFailure: true,
      damageModifier: -2,
    },
  };

  expect(validateImportedSettings(JSON.stringify(exportedSettings))).toEqual(
    exportedSettings,
  );
});

it("should reject zero-rated ability rules with a missing rule", () => {
  expect(() =>
    validateImportedSettings(
      JSON.stringify({ zeroRatedTests: { needsRating: true } }),
    ),
  ).toThrow();
});

it("should preserve the Network contacts settings through a round trip", () => {
  const exportedSettings = { useNetworkContacts: true, networkAbility: "Pals" };

  expect(validateImportedSettings(JSON.stringify(exportedSettings))).toEqual(
    exportedSettings,
  );
});

it("should reject duplicate trauma type ids", () => {
  const type = {
    id: "gore",
    name: "Gore",
    difficulty: 3,
    adaptedDifficulty: 2,
    causesSanityLoss: false,
    useAdaptation: false,
    cappedAbilities: [],
    capsBonds: false,
    refreshPenalty: 0,
  };
  expect(() =>
    validateImportedSettings(JSON.stringify({ traumaTypes: [type, type] })),
  ).toThrow();
});

it("should ignore a $schema, and a preset's name and version", () => {
  expect(
    validateImportedSettings(
      JSON.stringify({
        $schema: "https://example.com/settings-export-v1.schema.json",
        schemaVersion: "v1",
        displayName: "My preset",
        useBoost: true,
      }),
    ),
  ).toEqual({ useBoost: true });
});

it("should import an export, with its $schema", () => {
  const exported = { $schema: settingsExportSchemaUrl, ...ashenStarsExport };
  expect(validateImportedSettings(JSON.stringify(exported))).toEqual(
    ashenStarsImported,
  );
});

it("should still reject an unknown key", () => {
  expect(() =>
    validateImportedSettings(JSON.stringify({ useBoots: true })),
  ).toThrow();
});

it("should validate an empty object", () => {
  const validatedResult = validateImportedSettings("{}");
  expect(validatedResult).toEqual({});
});

it("should preserve stat bounds and placement through an export/import round trip", () => {
  const exportedSettings = {
    pcStats: {
      health: { name: "Health", default: 10, min: 0, max: 20 },
      hitThreshold: { name: "Hit threshold", default: 3, placement: "combat" },
    },
    npcStats: {
      alertness: { name: "Alertness", default: 0, min: -5, max: 5 },
    },
  };

  expect(validateImportedSettings(JSON.stringify(exportedSettings))).toEqual(
    exportedSettings,
  );
});

it("should preserve card category style keys through a round trip", () => {
  const exportedSettings = {
    cardCategories: [
      {
        id: "clue",
        singleName: "Clue",
        pluralName: "Clues",
        styleKey: "cardStyleA",
        threshold: 3,
        thresholdType: "goal" as const,
      },
    ],
  };

  expect(validateImportedSettings(JSON.stringify(exportedSettings))).toEqual(
    exportedSettings,
  );
});

it("should preserve equipment field bounds and visibility through a round trip", () => {
  const exportedSettings = {
    equipmentCategories: {
      general: {
        name: "General",
        fields: {
          quantity: {
            name: "Quantity",
            type: "number" as const,
            default: 1,
            min: 0,
            max: 99,
            visibleToLimited: false,
          },
        },
      },
    },
  };

  expect(validateImportedSettings(JSON.stringify(exportedSettings))).toEqual(
    exportedSettings,
  );
});

it("should throw an error if the settings are the wrong type", () => {
  expect(() =>
    validateImportedSettings(
      JSON.stringify({ ...ashenStarsExport, npcStats: "not an object" }),
    ),
  ).toThrowErrorMatchingInlineSnapshot(
    `[ZodValidationError: Validation error: Invalid input: expected record, received string at "npcStats"]`,
  );
});

it("should throw an error if there is an unknown key", () => {
  expect(() =>
    validateImportedSettings(
      JSON.stringify({ ...ashenStarsExport, unknownKey: "unknown value" }),
    ),
  ).toThrowErrorMatchingInlineSnapshot(
    `[ZodValidationError: Validation error: Unrecognized key: "unknownKey"]`,
  );
});

it("should reject duplicate card category ids", () => {
  const category = {
    id: "duplicate",
    singleName: "Category",
    pluralName: "Categories",
    threshold: 3,
    thresholdType: "none",
  } as const;

  expect(() =>
    validateImportedSettings(
      JSON.stringify({ cardCategories: [category, category] }),
    ),
  ).toThrow('Card category ID "duplicate" is duplicated');
});

it("should throw an error if the text is not JSON", () => {
  // this is now testing for the node 20 version of the error
  expect(() =>
    validateImportedSettings("not json"),
  ).toThrowErrorMatchingInlineSnapshot(
    `[SyntaxError: Unexpected token 'o', "not json" is not valid JSON]`,
  );
});

it("should reject an unknown stat placement", () => {
  expect(() =>
    validateImportedSettings(
      JSON.stringify({
        pcStats: { foo: { name: "Foo", default: 0, placement: "sidebar" } },
      }),
    ),
  ).toThrow();
});

it("should preserve the test Difficulty settings through a round trip", () => {
  const exportedSettings = {
    hideTestDifficulty: true,
    defaultTestDifficulty: 3,
  };

  expect(validateImportedSettings(JSON.stringify(exportedSettings))).toEqual(
    exportedSettings,
  );
});

it("should keep a default Difficulty that asks the GM", () => {
  const exportedSettings = { defaultTestDifficulty: null };

  expect(validateImportedSettings(JSON.stringify(exportedSettings))).toEqual(
    exportedSettings,
  );
});
