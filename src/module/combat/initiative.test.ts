import { describe, expect, it } from "vitest";

import type { ClassicInitiative } from "./initiative";
import { compareClassicInitiative, initiativeFromAbility } from "./initiative";

const ability = (rating: number, pool: number, goesFirstInCombat = false) => ({
  system: { rating, pool, goesFirstInCombat },
});

const combatant = (name: string, system: Partial<ClassicInitiative>) => ({
  name,
  system,
});

const order = (...combatants: ReturnType<typeof combatant>[]) =>
  combatants.sort(compareClassicInitiative).map((c) => c.name);

describe("initiativeFromAbility", () => {
  it("takes the rating, the goes-first flag and the pool", () => {
    expect(initiativeFromAbility(ability(8, 5, true))).toEqual({
      initiative: 8,
      goesFirst: true,
      tieBreak: 5,
    });
  });

  it("is zero without an ability", () => {
    expect(initiativeFromAbility(undefined)).toEqual({
      initiative: 0,
      goesFirst: false,
      tieBreak: 0,
    });
  });
});

describe("compareClassicInitiative", () => {
  it("puts higher initiative first", () => {
    expect(
      order(
        combatant("slow", initiativeFromAbility(ability(2, 2))),
        combatant("fast", initiativeFromAbility(ability(8, 8))),
      ),
    ).toEqual(["fast", "slow"]);
  });

  it("puts an ability that goes first before a higher rating", () => {
    expect(
      order(
        combatant("athletics", initiativeFromAbility(ability(8, 8))),
        combatant("shooting", initiativeFromAbility(ability(3, 3, true))),
      ),
    ).toEqual(["shooting", "athletics"]);
  });

  it("breaks ties with the pool", () => {
    expect(
      order(
        combatant("spent", initiativeFromAbility(ability(6, 1))),
        combatant("fresh", initiativeFromAbility(ability(6, 6))),
      ),
    ).toEqual(["fresh", "spent"]);
  });

  it("orders typed initiative within its group", () => {
    expect(
      order(
        combatant("typed", { initiative: 20, goesFirst: false, tieBreak: 0 }),
        combatant("shooting", { initiative: 1, goesFirst: true, tieBreak: 0 }),
        combatant("athletics", { initiative: 8, goesFirst: false }),
      ),
    ).toEqual(["shooting", "typed", "athletics"]);
  });

  it("treats missing keys (older combatants) as not going first", () => {
    expect(
      order(
        combatant("old", { initiative: 9 }),
        combatant("new", { initiative: 5, goesFirst: false, tieBreak: 5 }),
      ),
    ).toEqual(["old", "new"]);
  });
});
