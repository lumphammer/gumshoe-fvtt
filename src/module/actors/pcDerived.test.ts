import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../functions/getTranslated", () => ({
  getTranslated: (text: string, values: Record<string, string> = {}) =>
    `${text} ${JSON.stringify(values)}`,
}));

import type { SettingsView } from "../../settings/settingsView";
import type { ItemView, PCView } from "./pcDerived";
import {
  findHealthAbilityIn,
  getAdaptationProgressIn,
  getContactPointsIn,
  getNetworkAbilityIn,
  getNetworkContactsIn,
  getPersonalDetailsInSlotIn,
  getStabilityViewIn,
  getAdaptedTraumaNamesIn,
  getBondCapIn,
  getBondPointsOf,
  getBondsIn,
  getNeglectableBondsIn,
  getRebuildSpendAbilitiesIn,
  getReformableBondsIn,
  getStabilityTestDifficultyIn,
  getRatingCapIn,
  getRatingCapsIn,
  getStabilityStateIn,
  getSupportsIn,
  getTeamCrisisDifficultyIn,
  getTeamCrisisDifficultyModifiersIn,
  getTraumaTestDifficultyIn,
  isAdaptedToIn,
  getAttackConditionsIn,
  getSpendConditionsIn,
  getTestConditionsIn,
  hasHurtPenaltiesIn,
  isExhaustedIn,
} from "./pcDerived";

const violence = {
  id: "violence",
  name: "Violence",
  difficulty: 3,
  adaptedDifficulty: 2,
  causesSanityLoss: false,
  useAdaptation: true,
  cappedAbilities: ["Sympathy"],
  capsBonds: false,
  refreshPenalty: 0,
};

const settings = {
  useStabilityRules: true,
  useStabilityStates: true,
  useBonds: true,
  useTrauma: true,
  useSanityRules: true,
  stabilityAbility: "Stability",
  stabilityStates: {
    shaken: { name: "Shaken", upTo: 0 },
    shattered: { name: "Shattered", upTo: -6 },
    gone: { name: "Gone", upTo: -12 },
  },
  traumaTypes: [violence],
  sanityAbility: "Sanity",
  sanityCapBase: 10,
  sanityCapAbility: "Cthulhu Mythos",
  networkAbility: "Network",
  useExhaustion: false,
  useSurprise: false,
} as unknown as SettingsView;

const item = <T extends ItemView["type"]>(
  type: T,
  name: string,
  system: Extract<ItemView, { type: T }>["system"],
) => ({ _id: name, name, type, system }) as Extract<ItemView, { type: T }>;

const pc = (
  items: ItemView[],
  adaptations: Record<string, number> = {},
): PCView => ({ system: { adaptations }, items });

const exhaustedEffect = { statuses: ["exhausted"], disabled: false };

beforeEach(() => {
  vi.stubGlobal("game", { i18n: { lang: "en" } });
});

describe("getStabilityStateIn", () => {
  it("is the state of the Stability ability's pool", () => {
    const stability = (pool: number) =>
      pc([item("generalAbility", "Stability", { pool })]);
    expect(getStabilityStateIn(stability(5), settings)).toBe("steady");
    expect(getStabilityStateIn(stability(0), settings)).toBe("shaken");
    expect(getStabilityStateIn(stability(-7), settings)).toBe("shattered");
    expect(getStabilityStateIn(stability(-12), settings)).toBe("gone");
  });

  it("is null with no Stability ability, or states off", () => {
    expect(getStabilityStateIn(pc([]), settings)).toBeNull();
    expect(
      getStabilityStateIn(
        pc([item("generalAbility", "Stability", { pool: 0 })]),
        { ...settings, useStabilityStates: false },
      ),
    ).toBeNull();
  });
});

describe("rating caps", () => {
  it("caps abilities capped by an adaptation", () => {
    const adapted = pc([], { violence: 3 });
    expect(isAdaptedToIn(adapted, "violence", settings)).toBe(true);
    expect(getRatingCapIn(adapted, "Sympathy", settings)).toBe(1);
    expect(getRatingCapsIn(adapted, "Sympathy", settings)[0]?.reason).toBe(
      'AdaptedToTrauma {"Trauma":"Violence"}',
    );
    expect(getRatingCapIn(adapted, "Athletics", settings)).toBeNull();
    expect(getRatingCapIn(pc([]), "Sympathy", settings)).toBeNull();
  });

  it("caps Sanity by the cap ability's rating", () => {
    const mythos = pc([
      item("investigativeAbility", "Cthulhu Mythos", { rating: 3 }),
    ]);
    expect(getRatingCapIn(mythos, "Sanity", settings)).toBe(7);
    expect(
      getRatingCapIn(mythos, "Sanity", { ...settings, useSanityRules: false }),
    ).toBeNull();
  });
});

describe("Pillars of Sanity and Sources of Stability", () => {
  it("are apart, by name, with the lost ones last", () => {
    const items = [
      item("pillarOfSanity", "Human dignity", { isLost: true }),
      item("sourceOfStability", "Alice", { isLost: false }),
      item("pillarOfSanity", "Scientific progress", { isLost: false }),
      item("pillarOfSanity", "Boston University", { isLost: false }),
    ];
    const names = (type: "pillarOfSanity" | "sourceOfStability") =>
      getSupportsIn(items, type).map(({ name }) => name);
    expect(names("pillarOfSanity")).toEqual([
      "Boston University",
      "Scientific progress",
      "Human dignity",
    ]);
    expect(names("sourceOfStability")).toEqual(["Alice"]);
  });
});

describe("Bonds", () => {
  it("are in display order: ordinary first, then DELTA GREEN, by name", () => {
    const items = [
      item("bond", "Zoe", { points: 5, isDeltaGreen: false }),
      item("bond", "Handler", { points: 5, isDeltaGreen: true }),
      item("generalAbility", "Athletics", {}),
      item("bond", "Alex", { points: -1, isDeltaGreen: false }),
    ];
    expect(getBondsIn(items).map((bond) => bond.name)).toEqual([
      "Alex",
      "Zoe",
      "Handler",
    ]);
    expect(getBondPointsOf(items[0])).toEqual({
      points: 5,
      isBroken: false,
    });
    expect(getBondPointsOf(items[3])).toEqual({
      points: -1,
      isBroken: true,
    });
  });
});

describe("establishing a Bond", () => {
  const items = [
    item("bond", "Zoe", { points: 5, isDeltaGreen: false }),
    item("bond", "Handler", { points: 5, isDeltaGreen: true }),
    item("bond", "Alex", { points: -1, isDeltaGreen: false }),
    item("bond", "Old Handler", { points: -1, isDeltaGreen: true }),
    item("investigativeAbility", "Reassurance", {
      categoryId: "Interpersonal",
      rating: 2,
    }),
    item("investigativeAbility", "Flattery", {
      categoryId: "Interpersonal",
      rating: 1,
    }),
    item("investigativeAbility", "Bureaucracy", {
      categoryId: "Interpersonal",
      rating: 0,
    }),
    item("investigativeAbility", "Accounting", {
      categoryId: "Academic",
      rating: 3,
    }),
  ];
  const names = (list: ItemView[]) => list.map((i) => i.name);

  it("neglects ordinary Bonds that aren't broken", () => {
    expect(names(getNeglectableBondsIn(items))).toEqual(["Zoe"]);
  });

  it("re-forms ordinary Bonds that are broken", () => {
    expect(names(getReformableBondsIn(items))).toEqual(["Alex"]);
  });

  it("spends abilities rated in the setting's category, by name", () => {
    const s = { bondRebuildSpendCategory: "Interpersonal" } as SettingsView;
    expect(names(getRebuildSpendAbilitiesIn(items, s))).toEqual([
      "Flattery",
      "Reassurance",
    ]);
    expect(
      names(
        getRebuildSpendAbilitiesIn(items, {
          bondRebuildSpendCategory: "Academic",
        } as SettingsView),
      ),
    ).toEqual(["Accounting"]);
  });
});

describe("adaptations and the Bond cap", () => {
  const capping = {
    ...violence,
    id: "helplessness",
    name: "Helplessness",
    capsBonds: true,
  };
  const s = { ...settings, traumaTypes: [violence, capping] } as SettingsView;

  it("names what the Agent has adapted to", () => {
    const adapted = pc([], { violence: 3, helplessness: 3 });
    expect(getAdaptedTraumaNamesIn(adapted, undefined, s)).toEqual([
      "Violence",
      "Helplessness",
    ]);
    expect(
      getAdaptedTraumaNamesIn(adapted, (type) => type.capsBonds, s),
    ).toEqual(["Helplessness"]);
    expect(
      getAdaptedTraumaNamesIn(pc([], { violence: 2 }), undefined, s),
    ).toEqual([]);
  });

  it("caps Bonds at 2 when adapted to something that caps them", () => {
    expect(getBondCapIn(pc([], { helplessness: 3 }), s)).toBe(2);
    expect(getBondCapIn(pc([], { violence: 3 }), s)).toBeGreaterThan(2);
  });
});

describe("getStabilityTestDifficultyIn", () => {
  it("is 1 more while Shaken or worse", () => {
    const stability = (pool: number) =>
      pc([item("generalAbility", "Stability", { pool })]);
    expect(getStabilityTestDifficultyIn(stability(5), 4, settings)).toBe(4);
    expect(getStabilityTestDifficultyIn(stability(0), 4, settings)).toBe(5);
    expect(
      getStabilityTestDifficultyIn(stability(0), 4, {
        ...settings,
        useStabilityStates: false,
      }),
    ).toBe(4);
  });
});

describe("findHealthAbilityIn", () => {
  it("prefers the ability linked to the health resource", () => {
    const linked = item("generalAbility", "Vigour", {
      linkToResource: true,
      resourceId: "health",
    });
    const named = item("generalAbility", "Health", {});
    expect(findHealthAbilityIn([named, linked])).toBe(linked);
    expect(findHealthAbilityIn([named])).toBe(named);
    expect(findHealthAbilityIn([])).toBeUndefined();
  });
});

describe("getTraumaTestDifficultyIn", () => {
  it("is the trauma's Difficulty, less if adapted, more if Shaken", () => {
    const stability = (pool: number) =>
      item("generalAbility", "Stability", { pool });
    expect(
      getTraumaTestDifficultyIn(pc([stability(5)]), violence, settings),
    ).toBe(3);
    expect(
      getTraumaTestDifficultyIn(
        pc([stability(5)], { violence: 3 }),
        violence,
        settings,
      ),
    ).toBe(2);
    expect(
      getTraumaTestDifficultyIn(pc([stability(0)]), violence, settings),
    ).toBe(4);
    expect(getTraumaTestDifficultyIn(pc([]), violence, settings)).toBeNull();
  });

  it("is 1 more while Exhausted", () => {
    const agent = {
      ...pc([item("generalAbility", "Stability", { pool: 0 })]),
      effects: [exhaustedEffect],
    };
    expect(
      getTraumaTestDifficultyIn(agent, violence, {
        ...settings,
        useExhaustion: true,
      }),
    ).toBe(5);
    expect(getTraumaTestDifficultyIn(agent, violence, settings)).toBe(4);
  });
});

describe("isExhaustedIn", () => {
  const on = { ...settings, useExhaustion: true };
  it("is Exhausted with the status, and the rule on", () => {
    const agent = { ...pc([]), effects: [exhaustedEffect] };
    expect(isExhaustedIn(agent, on)).toBe(true);
    expect(isExhaustedIn(agent, settings)).toBe(false);
  });
  it("isn't without the status, or with it disabled", () => {
    expect(isExhaustedIn(pc([]), on)).toBe(false);
    expect(
      isExhaustedIn({ ...pc([]), effects: [{ statuses: ["hurt"] }] }, on),
    ).toBe(false);
    expect(
      isExhaustedIn(
        { ...pc([]), effects: [{ ...exhaustedEffect, disabled: true }] },
        on,
      ),
    ).toBe(false);
  });
});

describe("hasHurtPenaltiesIn", () => {
  const on = {
    ...settings,
    useHurtPenalties: true,
    useWoundStatusEffects: true,
  };
  const hurtEffect = { statuses: ["hurt"], disabled: false };
  const health = (pool: number) =>
    pc([item("generalAbility", "Health", { pool })]);

  it("goes by the status, if statuses follow Health", () => {
    const agent = { ...health(5), effects: [hurtEffect] };
    expect(hasHurtPenaltiesIn(agent, on)).toBe(true);
    expect(hasHurtPenaltiesIn(health(-3), on)).toBe(false);
    expect(
      hasHurtPenaltiesIn(
        { ...agent, effects: [{ ...hurtEffect, disabled: true }] },
        on,
      ),
    ).toBe(false);
  });
  it("goes by Health, if they don't", () => {
    const byHealth = { ...on, useWoundStatusEffects: false };
    expect(hasHurtPenaltiesIn(health(-3), byHealth)).toBe(true);
    expect(hasHurtPenaltiesIn(health(3), byHealth)).toBe(false);
    expect(hasHurtPenaltiesIn(pc([]), byHealth)).toBe(false);
  });
  it("goes by the Health resource, without a Health ability", () => {
    const byHealth = { ...on, useWoundStatusEffects: false };
    const withResource = (value: number, items: ItemView[] = []) => ({
      items,
      system: { resources: { health: { value } } },
    });
    expect(hasHurtPenaltiesIn(withResource(-3), byHealth)).toBe(true);
    expect(hasHurtPenaltiesIn(withResource(3), byHealth)).toBe(false);
    // the ability wins
    expect(
      hasHurtPenaltiesIn(
        withResource(-3, [item("generalAbility", "Health", { pool: 5 })]),
        byHealth,
      ),
    ).toBe(false);
  });
  it("needs the rule on", () => {
    const agent = { ...health(-3), effects: [hurtEffect] };
    expect(hasHurtPenaltiesIn(agent, { ...on, useHurtPenalties: false })).toBe(
      false,
    );
  });
  it("makes Stability tests harder, but not rebuilding Bonds", () => {
    const agent = {
      ...pc([item("generalAbility", "Stability", { pool: 5 })]),
      effects: [hurtEffect],
    };
    expect(getTeamCrisisDifficultyIn(agent, on)).toBe(5);
    expect(getTraumaTestDifficultyIn(agent, violence, on)).toBe(
      violence.difficulty + 1,
    );
    expect(getStabilityTestDifficultyIn(agent, 4, on)).toBe(4);
  });
});

describe("conditions, to warn about before a roll", () => {
  const on = {
    ...settings,
    useExhaustion: true,
    useHurtPenalties: true,
    useWoundStatusEffects: true,
  };
  const wreck = {
    ...pc([
      item("generalAbility", "Stability", { pool: -1 }),
      item("generalAbility", "Health", { pool: -1 }),
    ]),
    type: "pc" as const,
    effects: [exhaustedEffect, { statuses: ["hurt"] }],
  };
  const kinds = (modifiers: { kind: string }[]) =>
    modifiers.map(({ kind }) => kind);

  it("on tests: all of them, but not Hurt on Health", () => {
    expect(kinds(getTestConditionsIn(wreck, "Athletics", on))).toEqual([
      "stabilityState",
      "exhausted",
      "hurt",
    ]);
    expect(kinds(getTestConditionsIn(wreck, "Health", on))).toEqual([
      "stabilityState",
      "exhausted",
    ]);
  });
  it("on Investigative spends: not Exhausted", () => {
    expect(kinds(getSpendConditionsIn(wreck, on))).toEqual([
      "stabilityState",
      "hurt",
    ]);
  });
  it("on attacks: not Shaken, and Hurt whether or not it affects tests", () => {
    const off = { ...on, useHurtPenalties: false };
    expect(kinds(getAttackConditionsIn(wreck, off))).toEqual([
      "exhausted",
      "hurt",
    ]);
  });
  it("surprise is on tests and attacks, but not spends or team crises", () => {
    const surprised = {
      ...pc([]),
      type: "pc" as const,
      effects: [{ statuses: ["surprised"] }],
    };
    const rules = { ...settings, useSurprise: true };
    expect(getTestConditionsIn(surprised, "Athletics", rules)).toEqual([
      { kind: "surprised", amount: 2 },
    ]);
    expect(kinds(getAttackConditionsIn(surprised, rules))).toEqual([
      "surprised",
    ]);
    expect(getSpendConditionsIn(surprised, rules)).toEqual([]);
    expect(getTeamCrisisDifficultyModifiersIn(surprised, rules)).toEqual([]);
    expect(getTestConditionsIn(surprised, "Athletics", settings)).toEqual([]);
  });
  it("NPCs aren't Shaken", () => {
    const npc = { ...wreck, type: "npc" as const };
    expect(kinds(getTestConditionsIn(npc, "Athletics", on))).toEqual([
      "exhausted",
      "hurt",
    ]);
  });
});

describe("getTeamCrisisDifficultyIn", () => {
  const on = { ...settings, useExhaustion: true };
  const agent = (pool: number, exhausted: boolean) => ({
    ...pc([item("generalAbility", "Stability", { pool })]),
    effects: exhausted ? [exhaustedEffect] : [],
  });
  it("is 4, 1 more while Shaken, and 1 more while Exhausted", () => {
    expect(getTeamCrisisDifficultyIn(agent(5, false), on)).toBe(4);
    expect(getTeamCrisisDifficultyIn(agent(0, false), on)).toBe(5);
    expect(getTeamCrisisDifficultyIn(agent(5, true), on)).toBe(5);
    expect(getTeamCrisisDifficultyIn(agent(0, true), on)).toBe(6);
    expect(getTeamCrisisDifficultyIn(agent(0, true), settings)).toBe(5);
  });
  it("says why", () => {
    expect(getTeamCrisisDifficultyModifiersIn(agent(0, true), on)).toEqual([
      { kind: "stabilityState", state: "shaken", amount: 1 },
      { kind: "exhausted", amount: 1 },
    ]);
  });
});

describe("getStabilityTestDifficultyIn, for rebuilding Bonds", () => {
  it("leaves Exhaustion out: it's between operations", () => {
    const agent = {
      ...pc([item("generalAbility", "Stability", { pool: 5 })]),
      effects: [exhaustedEffect],
    };
    expect(
      getStabilityTestDifficultyIn(agent, 4, {
        ...settings,
        useExhaustion: true,
      }),
    ).toBe(4);
  });
});

describe("getStabilityViewIn", () => {
  it("shows the Stability ability's points, or null with none", () => {
    expect(
      getStabilityViewIn(
        [item("generalAbility", "Stability", { pool: 4, rating: 9 })],
        settings,
      ),
    ).toEqual({ id: "Stability", name: "Stability", pool: 4, rating: 9 });
    expect(getStabilityViewIn([], settings)).toBeNull();
  });
});

describe("getAdaptationProgressIn", () => {
  it("is the progress so far, or 0", () => {
    expect(getAdaptationProgressIn(pc([], { violence: 2 }), "violence")).toBe(
      2,
    );
    expect(getAdaptationProgressIn(pc([]), "violence")).toBe(0);
  });
});

describe("getPersonalDetailsInSlotIn", () => {
  it("finds the personal details in a slot, in order", () => {
    const items = [
      item("personalDetail", "Spy", { slotIndex: 0 }),
      item("personalDetail", "Pilot", { slotIndex: 1 }),
      item("equipment", "Hat", { slotIndex: 0 }),
      item("personalDetail", "Thief", { slotIndex: 0 }),
    ];
    expect(
      getPersonalDetailsInSlotIn(items, 0).map((detail) => detail.name),
    ).toEqual(["Spy", "Thief"]);
  });
});

describe("network contacts", () => {
  const items = [
    item("generalAbility", "Network", { pool: 3, rating: 6 }),
    item("networkContact", "Zed", { pool: 2 }),
    item("networkContact", "Alice", { pool: 1 }),
    item("investigativeAbility", "Network", { pool: 9 }),
  ];

  it("finds the Network ability, a general ability", () => {
    expect(getNetworkAbilityIn(items, settings)).toBe(items[0]);
  });

  it("lists the contacts by name", () => {
    expect(getNetworkContactsIn(items).map((c) => c.name)).toEqual([
      "Alice",
      "Zed",
    ]);
  });

  it("adds up the points the contacts hold", () => {
    expect(getContactPointsIn(items)).toBe(3);
  });
});
