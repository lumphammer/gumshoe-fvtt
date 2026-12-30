import { describe, expect, it } from "vitest";

import { getPoolDraws, isNamedIn, worksFor } from "./rules";

const history = { name: "History", type: "investigativeAbility" };
const senseTrouble = { name: "Sense Trouble", type: "generalAbility" };

describe("worksFor", () => {
  it("is the abilities it names, of either kind", () => {
    const scope = {
      abilities: ["Streetwise", "Sense Trouble"],
      anyInvestigative: false,
    };
    expect(worksFor(scope, senseTrouble)).toBe(true);
    expect(worksFor(scope, history)).toBe(false);
  });

  it("doesn't mind about case or spaces round the name", () => {
    const scope = { abilities: [" history "], anyInvestigative: false };
    expect(worksFor(scope, history)).toBe(true);
  });

  it("can be any Investigative ability", () => {
    const scope = { abilities: [], anyInvestigative: true };
    expect(worksFor(scope, history)).toBe(true);
    expect(worksFor(scope, senseTrouble)).toBe(false);
    expect(isNamedIn(scope, "History")).toBe(false);
  });

  it("isn't an ability with no name, for one not filled in yet", () => {
    const scope = { abilities: [""], anyInvestigative: false };
    expect(worksFor(scope, { ...history, name: "" })).toBe(false);
  });
});

describe("getPoolDraws", () => {
  it("leaves out pools nothing's spent from", () => {
    expect(
      getPoolDraws([
        { id: "a", name: "New England", spend: 2 },
        { id: "b", name: "Kingsport", spend: 0 },
      ]),
    ).toEqual([
      {
        kind: "dedicated",
        id: "a",
        name: "New England",
        spend: 2,
        addsToRoll: true,
      },
    ]);
  });
});
