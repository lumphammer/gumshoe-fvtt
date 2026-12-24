// Tests made together (Trail of Cthulhu 2e, PG p. 85; every GUMSHOE game has
// them). One character leads, and makes the test. The others either piggyback,
// paying 1 point each to come along (or making it harder, if they can't), or
// assist, adding all but 1 of the points they spend to the roll. Pure
// functions: keep Foundry out of this file.

import type { DifficultyModifier } from "../abilityTests/outcome";

/** What it costs to come along, and to assist */
export const joiningCost = 1;

/** Added to the Difficulty for everyone who comes along and can't pay */
export const cantPayPenalty = 2;

/** The fewest points worth assisting with: 1 of them does nothing */
export const minAssist = joiningCost + 1;

/**
 * - paid: came along, for 1 point
 * - unpaid: came along, but couldn't pay
 * - assist: spent points on the leader's roll
 */
export const helperKinds = ["paid", "unpaid", "assist"] as const;

export type HelperKind = (typeof helperKinds)[number];

/** Someone who's joined */
export type Helper = {
  /** their actor, which may be an unlinked token's */
  actorUuid: string;
  /** snapshot, in case they go away */
  name: string;
  kind: HelperKind;
  /** the ability they paid from, to give it back: "" if they didn't */
  abilityUuid: string;
  spend: number;
  /** what it adds to the leader's roll */
  toRoll: number;
};

/** A group whose test is being made, from its card */
export type TestGroup = { messageId: string; helpers: readonly Helper[] };

/** The ability someone would join with, or null if they don't have it */
export type HelperAbility = {
  uuid: string;
  pool: number;
  /** what each point adds to a roll (2 for Trail of Cthulhu 2e's Fleeing) */
  rollPerPoint: number;
};

/** Whether someone has to pay to come along: they do if they can */
export function canPay(ability: Pick<HelperAbility, "pool"> | null): boolean {
  return ability !== null && ability.pool >= joiningCost;
}

export function getAssistance(spend: number, rollPerPoint: number): number {
  return Math.max(0, spend - joiningCost) * rollPerPoint;
}

/**
 * Someone joining: assisting with this many points, or (null) coming along.
 * Null if they can't spend that.
 */
export function resolveJoin(
  { actorUuid, name }: { actorUuid: string; name: string },
  ability: HelperAbility | null,
  assist: number | null,
): Helper | null {
  if (assist === null) {
    return ability !== null && canPay(ability)
      ? {
          actorUuid,
          name,
          kind: "paid",
          abilityUuid: ability.uuid,
          spend: joiningCost,
          toRoll: 0,
        }
      : {
          actorUuid,
          name,
          kind: "unpaid",
          abilityUuid: "",
          spend: 0,
          toRoll: 0,
        };
  }
  if (
    ability === null ||
    !Number.isInteger(assist) ||
    assist < minAssist ||
    assist > ability.pool
  ) {
    return null;
  }
  return {
    actorUuid,
    name,
    kind: "assist",
    abilityUuid: ability.uuid,
    spend: assist,
    toRoll: getAssistance(assist, ability.rollPerPoint),
  };
}

/** What everyone who's joined does to the Difficulty */
export function getGroupDifficultyModifiers(
  helpers: readonly Pick<Helper, "kind">[],
): DifficultyModifier[] {
  const unpaid = helpers.filter(({ kind }) => kind === "unpaid").length;
  return unpaid === 0
    ? []
    : [{ kind: "piggybacking", amount: unpaid * cantPayPenalty }];
}

/** A group test's helpers who add to the roll, as the test records them */
export type Assist = { name: string; spend: number; toRoll: number };

export function getAssists(helpers: readonly Helper[]): Assist[] {
  return helpers.flatMap(({ kind, name, spend, toRoll }) =>
    kind === "assist" ? [{ name, spend, toRoll }] : [],
  );
}

export function getAssistsToRoll(
  assists: readonly Pick<Assist, "toRoll">[],
): number {
  return assists.reduce((total, { toRoll }) => total + toRoll, 0);
}

/** What the active GM's client is asked to do */
export type GroupTestRequest =
  /** post a card for others to join; nothing's spent yet */
  | {
      kind: "start";
      abilityUuid: string;
      /** only the leader and the GMs see it */
      isPrivate: boolean;
    }
  | {
      kind: "join";
      messageId: string;
      actorUuid: string;
      /** points to assist with, or null to come along */
      assist: number | null;
    }
  | { kind: "leave"; messageId: string; actorUuid: string }
  /** call it off: everyone gets their points back */
  | { kind: "cancel"; messageId: string }
  /**
   * the leader's about to make the test: nobody can come or go. The id is
   * made up, to know it's this one that got it.
   */
  | { kind: "claim"; messageId: string; claimId: string }
  /** the test wasn't made after all */
  | { kind: "release"; messageId: string; claimId: string };

const isId = (x: unknown): x is string => typeof x === "string" && x !== "";

export function isGroupTestRequest(x: unknown): x is GroupTestRequest {
  if (x === null || typeof x !== "object" || Array.isArray(x)) return false;
  const request = x as Record<string, unknown>;
  const { length } = Object.keys(request);
  if (request["kind"] === "start") {
    return (
      length === 3 &&
      isId(request["abilityUuid"]) &&
      typeof request["isPrivate"] === "boolean"
    );
  }
  if (!isId(request["messageId"])) return false;
  switch (request["kind"]) {
    case "join":
      return (
        length === 4 &&
        isId(request["actorUuid"]) &&
        (request["assist"] === null || Number.isInteger(request["assist"]))
      );
    case "leave":
      return length === 3 && isId(request["actorUuid"]);
    case "cancel":
      return length === 2;
    case "claim":
    case "release":
      return length === 3 && isId(request["claimId"]);
    default:
      return false;
  }
}
