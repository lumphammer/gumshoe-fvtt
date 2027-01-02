import { diff } from "jest-diff";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { pathOfCthulhuPreset } from "../../presets";
import type { AnyAction } from "./reducerTools";
import { createSystemSlice } from "./store";
import type { State } from "./types";

type TestTuple = [string, AnyAction];

const initialState: State = {
  settings: {
    pcStats: {
      pcStat0: {
        min: 0,
        max: 10,
        default: 3,
        name: "PC Statisitic Zero",
      },
    },
    npcStats: {
      npcStat0: {
        min: 0,
        max: 10,
        default: 3,
        name: "NPC Statisitic Zero",
      },
    },
    systemPreset: "dnd5e",
    presetBaseline: null,
    combatAbilities: [],
    customThemePath: "",
    equipmentCategories: {
      category0: {
        name: "initial category",
        fields: {
          field0: {
            name: "Initial field",
            type: "string",
            default: "default value",
          },
          field1: {
            name: "Initial field",
            type: "number",
            min: 0,
            max: 10,
            default: 1,
          },
        },
      },
      category1: {
        name: "initial category",
        fields: {},
      },
    },
    debugTranslations: false,
    useBoost: false,
    hideTestDifficulty: false,
    defaultTestDifficulty: 4,
    useExhaustion: false,
    useHurtPenalties: false,
    useCalledShots: false,
    calledShotLocations: [],
    unarmedAbility: "",
    useSurprise: false,
    surpriseLowersHitThreshold: false,
    useDarkness: false,
    useMastery: false,
    havenRefreshCount: 0,
    havenExcludedAbilities: [],
    useConsciousnessTests: false,
    zeroRatedTests: {
      needsRating: false,
      difficultyModifier: 0,
      oneIsDamagingFailure: false,
      damageModifier: 0,
    },
    zeroRatedAttacks: {
      needsRating: false,
      difficultyModifier: 0,
      oneIsDamagingFailure: false,
      damageModifier: 0,
    },
    defaultThemeName: "",
    useMwInjuryStatus: false,
    useMwStyleAbilities: false,
    useNpcCombatBonuses: false,
    generalAbilityCategories: [{ name: "General" }],
    migrationFlags: {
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
    migrationAttempts: 0,
    migrationLastError: "",
    useTurnPassingInitiative: false,
    initiativeOrder: "ratingThenPool",
    npcsDieBelowZero: false,
    hitThresholdAbility: "",
    useDamageApplication: false,
    useGunfireOnHumans: false,
    useCriticalHits: false,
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
    walkingFireSpendAbilities: [],
    fullAutoSpendAbilities: [],
    genericOccupation: "",
    investigativeAbilityCategories: [
      { name: "Academic", iconPath: "academic.svg" },
    ],
    longNotes: [],
    mwHiddenShortNotes: [],
    mwUseAlternativeItemTypes: false,
    newNPCPacks: [],
    newPCPacks: [],
    occupationLabel: "",
    personalDetails: [],
    showEmptyInvestigativeCategories: false,
    investigativeAbilityLayout: "grouped",
    generalAbilityLayout: "grouped",
    systemMigrationVersion: "",
    // eslint-disable-next-line typescript/no-deprecated -- legacy migration fixture
    shortNotes: [],
    firstRun: true,
    awaitingPresetChoice: false,
    showNewWorldPage: false,
    offeredTrailOfCthulhuRules: false,
    settingsHistory: [],
    journalMemories: {},
    cardCategories: [],
    useStabilityRules: false,
    stabilityAbility: "",
    useSanityRules: false,
    sanityAbility: "",
    sanityCapAbility: "",
    sanityCapBase: 10,
    useStabilityStates: false,
    stabilityStates: {
      shaken: { name: "", upTo: 0 },
      shattered: { name: "", upTo: -6 },
      gone: { name: "", upTo: -12 },
    },
    useBonds: false,
    bondRebuildSpendCategory: "",
    usePillarsOfSanity: false,
    pillarLossStat: "",
    useRevelationLosses: false,
    revelationLosses: [],
    useSourcesOfStability: false,
    stabilityPerSource: 3,
    useSourceTests: false,
    sourceTestSpendCategory: "",
    useDisorders: false,
    disordersName: "",
    useTrauma: false,
    traumaTypes: [],
    useNetworkContacts: false,
    networkAbility: "",
    useCards: false,
    notifyItemAddedToActor: false,
  },
};

// const initialStateJSON = JSON.stringify(initialState, null, 2);

// no-op used later to prevent jest-diff trying to color output
const noColor = (x: string) => x;

// options for jest-diff
const diffOptions = {
  // don't colourise the diff
  aColor: noColor,
  bColor: noColor,
  changeColor: noColor,
  commonColor: noColor,
  patchColor: noColor,
  // show 3 lines of context around each change
  contextLines: 3,
  // don't show the entire object in the diff
  expand: false,
  omitAnnotationLines: true,
  // keep object keys in the original order (so key order changes will be
  // detected)
  compareKeys: () => 0,
};

// mock the reducer callbacks
const logFn = vi.fn();
const onErrorFn = vi.fn();

const slice = createSystemSlice({
  log: logFn,
  onError: onErrorFn,
});

beforeEach(() => {
  logFn.mockReset();
  onErrorFn.mockReset();
});

// we need to mock nanoid so that we can predictably generate ids
// I tried putting this in beforeAll but for some reason we weren't seeing the
// mock in the test
vi.mock("nanoid", () => {
  let count = 0;
  return {
    __esModule: true,
    nanoid: () => "id" + count++,
  };
});

afterAll(() => {
  vi.resetModules();
});

/*
 * DIFF SNAPSHOT TESTS!
 *
 * Rather than maintain a manual list of expected values,
 * we can just snapshot the diff between the initial state and the state after
 * the action is applied. This means the tests are not super brittle in the
 * event of the structure changing, but it does require you to manually check
 * the diff to make sure it's what you expect.
 *
 * The snapshots are stored in the __snapshots__ folder.
 *
 * To update the snapshots, run `npx jest -u`
 *
 * AND PLEASE CHECK THE DIFFS AFTER UPDATING! Your git tool of choice will help
 * here, so you can just compare the diffs that have changed. Yes, it might feel
 * a bit weird looking at "diffs of diffs", but you'll get the hang of it.
 */
describe("reducer", () => {
  it("should ignore unknown actions", () => {
    const result = slice.reducer(initialState, { type: "FOOEY" });
    // no point snapshotting this
    expect(result).toEqual(initialState);
  });

  it("applies modifications in a row to the latest state", () => {
    // e.g. a text box saving on blur, then a toggle, before a re-render
    const first = slice.reducer(
      initialState,
      slice.creators.modify({
        fn: (settings) => {
          settings.stabilityAbility = "Composure";
        },
      }),
    );
    const second = slice.reducer(
      first,
      slice.creators.modify({
        fn: (settings) => {
          settings.useTrauma = true;
        },
      }),
    );
    expect(second.settings.stabilityAbility).toBe("Composure");
    expect(second.settings.useTrauma).toBe(true);
    // without changing the state it started from
    expect(initialState.settings.stabilityAbility).toBe("");
  });

  it("preserves sibling equipment fields when changing a field id", () => {
    const state = structuredClone(initialState);
    const fields = state.settings.equipmentCategories["category0"].fields;
    fields["field2"] = {
      name: "Third field",
      type: "checkbox",
      default: true,
    };

    const result = slice.reducer(
      state,
      slice.creators.changeFieldId({
        categoryId: "category0",
        fieldId: "field0",
        newFieldId: "renamedField",
      }),
    );
    const resultFields =
      result.settings.equipmentCategories["category0"].fields;

    expect(Object.keys(resultFields)).toEqual([
      "renamedField",
      "field1",
      "field2",
    ]);
    expect(resultFields).toStrictEqual({
      renamedField: fields["field0"],
      field1: fields["field1"],
      field2: fields["field2"],
    });
    expect(resultFields["renamedField"]).toBe(fields["field0"]);
    expect(resultFields["field1"]).toBe(fields["field1"]);
    expect(resultFields["field2"]).toBe(fields["field2"]);
  });

  it("rejects a stat id which is already used without losing either stat", () => {
    const state = structuredClone(initialState);
    state.settings.pcStats["pcStat1"] = {
      name: "Second stat",
      default: 1,
    };

    const result = slice.reducer(
      state,
      slice.creators.setStatId({
        which: "pcStats",
        oldStatId: "pcStat0",
        newStatId: "pcStat1",
      }),
    );

    expect(result).toEqual(state);
    expect(Object.keys(result.settings.pcStats)).toEqual([
      "pcStat0",
      "pcStat1",
    ]);
    expect(onErrorFn).toHaveBeenCalledWith(
      new Error('Cannot use duplicate stat ID "pcStat1"'),
    );
  });

  it("keeps the Pillar loss stat with the stat it's about", () => {
    const state = structuredClone(initialState);
    state.settings.pillarLossStat = "pcStat0";
    const renamed = slice.reducer(
      state,
      slice.creators.setStatId({
        which: "pcStats",
        oldStatId: "pcStat0",
        newStatId: "foo",
      }),
    );
    expect(renamed.settings.pillarLossStat).toBe("foo");
    const deleted = slice.reducer(
      renamed,
      slice.creators.deleteStat({ which: "pcStats", statId: "foo" }),
    );
    expect(deleted.settings.pillarLossStat).toBe("");
  });

  it("rejects a card category id which is already used", () => {
    const state = structuredClone(initialState);
    state.settings.cardCategories = [
      {
        id: "first",
        singleName: "First",
        pluralName: "First",
        threshold: 3,
        thresholdType: "none",
      },
      {
        id: "second",
        singleName: "Second",
        pluralName: "Second",
        threshold: 3,
        thresholdType: "none",
      },
    ];

    const result = slice.reducer(
      state,
      slice.creators.setCardCategoryId({ id: "first", newId: "second" }),
    );

    expect(result).toEqual(state);
    expect(result.settings.cardCategories.map(({ id }) => id)).toEqual([
      "first",
      "second",
    ]);
    expect(onErrorFn).toHaveBeenCalledWith(
      new Error('Cannot use duplicate card category ID "second"'),
    );
  });

  it("does not overwrite an existing generated stat id when adding a stat", () => {
    const state = structuredClone(initialState);
    state.settings.pcStats["stat2"] = {
      name: "Existing stat",
      default: 2,
    };

    const result = slice.reducer(
      state,
      slice.creators.addStat({ which: "pcStats" }),
    );

    expect(result.settings.pcStats["stat2"]).toEqual({
      name: "Existing stat",
      default: 2,
    });
    expect(result.settings.pcStats["stat3"]).toEqual({ name: "", default: 0 });
    expect(Object.keys(result.settings.pcStats)).toHaveLength(3);
    expect(onErrorFn).not.toHaveBeenCalled();
  });

  it.each<TestTuple>([
    [
      "set a value using setSome",
      slice.creators.setSome({ newSettings: { genericOccupation: "foo" } }),
    ],
    ["add a category", slice.creators.addCategory()],
    ["delete a category", slice.creators.deleteCategory({ id: "category0" })],
    [
      "rename a category",
      slice.creators.renameCategory({ id: "category0", newName: "foo" }),
    ],
    [
      "change a category id",
      slice.creators.changeCategoryId({
        oldCategoryId: "category0",
        newCategoryId: "foo",
      }),
    ],
    [
      "move a category up",
      slice.creators.moveCategoryUp({ categoryId: "category1" }),
    ],
    [
      "move a category down",
      slice.creators.moveCategoryDown({ categoryId: "category0" }),
    ],
    ["add a field", slice.creators.addField({ categoryId: "category0" })],
    [
      "delete a field",
      slice.creators.deleteField({
        categoryId: "category0",
        fieldId: "field0",
      }),
    ],
    [
      "rename a field",
      slice.creators.renameField({
        categoryId: "category0",
        fieldId: "field0",
        newName: "foo",
      }),
    ],
    [
      "change a field id",
      slice.creators.changeFieldId({
        categoryId: "category0",
        fieldId: "field0",
        newFieldId: "foo",
      }),
    ],
    [
      "set a field type",
      slice.creators.setFieldType({
        categoryId: "category0",
        fieldId: "field0",
        newType: "number",
      }),
    ],
    [
      "set a field default",
      slice.creators.setFieldDefault({
        categoryId: "category0",
        fieldId: "field0",
        newDefault: "foo",
      }),
    ],
    [
      "make a field visible to Limited users",
      slice.creators.setFieldVisibleToLimited({
        categoryId: "category0",
        fieldId: "field0",
        visibleToLimited: true,
      }),
    ],
    [
      "set a field minimum",
      slice.creators.setFieldMin({
        categoryId: "category0",
        fieldId: "field1",
        newMin: 2,
      }),
    ],
    [
      "set a field maximum",
      slice.creators.setFieldMax({
        categoryId: "category0",
        fieldId: "field1",
        newMax: 2,
      }),
    ],
    [
      "apply a preset",
      slice.creators.applyPreset({
        preset: pathOfCthulhuPreset,
        presetId: "pathOfCthulhu",
      }),
    ],
    [
      "add a stat",
      slice.creators.addStat({
        which: "pcStats",
      }),
    ],
    [
      "set a stat minimum",
      slice.creators.setStatMin({
        which: "pcStats",
        statId: "pcStat0",
        newMin: 1,
      }),
    ],
    [
      "set a stat maximum",
      slice.creators.setStatMax({
        which: "pcStats",
        statId: "pcStat0",
        newMax: 1,
      }),
    ],
    [
      "move a field up",
      slice.creators.moveFieldUp({
        categoryId: "category0",
        fieldId: "field1",
      }),
    ],
    [
      "move a field down",
      slice.creators.moveFieldDown({
        categoryId: "category0",
        fieldId: "field0",
      }),
    ],
    [
      "reorder categories",
      slice.creators.setCategoryOrder({
        newOrder: ["category1", "category0"],
      }),
    ],
    [
      "reorder fields",
      slice.creators.setFieldOrder({
        categoryId: "category0",
        newOrder: ["field1", "field0"],
      }),
    ],
    [
      "reorder stats",
      slice.creators.setStatOrder({
        which: "pcStats",
        newOrder: ["pcStat0"],
      }),
    ],
    [
      "set a stat default",
      slice.creators.setStatDefault({
        which: "pcStats",
        statId: "pcStat0",
        newDefault: 1,
      }),
    ],
    [
      "set a stat name",
      slice.creators.setStatName({
        which: "pcStats",
        statId: "pcStat0",
        newName: "foo",
      }),
    ],
    [
      "delete a stat",
      slice.creators.deleteStat({
        which: "pcStats",
        statId: "pcStat0",
      }),
    ],
    [
      "set a stat id",
      slice.creators.setStatId({
        which: "pcStats",
        oldStatId: "pcStat0",
        newStatId: "foo",
      }),
    ],
  ])("should %s", (name, action) => {
    // * why snapshots of diffs?
    //   * they're smaller and easier to read than snapshotting the entire
    //     output object. You can peruse the snapshots file and see the
    //     *changes* caused by the action, rather than the entire state.
    // * why a patch formatted diff?
    //   * first attempt used an object diff (from `just-diff`) but that does
    //     not detect changes in key order.
    const result = slice.reducer(initialState, action);
    const diffs = diff(initialState, result, diffOptions);
    expect(diffs).toMatchSnapshot();
    expect(onErrorFn).not.toHaveBeenCalled();
    expect(logFn).toHaveBeenCalledTimes(1);
    expect(logFn).toHaveBeenCalledWith(action, initialState, result);
  });

  // error cases
  it.each<TestTuple>([
    [
      "moving a category up when it's already at the top",
      slice.creators.moveCategoryUp({ categoryId: "category0" }),
    ],
    [
      "moving a category down when it's already at the bottom",
      slice.creators.moveCategoryDown({ categoryId: "category1" }),
    ],
    [
      "moving a field up when it's already at the top",
      slice.creators.moveFieldUp({
        categoryId: "category0",
        fieldId: "field0",
      }),
    ],
    [
      "moving a field down when it's already at the bottom",
      slice.creators.moveFieldDown({
        categoryId: "category0",
        fieldId: "field1",
      }),
    ],
    [
      "reordering categories with a missing key",
      slice.creators.setCategoryOrder({ newOrder: ["category1"] }),
    ],
    [
      "reordering fields with an unknown key",
      slice.creators.setFieldOrder({
        categoryId: "category0",
        newOrder: ["field1", "nope"],
      }),
    ],
    [
      "setting a field minimum to a value greater than its maximum",
      slice.creators.setFieldMin({
        categoryId: "category0",
        fieldId: "field1",
        newMin: 20,
      }),
    ],
    [
      "setting a stat minimum to a value greater than its maximum",
      slice.creators.setStatMin({
        which: "pcStats",
        statId: "pcStat0",
        newMin: 20,
      }),
    ],
    [
      "setting a stat maximum to a value less than its minimum",
      slice.creators.setStatMax({
        which: "pcStats",
        statId: "pcStat0",
        newMax: -10,
      }),
    ],
    [
      "changing a catrgory id to one that already exists",
      slice.creators.changeCategoryId({
        oldCategoryId: "category0",
        newCategoryId: "category1",
      }),
    ],
    [
      "changing a field id to one that already exists",
      slice.creators.changeFieldId({
        categoryId: "category0",
        fieldId: "field0",
        newFieldId: "field1",
      }),
    ],
    [
      "setting a numeric default for a string field",
      slice.creators.setFieldDefault({
        categoryId: "category0",
        fieldId: "field0",
        newDefault: 1,
      }),
    ],
    [
      "setting a boolean default for a string field",
      slice.creators.setFieldDefault({
        categoryId: "category0",
        fieldId: "field0",
        newDefault: true,
      }),
    ],
    [
      "setting a string default for a numeric field",
      slice.creators.setFieldDefault({
        categoryId: "category0",
        fieldId: "field1",
        newDefault: "foo",
      }),
    ],
    [
      "setting a boolean default for a numeric field",
      slice.creators.setFieldDefault({
        categoryId: "category0",
        fieldId: "field1",
        newDefault: true,
      }),
    ],
    [
      "deliberately throwing an error",
      slice.creators.throwError({
        message: "foo",
      }),
    ],
  ])("should error when %s", (name, action) => {
    const result = slice.reducer(initialState, action);
    expect(result).toEqual(initialState);
    expect(logFn).not.toHaveBeenCalled();
    expect(onErrorFn).toHaveBeenCalledTimes(1);
  });
});

describe("resetToPreset", () => {
  const preset = {
    ...pathOfCthulhuPreset,
    useBoost: true,
    pillarLossStat: "sanityLost",
    pcStats: { sanityLost: { name: "Sanity lost", default: 0 } },
  };
  const { reducer, creators } = createSystemSlice({
    log: vi.fn(),
    onError: (e) => {
      throw e;
    },
  });

  it("only changes the settings it's given", () => {
    const { settings } = reducer(
      initialState,
      creators.resetToPreset({ values: preset, keys: ["useBoost"] }),
    );
    expect(settings).toEqual({ ...initialState.settings, useBoost: true });
  });

  it("doesn't leave pillars using a stat that's gone", () => {
    const state = {
      settings: { ...initialState.settings, pillarLossStat: "pcStat0" },
    };
    const { settings } = reducer(
      state,
      creators.resetToPreset({ values: preset, keys: ["pcStats"] }),
    );
    expect(settings.pcStats).toEqual(preset.pcStats);
    expect(settings.pillarLossStat).toBe("sanityLost");
  });

  it("leaves the preset itself alone", () => {
    for (const action of [
      creators.resetToPreset({ values: preset, keys: ["pcStats"] }),
      creators.applyPreset({ preset, presetId: "test" }),
    ]) {
      const { settings } = reducer(initialState, action);
      expect(settings.pcStats).toEqual(preset.pcStats);
      expect(settings.pcStats).not.toBe(preset.pcStats);
    }
    expect(Object.isFrozen(preset.pcStats)).toBe(false);
    expect(Object.isFrozen(preset.pcStats.sanityLost)).toBe(false);
  });

  it("leaves alone what presets don't have", () => {
    const { settings } = reducer(
      initialState,
      creators.resetToPreset({ values: preset, keys: ["customThemePath"] }),
    );
    expect(settings).toEqual(initialState.settings);
  });

  it("doesn't take a stat for Pillars that isn't there", () => {
    const state = {
      settings: { ...initialState.settings, pillarLossStat: "pcStat0" },
    };
    const { settings } = reducer(
      state,
      creators.resetToPreset({
        values: { ...preset, pillarLossStat: "missing" },
        keys: ["pcStats"],
      }),
    );
    expect(settings.pillarLossStat).toBe("");
  });

  it("remembers what the preset had for anything that's invalid now", () => {
    const presetBaseline = {
      presetId: "test",
      values: { occupationLabel: "Job", useBoost: false },
    };
    const { settings } = reducer(
      {
        settings: {
          ...initialState.settings,
          systemPreset: "test",
          presetBaseline,
        },
      },
      creators.updateFromPreset({ values: { useBoost: true }, keys: [] }),
    );
    expect(settings.presetBaseline).toEqual({
      presetId: "test",
      values: { occupationLabel: "Job", useBoost: true },
    });
  });

  it("takes what's wanted from an updated preset, and is done with the rest", () => {
    const state = {
      settings: { ...initialState.settings, systemPreset: "test" },
    };
    const { settings } = reducer(
      state,
      creators.updateFromPreset({
        values: { useBoost: true, useCards: true },
        keys: ["useBoost"],
      }),
    );
    expect(settings).toEqual({
      ...state.settings,
      useBoost: true,
      presetBaseline: {
        presetId: "test",
        values: { useBoost: true, useCards: true },
      },
    });
  });
});
