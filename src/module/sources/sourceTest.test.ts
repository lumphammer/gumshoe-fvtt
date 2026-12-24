import { describe, expect, it, vi } from "vitest";

vi.mock("../../functions/getTranslated", () => ({
  getTranslated: (text: string) => text,
}));

import { defaultSettings } from "../../presets";
import type { SettingsView } from "../../settings/settingsView";
import type { ItemView } from "../actors/pcDerived";
import { getSourceTestIn } from "./sourceTest";

const settings = {
  ...defaultSettings,
  useStabilityRules: true,
  useStabilityStates: true,
} as unknown as SettingsView;

const pc = (pool: number, statuses: string[] = []) => ({
  type: "pc" as const,
  system: { adaptations: {} },
  effects: [{ statuses }],
  items: [
    {
      _id: "stability",
      name: "Stability",
      type: "generalAbility",
      system: { rating: 8, pool },
    },
    ...[
      { name: "Reassurance", categoryId: "Interpersonal", rating: 2, pool: 0 },
      { name: "Flattery", categoryId: "Interpersonal", rating: 1, pool: 1 },
      { name: "Bargain", categoryId: "Interpersonal", rating: 0, pool: 0 },
      { name: "History", categoryId: "Academic", rating: 2, pool: 2 },
    ].map(({ name, ...system }) => ({
      _id: name,
      name,
      type: "investigativeAbility",
      system,
    })),
  ] as ItemView[],
});

describe("getSourceTestIn", () => {
  it("is at Difficulty 2, with a point from what's in the category", () => {
    expect(getSourceTestIn(pc(5), settings)).toMatchObject({
      difficulty: 2,
      conditions: [],
      maxUsefulSpend: 1,
      abilities: [
        { id: "Flattery", pool: 1 },
        { id: "Reassurance", pool: 0 },
      ],
      isInNoStateToSpend: false,
    });
  });

  it("is harder while Shaken, like any test", () => {
    expect(getSourceTestIn(pc(0), settings)).toMatchObject({
      difficulty: 3,
      isInNoStateToSpend: true,
    });
  });

  it("is harder while Exhausted", () => {
    expect(
      getSourceTestIn(pc(5, ["exhausted"]), {
        ...settings,
        useExhaustion: true,
      }),
    ).toMatchObject({
      difficulty: 3,
      conditions: [{ kind: "exhausted", amount: 1 }],
      maxUsefulSpend: 2,
      isInNoStateToSpend: false,
    });
  });

  it("is null with no Stability ability", () => {
    expect(getSourceTestIn({ ...pc(5), items: [] }, settings)).toBeNull();
  });
});
