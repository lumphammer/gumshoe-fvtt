import { describe, expect, it } from "vitest";

import { getPointsWithoutRevelation, getRevelationChanges } from "./rules";

const thresholds = { shaken: 0, shattered: -6, gone: -12 };

const stability = { id: "st", name: "Stability", pool: 5, rating: 8 };
const sanity = { id: "sa", name: "Sanity", pool: 7, rating: 7 };

const input = {
  stability,
  sanity,
  loss: { stability: 3, sanity: 1 },
  thresholds,
};

const pool = (id: string, name: string, before: number, after: number) => ({
  id,
  name,
  field: "pool",
  before,
  after,
});

const rating = (id: string, name: string, before: number, after: number) => ({
  id,
  name,
  field: "rating",
  before,
  after,
});

describe("getRevelationChanges", () => {
  it("takes Stability off the pool, and Sanity off the rating", () => {
    expect(getRevelationChanges(input)).toEqual([
      pool("st", "Stability", 5, 2),
      rating("sa", "Sanity", 7, 6),
      pool("sa", "Sanity", 7, 6),
    ]);
  });

  it("leaves out what doesn't change", () => {
    expect(
      getRevelationChanges({ ...input, loss: { stability: 2, sanity: 0 } }),
    ).toEqual([pool("st", "Stability", 5, 3)]);
    expect(
      getRevelationChanges({ ...input, loss: { stability: 0, sanity: 0 } }),
    ).toEqual([]);
    expect(
      getRevelationChanges({ ...input, stability: null, sanity: null }),
    ).toEqual([]);
  });

  it("costs a rating point to become Shattered, but only then", () => {
    const loss = { stability: 4, sanity: 0 };
    const from = (points: number) =>
      getRevelationChanges({
        ...input,
        loss,
        stability: { ...stability, pool: points },
      });
    expect(from(-2)).toEqual([
      pool("st", "Stability", -2, -6),
      rating("st", "Stability", 8, 7),
    ]);
    // Shaken: no Sanity for that, as it isn't a shock
    expect(from(3)).toEqual([pool("st", "Stability", 3, -1)]);
    // already Shattered
    expect(from(-7)).toEqual([pool("st", "Stability", -7, -11)]);
  });

  it("doesn't take Sanity below 0, or a pool which is lower already", () => {
    expect(
      getRevelationChanges({
        ...input,
        stability: null,
        sanity: { ...sanity, pool: 0, rating: 1 },
        loss: { stability: 0, sanity: 2 },
      }),
    ).toEqual([rating("sa", "Sanity", 1, 0)]);
  });
});

describe("getPointsWithoutRevelation", () => {
  const changes = [
    { field: "pool" as const, before: -2, after: -6 },
    { field: "rating" as const, before: 8, after: 7 },
  ];

  it("gives back what was lost", () => {
    expect(
      getPointsWithoutRevelation({ pool: -6, rating: 7 }, changes, null),
    ).toEqual({ pool: -2, rating: 8 });
  });

  it("allows for changes since, but not past the rating", () => {
    expect(
      getPointsWithoutRevelation({ pool: -4, rating: 7 }, changes, null),
    ).toEqual({ pool: 0, rating: 8 });
    expect(
      getPointsWithoutRevelation({ pool: 7, rating: 7 }, changes, null),
    ).toEqual({
      pool: 8,
      rating: 8,
    });
  });

  it("doesn't go past a cap which has come down", () => {
    const lost = [
      { field: "rating" as const, before: 8, after: 7 },
      { field: "pool" as const, before: 8, after: 7 },
    ];
    expect(getPointsWithoutRevelation({ pool: 7, rating: 7 }, lost, 7)).toEqual(
      { pool: 7, rating: 7 },
    );
    expect(getPointsWithoutRevelation({ pool: 5, rating: 6 }, lost, 7)).toEqual(
      { pool: 6, rating: 7 },
    );
  });
});
