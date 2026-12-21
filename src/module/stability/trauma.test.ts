import { describe, expect, it } from "vitest";

import { defaultStabilityThresholds } from "./states";
import type {
  LastTraumaTest,
  TraumaTestInput,
  TraumaTestRecord,
} from "./trauma";
import {
  didAdapt,
  getBurnRefund,
  getTraumaDifficulty,
  parseTraumaTestRecord,
  resolveTraumaTest,
  serializeTraumaTestRecord,
} from "./trauma";

describe("getTraumaDifficulty", () => {
  it.each([
    [4, false, "steady", 4],
    [4, true, "steady", 2],
    [5, false, "steady", 5],
    [4, false, "shaken", 5],
    [4, true, "shattered", 3],
    [5, false, "shaken", 6],
  ] as const)(
    "Difficulty %i, adapted %s, %s: %i",
    (difficulty, adapted, state, expected) => {
      expect(
        getTraumaDifficulty({
          difficulty,
          adaptedDifficulty: 2,
          adapted,
          state,
        }),
      ).toBe(expected);
    },
  );

  it.each([
    [false, "steady", 5],
    [true, "steady", 3],
    [false, "shaken", 6],
  ] as const)("Hurt, adapted %s, %s: %i", (adapted, state, expected) => {
    expect(
      getTraumaDifficulty({
        difficulty: 4,
        adaptedDifficulty: 2,
        adapted,
        state,
        hurt: true,
      }),
    ).toBe(expected);
  });
  it.each([
    [false, "steady", 5],
    [true, "steady", 3],
    [false, "shaken", 6],
  ] as const)("Exhausted, adapted %s, %s: %i", (adapted, state, expected) => {
    expect(
      getTraumaDifficulty({
        difficulty: 4,
        adaptedDifficulty: 2,
        adapted,
        state,
        exhausted: true,
      }),
    ).toBe(expected);
  });
});

// Violence and the Unnatural, as in the Fall of DELTA GREEN preset
const violence = { adaptable: true, causesSanityLoss: false };
const unnatural = { adaptable: false, causesSanityLoss: true };

const input = (extra: Partial<TraumaTestInput>): TraumaTestInput => ({
  ...violence,
  thresholds: defaultStabilityThresholds,
  pool: 8,
  rating: 8,
  spend: 0,
  total: 3,
  difficulty: 4,
  potentialLoss: 3,
  adaptationProgress: 0,
  sanityLostThisOperation: 0,
  ...extra,
});

describe("resolveTraumaTest", () => {
  it("follows the book's example (p. 119)", () => {
    // Seabring: pool 8, spends 2, rolls a 1 against 5, loses 3
    const result = resolveTraumaTest(
      input({ ...unnatural, spend: 2, total: 3, difficulty: 5 }),
    );
    expect(result).toMatchObject({
      succeeded: false,
      loss: 3,
      poolAfter: 3,
      stateAfter: "steady",
      worsened: false,
      sanityLoss: 0,
      adaptationProgressAfter: null,
    });
  });

  it("loses nothing more on a success", () => {
    const result = resolveTraumaTest(input({ spend: 1, total: 4 }));
    expect(result).toMatchObject({ succeeded: true, loss: 0, poolAfter: 7 });
    // a success doesn't count towards adapting, or break the run
    expect(result.adaptationProgressAfter).toBe(0);
    expect(
      resolveTraumaTest(input({ total: 6, adaptationProgress: 2 }))
        .adaptationProgressAfter,
    ).toBe(2);
  });

  it("ticks a box for a loss which leaves the Agent steady", () => {
    const result = resolveTraumaTest(input({ adaptationProgress: 2 }));
    expect(result.adaptationProgressAfter).toBe(3);
    expect(didAdapt(2, result.adaptationProgressAfter)).toBe(true);
  });

  it("clears them for a loss which leaves the Agent Shaken", () => {
    const result = resolveTraumaTest(input({ pool: 2, adaptationProgress: 2 }));
    expect(result).toMatchObject({
      poolAfter: -1,
      stateBefore: "steady",
      stateAfter: "shaken",
      worsened: true,
      adaptationProgressAfter: 0,
    });
  });

  it("doesn't count once adapted", () => {
    expect(
      resolveTraumaTest(input({ adaptationProgress: 3 }))
        .adaptationProgressAfter,
    ).toBeNull();
  });

  it("takes a rating point on becoming Shattered", () => {
    const result = resolveTraumaTest(input({ pool: -2, potentialLoss: 5 }));
    expect(result).toMatchObject({
      poolAfter: -7,
      stateBefore: "shaken",
      stateAfter: "shattered",
      ratingLoss: 1,
    });
    // already Shattered: no more
    expect(
      resolveTraumaTest(input({ pool: -7, potentialLoss: 2 })).ratingLoss,
    ).toBe(0);
  });

  it("judges the loss from where spending left the Agent", () => {
    // spending 1 makes them Shaken; losing 2 more doesn't make it worse
    const result = resolveTraumaTest(
      input({ pool: 1, spend: 1, potentialLoss: 2 }),
    );
    expect(result).toMatchObject({
      stateBefore: "shaken",
      stateAfter: "shaken",
      worsened: false,
    });
  });

  it("costs Sanity for an Unnatural shock, the worst once an operation", () => {
    const shaken = resolveTraumaTest(
      input({ ...unnatural, pool: 2, potentialLoss: 3 }),
    );
    expect(shaken).toMatchObject({
      stateAfter: "shaken",
      sanityLoss: 1,
      sanityLostThisOperationAfter: 1,
    });
    // then Shattered: only the difference
    const shattered = resolveTraumaTest(
      input({
        ...unnatural,
        pool: -1,
        potentialLoss: 6,
        sanityLostThisOperation: 1,
      }),
    );
    expect(shattered).toMatchObject({
      stateAfter: "shattered",
      sanityLoss: 1,
      sanityLostThisOperationAfter: 2,
    });
    // and Shaken again costs nothing more
    expect(
      resolveTraumaTest(
        input({
          ...unnatural,
          pool: 2,
          potentialLoss: 3,
          sanityLostThisOperation: 1,
        }),
      ).sanityLoss,
    ).toBe(0);
  });

  it("treats everyone as steady with states off", () => {
    const result = resolveTraumaTest(
      input({
        ...unnatural,
        thresholds: null,
        pool: -2,
        potentialLoss: 8,
        adaptable: true,
        adaptationProgress: 2,
      }),
    );
    expect(result).toMatchObject({
      poolAfter: -10,
      stateAfter: "steady",
      worsened: false,
      ratingLoss: 0,
      sanityLoss: 0,
      adaptationProgressAfter: 3,
    });
  });

  it("costs no Sanity for Violence", () => {
    expect(
      resolveTraumaTest(input({ pool: 2, potentialLoss: 3 })).sanityLoss,
    ).toBe(0);
  });
});

describe("trauma test records", () => {
  const record: TraumaTestRecord = {
    trauma: "The Unnatural",
    difficulty: 6,
    adapted: false,
    shaken: true,
    exhausted: true,
    hurt: true,
    surprised: true,
    potentialLoss: 3,
    die: 2,
    total: 3,
    succeeded: false,
    spends: [
      { name: "Stability", spend: 1 },
      { name: 'Mom "Ma"', spend: 0 },
    ],
    stability: { name: "Stability", before: 1, after: -3 },
    stateAfter: "shaken",
    worsened: false,
    stabilityRating: null,
    sanity: { name: "Sanity", before: 5, after: 4 },
    adaptation: null,
  };

  it("round-trips, dropping empty spends", () => {
    expect(parseTraumaTestRecord(serializeTraumaTestRecord(record))).toEqual({
      ...record,
      spends: [{ name: "Stability", spend: 1 }],
    });
  });

  it("reads a card from before the Exhausted rule as not Exhausted", () => {
    const { exhausted: _, ...older } = record;
    expect(parseTraumaTestRecord(JSON.stringify(older))?.exhausted).toBe(false);
  });

  it("reads a card from before the Hurt penalties as not Hurt", () => {
    const { hurt: _, surprised: __, ...older } = record;
    expect(parseTraumaTestRecord(JSON.stringify(older))?.hurt).toBe(false);
    expect(parseTraumaTestRecord(JSON.stringify(older))?.surprised).toBe(false);
  });

  it.each([
    null,
    "",
    "not json",
    "[]",
    JSON.stringify({ ...record, trauma: 3 }),
    JSON.stringify({ ...record, stateAfter: "fine" }),
    JSON.stringify({ ...record, sanity: { name: "Sanity" } }),
    JSON.stringify({ ...record, adaptation: { before: 1 } }),
  ])("rejects %s", (text) => {
    expect(parseTraumaTestRecord(text)).toBeNull();
  });
});

describe("getBurnRefund", () => {
  const thresholds = defaultStabilityThresholds;
  // an Unnatural loss from -5 to -6: Shattered, so a rating point, and a
  // 2-point shock
  const shattered: LastTraumaTest = {
    stateBefore: "shaken",
    causesSanityLoss: true,
    sanityLostThisOperation: 0,
    poolAfter: -6,
    ratingAfter: 7,
    ratingLoss: 1,
    sanityLoss: 2,
    sanityPoolLoss: 0,
  };

  it("undoes becoming Shattered, back to Shaken", () => {
    const { ratingRefund, sanityRefund, consequences } = getBurnRefund({
      last: shattered,
      poolAfterBurn: -5,
      thresholds,
    });
    expect(ratingRefund).toBe(1);
    // Shaken was where they started, so no shock at all
    expect(sanityRefund).toBe(2);
    expect(consequences.sanityLostThisOperationAfter).toBe(0);
  });

  it("undoes becoming Shaken, and its shock", () => {
    const { ratingRefund, sanityRefund } = getBurnRefund({
      last: {
        ...shattered,
        stateBefore: "steady",
        poolAfter: 0,
        ratingLoss: 0,
        sanityLoss: 1,
      },
      poolAfterBurn: 1,
      thresholds,
    });
    expect(ratingRefund).toBe(0);
    expect(sanityRefund).toBe(1);
  });

  it("gives back only the difference, from Shattered to Shaken", () => {
    // steady to Shattered: 2 Sanity; burned back only as far as Shaken, which
    // still costs 1
    const { ratingRefund, sanityRefund, consequences } = getBurnRefund({
      last: { ...shattered, stateBefore: "steady" },
      poolAfterBurn: -5,
      thresholds,
    });
    expect(ratingRefund).toBe(1);
    expect(sanityRefund).toBe(1);
    expect(consequences.sanityLostThisOperationAfter).toBe(1);
  });

  it("gives nothing back while the Agent's still Shattered", () => {
    const { ratingRefund, sanityRefund } = getBurnRefund({
      last: { ...shattered, poolAfter: -8 },
      poolAfterBurn: -7,
      thresholds,
    });
    expect(ratingRefund).toBe(0);
    expect(sanityRefund).toBe(0);
  });

  it("keeps an earlier, worse shock this operation", () => {
    const { sanityRefund, consequences } = getBurnRefund({
      last: {
        ...shattered,
        stateBefore: "steady",
        poolAfter: 0,
        sanityLostThisOperation: 2,
        ratingLoss: 0,
        sanityLoss: 0,
      },
      poolAfterBurn: 1,
      thresholds,
    });
    expect(sanityRefund).toBe(0);
    expect(consequences.sanityLostThisOperationAfter).toBe(2);
  });
});
