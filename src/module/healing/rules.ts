// Spending points from one ability to restore another pool, usually someone
// else's: First Aid and Health (Trail of Cthulhu 2e, PG p. 90), or
// Psychoanalysis and Stability (psychological triage, PG p. 115), and Medic
// and Shrink in GUMSHOE's other games. Pure functions: keep Foundry out of
// this file.

import type { WoundState } from "../attacks/rules";

/** What an ability can restore: part of its data */
export type HealingConfig = {
  /** the name of the ability whose pool it restores, or "" for none */
  pool: string;
  /** points restored for each one spent */
  perPoint: number;
  /** the same, on yourself: 0 if you can't */
  perPointSelf: number;
  /**
   * points to stabilise someone Seriously Wounded, or snap someone back to
   * lucidity, which restores nothing: 0 if it can't
   */
  steadyCost: number;
};

/** An ability can't restore itself */
export function canHeal(
  abilityName: string | null,
  config: Pick<HealingConfig, "pool">,
): boolean {
  return config.pool !== "" && config.pool !== abilityName;
}

/** heal: restore points; steady: stabilise, or snap back to lucidity */
export const healingKinds = ["heal", "steady"] as const;

export type HealingKind = (typeof healingKinds)[number];

/** What the active GM's client is asked to do */
export type HealingRequest =
  | {
      kind: HealingKind;
      abilityUuid: string;
      patientUuid: string;
      spend: number;
      /** only the healer and the GMs see the card */
      isPrivate: boolean;
    }
  | { kind: "undo"; messageId: string };

const isId = (x: unknown): x is string => typeof x === "string" && x !== "";

export function isHealingRequest(x: unknown): x is HealingRequest {
  if (x === null || typeof x !== "object" || Array.isArray(x)) return false;
  const record = x as Record<string, unknown>;
  if (record["kind"] === "undo") {
    return Object.keys(record).length === 2 && isId(record["messageId"]);
  }
  return (
    healingKinds.some((kind) => kind === record["kind"]) &&
    Object.keys(record).length === 5 &&
    isId(record["abilityUuid"]) &&
    isId(record["patientUuid"]) &&
    typeof record["spend"] === "number" &&
    typeof record["isPrivate"] === "boolean"
  );
}

/** Why it can't be done */
export const healingProblems = [
  // they don't have the pool, or have gone
  "noPool",
  // the healer doesn't have the points, or can't do this
  "cantSpend",
  "cantHealSelf",
  "dead",
  // they can be stabilised, but not healed
  "seriouslyWounded",
  // so there's nothing to stabilise
  "notSeriouslyWounded",
  "full",
] as const;

export type HealingProblem = (typeof healingProblems)[number];

/** The pool to restore, as it is now */
export type Patient = {
  pool: number;
  rating: number;
  /** null if the pool isn't their Health */
  woundState: WoundState | null;
};

export type HealingResult =
  | { problem: HealingProblem }
  | {
      problem: null;
      /** points it takes: no more than it needs */
      spend: number;
      restored: number;
    };

/** Points restored for each one spent */
export function getHealingRate(config: HealingConfig, isSelf: boolean): number {
  return isSelf ? config.perPointSelf : config.perPoint;
}

/**
 * What spending on someone does. It never takes a pool above its rating.
 * Someone Seriously Wounded can only be stabilised: their Health comes back in
 * hospital (PG p. 91). Whatever else limits it (First Aid only takes you back
 * to where you were before the scene) is up to the GM.
 */
export function resolveHealing({
  config,
  kind,
  spend,
  healerPool,
  isSelf,
  patient,
}: {
  config: HealingConfig;
  kind: HealingKind;
  /** ignored when steadying someone, which has a set cost */
  spend: number;
  healerPool: number;
  isSelf: boolean;
  /** null if they don't have the pool */
  patient: Patient | null;
}): HealingResult {
  const rate = getHealingRate(config, isSelf);
  if (isSelf && rate <= 0) return { problem: "cantHealSelf" };
  if (patient === null) return { problem: "noPool" };
  if (patient.woundState === "dead") return { problem: "dead" };
  const isSeriouslyWounded = patient.woundState === "seriouslyWounded";
  const cost = kind === "steady" ? config.steadyCost : spend;
  if (!Number.isInteger(cost) || cost <= 0 || cost > healerPool) {
    return { problem: "cantSpend" };
  }
  if (kind === "steady") {
    return patient.woundState !== null && !isSeriouslyWounded
      ? { problem: "notSeriouslyWounded" }
      : { problem: null, spend: cost, restored: 0 };
  }
  if (isSeriouslyWounded) return { problem: "seriouslyWounded" };
  if (rate <= 0) return { problem: "cantSpend" };
  const missing = patient.rating - patient.pool;
  if (missing <= 0) return { problem: "full" };
  const restored = Math.min(missing, cost * rate);
  return { problem: null, spend: Math.ceil(restored / rate), restored };
}

/** What to offer to do for a patient, before anything's spent */
export type HealingOffer = {
  kinds: readonly HealingKind[];
  /** why they can't be healed, or not in the usual way */
  problem: HealingProblem | null;
  /** when more's picked than they've lost: what they've lost, and its cost */
  excess: { missing: number; spend: number } | null;
};

/**
 * Stabilising is only for someone Seriously Wounded, and it's all that can be
 * done for them. Snapping someone back to lucidity doesn't depend on how many
 * points they have, so that's offered along with restoring them.
 */
export function getHealingOffer({
  config,
  spend,
  isSelf,
  patient,
  canSeePool,
}: {
  config: HealingConfig;
  spend: number;
  isSelf: boolean;
  /** null if they don't have the pool */
  patient: Patient | null;
  /** whether the healer's player can know how many points they have */
  canSeePool: boolean;
}): HealingOffer {
  if (patient === null) {
    return { kinds: ["heal"], problem: "noPool", excess: null };
  }
  const { pool, rating, woundState } = patient;
  const canSteady = config.steadyCost > 0;
  if (woundState === "dead") {
    return { kinds: ["heal"], problem: "dead", excess: null };
  }
  if (woundState === "seriouslyWounded") {
    return {
      kinds: canSteady ? ["steady"] : ["heal"],
      problem: "seriouslyWounded",
      excess: null,
    };
  }
  const kinds: HealingKind[] =
    woundState === null && canSteady ? ["steady", "heal"] : ["heal"];
  if (!canSeePool) return { kinds, problem: null, excess: null };
  const missing = rating - pool;
  if (missing <= 0) return { kinds, problem: "full", excess: null };
  const rate = getHealingRate(config, isSelf);
  return {
    kinds,
    problem: null,
    excess:
      rate > 0 && spend * rate > missing
        ? { missing, spend: Math.ceil(missing / rate) }
        : null,
  };
}

/** Someone who could be healed, to pick from */
export type PatientOption = {
  /** their actor's uuid, which may be an unlinked token's */
  uuid: string;
  name: string;
};

/**
 * Who to offer: whoever's targeted, the healer (if they can heal themselves),
 * then the rest of the party. Nobody's offered twice.
 */
export function getPatientOptions({
  healer,
  canHealSelf,
  targets,
  others,
}: {
  healer: PatientOption;
  canHealSelf: boolean;
  targets: readonly { actorUuid: string | null; name: string }[];
  others: readonly PatientOption[];
}): PatientOption[] {
  const options = [
    ...targets.flatMap(({ actorUuid, name }) =>
      actorUuid === null ? [] : [{ uuid: actorUuid, name }],
    ),
    healer,
    ...others,
  ];
  return options.filter(
    ({ uuid }, i) =>
      (canHealSelf || uuid !== healer.uuid) &&
      options.findIndex((other) => other.uuid === uuid) === i,
  );
}
