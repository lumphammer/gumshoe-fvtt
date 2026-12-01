import { describe, expect, it } from "vitest";

import type { SettingsView } from "../../settings/settingsView";
import {
  getAbilityListIn,
  getAbilityRowsIn,
  getAbilityRowsLayoutIn,
  getCategorizedAbilitiesIn,
  getPushPoolIn,
  getPushPoolWarningKeysIn,
  getTrackerAbilitiesIn,
  hasRegularInvestigativeAbilitiesIn,
  sumRatingsIn,
} from "./abilitiesDerived";
import type { ItemView } from "./pcDerived";

const settings = {
  investigativeAbilityCategories: [
    { name: "Academic" },
    { name: "Interpersonal" },
  ],
  generalAbilityCategories: [{ name: "General" }],
  // the forgiving rule: nothing is hidden unless it asks to be
  zeroRatedTests: {
    needsRating: false,
    difficultyModifier: 0,
    oneIsDamagingFailure: false,
    damageModifier: 0,
  },
} as unknown as SettingsView;

const ownRules = {
  useWorldRules: false,
  difficultyModifier: 0,
  oneIsDamagingFailure: false,
  damageModifier: 0,
};

const item = <T extends ItemView["type"]>(
  type: T,
  name: string,
  system: Extract<ItemView, { type: T }>["system"],
) => ({ _id: name, name, type, system }) as Extract<ItemView, { type: T }>;

const names = (abilities: Record<string, ItemView[]>) =>
  Object.fromEntries(
    Object.entries(abilities).map(([cat, items]) => [
      cat,
      items.map((i) => i.name),
    ]),
  );

describe("getCategorizedAbilitiesIn", () => {
  const items = [
    item("investigativeAbility", "Law", { categoryId: "Academic", rating: 1 }),
    item("investigativeAbility", "Odd", { categoryId: "Other", rating: 1 }),
    item("investigativeAbility", "Hidden", {
      categoryId: "Academic",
      rating: 0,
      hideIfZeroRated: true,
    }),
    item("generalAbility", "Athletics", { categoryId: "General", rating: 3 }),
    item("generalAbility", "Push", {
      categoryId: "General",
      rating: 2,
      isPushPool: true,
    }),
    item("generalAbility", "Loose", { categoryId: "", rating: 1 }),
    item("generalAbility", "Unusable", {
      categoryId: "General",
      rating: 0,
      zeroRated: { ...ownRules, needsRating: true },
    }),
    item("generalAbility", "Usable", {
      categoryId: "General",
      rating: 0,
      zeroRated: { ...ownRules, needsRating: false },
    }),
    item("weapon", "Knife", {}),
  ];

  it("puts every ability in its category, the settings' first", () => {
    const { investigativeAbilities, generalAbilities } =
      getCategorizedAbilitiesIn(
        items,
        { hideZeroRated: false, hidePushPool: false },
        settings,
      );
    expect(names(investigativeAbilities)).toEqual({
      Academic: ["Law", "Hidden"],
      Interpersonal: [],
      Other: ["Odd"],
    });
    expect(names(generalAbilities)).toEqual({
      General: ["Athletics", "Push", "Unusable", "Usable"],
      Uncategorised: ["Loose"],
    });
  });

  it("can hide zero-rated abilities that ask to be, and the push pool", () => {
    const { investigativeAbilities, generalAbilities } =
      getCategorizedAbilitiesIn(
        items,
        { hideZeroRated: true, hidePushPool: true },
        settings,
      );
    expect(names(investigativeAbilities)["Academic"]).toEqual(["Law"]);
    expect(names(generalAbilities)["General"]).toEqual(["Athletics", "Usable"]);
  });

  it("hides zero-rated general abilities the world's rules say can't be tested", () => {
    const unforgiving = {
      ...settings,
      zeroRatedTests: { ...settings.zeroRatedTests, needsRating: true },
    } as SettingsView;
    const { generalAbilities } = getCategorizedAbilitiesIn(
      [
        item("generalAbility", "Rated", { categoryId: "General", rating: 1 }),
        item("generalAbility", "Unrated", {
          categoryId: "General",
          rating: 0,
          zeroRated: { ...ownRules, useWorldRules: true, needsRating: false },
        }),
        item("generalAbility", "Own rules", {
          categoryId: "General",
          rating: 0,
          zeroRated: { ...ownRules, needsRating: false },
        }),
      ],
      { hideZeroRated: true, hidePushPool: false },
      unforgiving,
    );
    expect(names(generalAbilities)["General"]).toEqual(["Rated", "Own rules"]);
  });

  it("keeps a zero-rated Stability while there are trauma tests to make", () => {
    const stability = item("generalAbility", "Stability", {
      categoryId: "General",
      rating: 0,
    });
    const unforgiving = {
      ...settings,
      zeroRatedTests: { ...settings.zeroRatedTests, needsRating: true },
      stabilityAbility: "Stability",
      useStabilityRules: true,
      useTrauma: true,
      traumaTypes: [{ id: "violence", name: "Violence" }],
    } as unknown as SettingsView;
    const shown = (s: SettingsView) =>
      names(
        getCategorizedAbilitiesIn(
          [stability],
          { hideZeroRated: true, hidePushPool: false },
          s,
        ).generalAbilities,
      )["General"];
    expect(shown(unforgiving)).toEqual(["Stability"]);
    expect(shown({ ...unforgiving, useTrauma: false })).toEqual([]);
  });
});

describe("push pools", () => {
  it("finds the push pool, and warns about how they're set up", () => {
    const pool = item("generalAbility", "Push", { isPushPool: true });
    const quickShock = item("investigativeAbility", "Fast", {
      isQuickShock: true,
    });
    expect(getPushPoolIn([quickShock, pool])).toBe(pool);
    expect(getPushPoolIn([quickShock])).toBeUndefined();
    expect(getPushPoolWarningKeysIn([pool, quickShock])).toEqual([]);
    expect(getPushPoolWarningKeysIn([quickShock])).not.toEqual([]);
    expect(getPushPoolWarningKeysIn([pool, pool])).not.toEqual([]);
  });
});

describe("getTrackerAbilitiesIn", () => {
  it("lists abilities with trackers, the push pool first, then by name", () => {
    const items = [
      item("generalAbility", "Health", { showTracker: true }),
      item("generalAbility", "Athletics", { showTracker: false }),
      item("investigativeAbility", "Cop Talk", { showTracker: true }),
      item("generalAbility", "Push", { showTracker: true, isPushPool: true }),
      item("equipment", "Torch", { showTracker: true }),
    ];
    expect(getTrackerAbilitiesIn(items).map((i) => i.name)).toEqual([
      "Push",
      "Cop Talk",
      "Health",
    ]);
  });
});

describe("ability rows", () => {
  const abilities = {
    Academic: [
      item("investigativeAbility", "Law", { rating: 2 }),
      item("investigativeAbility", "Art", { rating: 1, isQuickShock: true }),
    ],
    General: [item("generalAbility", "Athletics", { rating: 4 })],
  };

  it("lists each category's abilities by name", () => {
    expect(getAbilityRowsIn(abilities)).toEqual({
      Academic: [
        { id: "Art", isQuickShock: true },
        { id: "Law", isQuickShock: false },
      ],
      General: [{ id: "Athletics", isQuickShock: false }],
    });
  });

  it("adds up their ratings", () => {
    expect(sumRatingsIn(abilities)).toBe(7);
  });

  it("knows whether any investigative ability isn't quick-shock", () => {
    expect(hasRegularInvestigativeAbilitiesIn(abilities.Academic)).toBe(true);
    expect(
      hasRegularInvestigativeAbilitiesIn(abilities.Academic.slice(1)),
    ).toBe(false);
  });
});

describe("ability lists", () => {
  const abilities = {
    Academic: [
      item("investigativeAbility", "Law", { rating: 2 }),
      item("investigativeAbility", "Art", { rating: 1, isQuickShock: true }),
    ],
    Interpersonal: [item("investigativeAbility", "Bargain", { rating: 1 })],
    // not in the settings: an ability's own category
    Occult: [item("investigativeAbility", "Cthulhu Mythos", { rating: 1 })],
  };
  const categories = [
    { name: "Academic", iconPath: "academic.svg" },
    { name: "Interpersonal" },
    { name: "Technical", iconPath: "technical.svg" },
  ];

  it("lists every category's abilities together by name, with icons", () => {
    expect(getAbilityListIn(abilities, categories)).toEqual([
      {
        id: "Art",
        isQuickShock: true,
        category: { name: "Academic", iconPath: "academic.svg" },
      },
      {
        id: "Bargain",
        isQuickShock: false,
        category: { name: "Interpersonal" },
      },
      {
        id: "Cthulhu Mythos",
        isQuickShock: false,
        category: { name: "Occult" },
      },
      {
        id: "Law",
        isQuickShock: false,
        category: { name: "Academic", iconPath: "academic.svg" },
      },
    ]);
  });

  it("groups or lists them as the layout says", () => {
    expect(getAbilityRowsLayoutIn(abilities, "grouped", categories)).toEqual({
      kind: "grouped",
      groups: getAbilityRowsIn(abilities),
    });
    expect(getAbilityRowsLayoutIn(abilities, "list", categories)).toEqual({
      kind: "list",
      rows: getAbilityListIn(abilities, categories),
      showIcons: true,
      // every category with an icon, whether or not it has abilities
      legend: [
        { name: "Academic", iconPath: "academic.svg" },
        { name: "Technical", iconPath: "technical.svg" },
      ],
    });
  });

  it("shows no icons, or legend, when none of the listed abilities has one", () => {
    // Technical has an icon, but no abilities here
    const { Interpersonal, Occult } = abilities;
    expect(
      getAbilityRowsLayoutIn({ Interpersonal, Occult }, "list", categories),
    ).toEqual({
      kind: "list",
      rows: getAbilityListIn({ Interpersonal, Occult }, categories),
      showIcons: false,
      legend: [],
    });
  });
});
