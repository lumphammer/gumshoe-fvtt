import { describe, expect, it } from "vitest";

import { defaultSettings } from "../../presets";
import type { SettingsView } from "../../settings/settingsView";
import type { PCView } from "../actors/pcDerived";
import {
  getHavenOptionsIn,
  getPoolAfterRefreshIn,
  getPoolWithoutRefresh,
  getPoolWithPoints,
} from "./rules";

const s = {
  ...defaultSettings,
  havenRefreshCount: 3,
} as unknown as SettingsView;

const general = (
  name: string,
  pool: number,
  rating: number,
  system: object = {},
) => ({
  _id: name.toLowerCase(),
  name,
  type: "generalAbility" as const,
  system: { pool, rating, ...system },
});

const pc = (
  items: PCView["items"],
  rest: { adaptations?: Record<string, number>; statuses?: string[] } = {},
): PCView => ({
  system: { adaptations: rest.adaptations ?? {} },
  items,
  effects: [{ statuses: rest.statuses ?? [] }],
});

describe("getHavenOptionsIn", () => {
  it("offers the General abilities which would gain something, by name", () => {
    expect(
      getHavenOptionsIn(
        pc([
          general("Weapons", 0, 4),
          general("Athletics", 2, 8),
          general("Driving", 3, 3),
          general("Riding", 5, 4),
          {
            _id: "art",
            name: "Art",
            type: "investigativeAbility",
            system: { pool: 0, rating: 2 },
          },
        ]),
        s,
      ),
    ).toEqual([
      { id: "athletics", name: "Athletics", before: 2, after: 8 },
      { id: "weapons", name: "Weapons", before: 0, after: 4 },
    ]);
  });

  it("leaves out the ones which can't be refreshed this way", () => {
    expect(
      getHavenOptionsIn(
        pc([
          general("Health", 0, 8),
          general("Stability", 0, 8),
          general("Cover", 0, 8, { excludeFromGeneralRefresh: true }),
          general("Push", 0, 8, { isPushPool: true }),
        ]),
        s,
      ),
    ).toEqual([]);
  });

  it("has nothing when it's off", () => {
    expect(
      getHavenOptionsIn(pc([general("Athletics", 0, 8)]), {
        ...s,
        havenRefreshCount: 0,
      }),
    ).toEqual([]);
  });

  it("only gives half to someone Exhausted", () => {
    const exhausted = pc([general("Athletics", 1, 8)], {
      statuses: ["exhausted"],
    });
    expect(
      getHavenOptionsIn(exhausted, { ...s, useExhaustion: true })[0]?.after,
    ).toBe(5);
    expect(getHavenOptionsIn(exhausted, s)[0]?.after).toBe(8);
  });

  it("only refreshes Network to what contacts don't hold", () => {
    const items: PCView["items"] = [
      general("Network", 1, 8),
      {
        _id: "contact",
        name: "Contact",
        type: "networkContact",
        system: { pool: 3 },
      },
    ];
    expect(
      getHavenOptionsIn(pc(items), {
        ...s,
        useNetworkContacts: true,
        networkAbility: "Network",
      })[0]?.after,
    ).toBe(5);
  });
});

describe("getPoolWithPoints", () => {
  it.each([
    [2, 1, 8, 3],
    [7, 3, 8, 8],
    [-3, 2, 8, -1],
    // already past it: it doesn't come down
    [9, 2, 8, 9],
    [2, -1, 8, 2],
  ])("%i + %i of %i is %i", (pool, points, target, result) => {
    expect(getPoolWithPoints(pool, points, target)).toBe(result);
  });
});

describe("getPoolWithoutRefresh", () => {
  const refresh = { before: 2, after: 8 };
  it.each([
    ["none spent since", 8, 0, 2],
    ["some spent since", 7, 0, 1],
    ["most spent since", 3, 0, 0],
    ["a pool which can go below 0", 3, -12, -3],
    ["already below the minimum", -1, 0, -1],
  ])("%s", (_, pool, min, result) => {
    expect(getPoolWithoutRefresh(pool, refresh, min)).toBe(result);
  });

  describe("a loss", () => {
    const loss = { before: 8, after: 4 };
    it.each([
      ["nothing since", 4, 8],
      ["some spent since", 2, 6],
      ["some back since", 6, 8],
      ["all back since", 8, 8],
    ])("%s", (_, pool, result) => {
      expect(getPoolWithoutRefresh(pool, loss, 0, 8)).toBe(result);
    });

    it("can go back to what it was, over what it refreshes to", () => {
      expect(getPoolWithoutRefresh(6, { before: 10, after: 6 }, 0, 8)).toBe(10);
    });
  });
});

describe("getPoolAfterRefreshIn", () => {
  const athletics = general("Athletics", 1, 8);

  it("goes up to the rating, or down to it", () => {
    expect(getPoolAfterRefreshIn(pc([athletics]), athletics, s)).toBe(8);
    const over = general("Athletics", 9, 8);
    expect(getPoolAfterRefreshIn(pc([over]), over, s)).toBe(8);
  });

  it("is halved for an Exhausted NPC too, for General abilities only", () => {
    const npc = {
      type: "npc" as const,
      system: {},
      items: [],
      effects: [{ statuses: ["exhausted"] }],
    };
    const exhaustion = { ...s, useExhaustion: true };
    expect(getPoolAfterRefreshIn(npc, athletics, exhaustion)).toBe(5);
    expect(
      getPoolAfterRefreshIn(
        npc,
        { ...athletics, type: "investigativeAbility" },
        exhaustion,
      ),
    ).toBe(8);
  });
});
