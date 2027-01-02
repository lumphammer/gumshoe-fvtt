// Things worked out from a PC's data: rating caps, Stability, Bonds, Health.
// Each takes the PC as a plain view of its data (a snapshot, or the live
// actor: both have `system` and `items`) and the settings to go by, so
// converted sheets can use them on snapshots (see docs/immutable-data.md) and
// the PC model can use them on itself. Keep documents out of this file.

import type { TraumaType } from "@lumphammer/investigator-fvtt-types";

import type { DeepReadonly } from "../snapshots/createSnapshotStore";
import type { PCSystemData } from "./pc";
import type { ItemSystems, OfType } from "../snapshots/snapshotTypes";

import * as c from "../../constants";
import { getTranslated } from "../../functions/getTranslated";
import type { SettingsView } from "../../settings/settingsView";
import { liveSettings } from "../../settings/settingsView";
import {
  adaptedRatingCap,
  getAdaptationEffects,
  getAdaptedTypes,
  getBondCap,
  isAdapted,
} from "../bonds/adaptation";
import { crisisDifficulty } from "../bonds/crisis";
import { compareBonds, isBondBroken } from "../bonds/rules";
import { getNetworkRefreshPool } from "../contacts/rules";
import { isNamedIn, worksFor } from "../dedicatedPools/rules";
import { compareSupports } from "../pillars/rules";
import { exhaustedStatusId } from "../exhaustion/rules";
import { surprisedStatusId } from "../surprise/rules";
import { isHurtFrom } from "../hurt/rules";
import { findGeneralAbilityIn } from "../items/findGeneralAbility";
import type { DifficultyModifier } from "../abilityTests/outcome";
import {
  getGeneralTestDifficultyModifiers,
  getTestDifficulty,
} from "../abilityTests/outcome";
import { getSanityCap } from "../sanity/rules";
import {
  getAdaptableTraumaTypesFrom,
  getStabilityThresholds,
  isSanityOn,
} from "../stability/settings";
import type { StabilityState } from "../stability/states";
import { getStabilityState } from "../stability/states";
import { getTraumaDifficulty, getTraumaState } from "../stability/trauma";

/** The rule inputs, linked to the schemas; unrelated items need only their identity. */
type RuleSystems = {
  generalAbility: Pick<
    ItemSystems["generalAbility"],
    | "pool"
    | "rating"
    | "categoryId"
    | "zeroRated"
    | "isPushPool"
    | "excludeFromGeneralRefresh"
    | "showTracker"
    | "linkToResource"
    | "resourceId"
  >;
  investigativeAbility: Pick<
    ItemSystems["investigativeAbility"],
    | "pool"
    | "rating"
    | "categoryId"
    | "hideIfZeroRated"
    | "isQuickShock"
    | "showTracker"
  >;
  bond: Pick<ItemSystems["bond"], "points" | "isDeltaGreen">;
  personalDetail: Pick<ItemSystems["personalDetail"], "slotIndex">;
  networkContact: Pick<ItemSystems["networkContact"], "pool">;
  dedicatedPool: Pick<
    ItemSystems["dedicatedPool"],
    "pool" | "abilities" | "anyInvestigative"
  >;
  pillarOfSanity: Pick<ItemSystems["pillarOfSanity"], "isLost">;
  sourceOfStability: Pick<ItemSystems["sourceOfStability"], "isLost">;
  disorder: Pick<ItemSystems["disorder"], "isCured">;
};
export type ItemView = {
  [K in Item.SubType]: {
    readonly _id: string | null;
    readonly name: string;
    readonly type: K;
    readonly system: K extends keyof RuleSystems
      ? DeepReadonly<Partial<RuleSystems[K]>>
      : object;
  };
}[Item.SubType];

/** An actor's own effect: enough to tell which statuses it gives */
export type EffectView = {
  readonly statuses: readonly string[];
  readonly disabled?: boolean;
  readonly duration?: { readonly expired?: boolean };
};

/**
 * Whether an effect is on: not disabled, and not expired (Foundry keeps a
 * timed effect once it runs out, but stops applying it)
 */
export const isEffectOn = (effect: EffectView): boolean =>
  effect.disabled !== true && effect.duration?.expired !== true;

/** A PC, as a snapshot or a live actor */
export type PCView = {
  readonly system: DeepReadonly<
    Pick<PCSystemData, "adaptations"> & Partial<Pick<PCSystemData, "resources">>
  >;
  readonly items: readonly ItemView[];
  /** the actor's own effects (statuses toggled on it live there) */
  readonly effects?: readonly EffectView[];
};

const isAbility = (item: ItemView) =>
  item.type === c.generalAbility || item.type === c.investigativeAbility;

/**
 * The Stability ability: Bonds are spent on it and burned for it, and trauma
 * tests are made with it
 */
export function getStabilityAbilityIn<T extends ItemView>(
  items: readonly T[],
  s: SettingsView = liveSettings,
): OfType<T, typeof c.generalAbility> | undefined {
  return findGeneralAbilityIn(items, s.stabilityAbility);
}

/** What's shown of the Stability ability: which it is, and its points */
export type StabilityView = {
  id: string;
  name: string;
  pool: number;
  rating: number;
};

/** The Stability ability, as shown (see `getStabilityAbilityIn`), if any */
export function getStabilityViewIn(
  items: readonly ItemView[],
  s: SettingsView = liveSettings,
): StabilityView | null {
  const stability = getStabilityAbilityIn(items, s);
  return stability
    ? {
        id: stability._id ?? "",
        name: stability.name,
        pool: stability.system.pool ?? 0,
        rating: stability.system.rating ?? 0,
      }
    : null;
}

/**
 * The Agent's Stability state (Fall of DELTA GREEN, p. 113), or null if states
 * aren't in use, or there's no Stability ability
 */
export function getStabilityStateIn(
  pc: Pick<PCView, "items">,
  s: SettingsView = liveSettings,
): StabilityState | null {
  const thresholds = getStabilityThresholds(s);
  const stability = getStabilityAbilityIn(pc.items, s);
  return thresholds && stability
    ? getStabilityState(stability.system.pool ?? 0, thresholds)
    : null;
}

const adaptationsOf = (pc: PCView): Readonly<Record<string, number>> =>
  pc.system.adaptations;

/**
 * What changes the Difficulty of the Agent's tests with General abilities
 * (Stability's too): +1 while Shaken or worse (Fall of DELTA GREEN, p. 113)
 */
export function getGeneralTestDifficultyModifiersIn(
  pc: PCView,
  s: SettingsView = liveSettings,
): DifficultyModifier[] {
  return getGeneralTestDifficultyModifiers(getStabilityStateIn(pc, s));
}

/** Whether one of a character's own effects gives them a status */
const hasStatusIn = (actor: Pick<PCView, "effects">, statusId: string) =>
  (actor.effects ?? []).some(
    (effect) => isEffectOn(effect) && effect.statuses.includes(statusId),
  );

/**
 * Whether the Agent is Exhausted (Trail of Cthulhu 2e, PG p. 101): the rule
 * is on, and one of their own effects gives the status
 */
export function isExhaustedIn(
  pc: Pick<PCView, "effects">,
  s: SettingsView = liveSettings,
): boolean {
  return s.useExhaustion && hasStatusIn(pc, exhaustedStatusId);
}

/** Whether a character is surprised, with the rule on */
export function isSurprisedIn(
  actor: Pick<PCView, "effects">,
  s: SettingsView = liveSettings,
): boolean {
  return s.useSurprise && hasStatusIn(actor, surprisedStatusId);
}

const healthResourceId = "health";

/**
 * The general ability which represents an actor's Health. Prefer one
 * explicitly linked to the "health" resource, but fall back to one called
 * "Health" for legacy compatibility, like the resource sync does.
 */
export function findHealthAbilityIn<T extends ItemView>(
  items: readonly T[],
): OfType<T, typeof c.generalAbility> | undefined {
  const generalAbilities = items.filter(
    (item) => item.type === c.generalAbility,
  ) as OfType<T, typeof c.generalAbility>[];
  return (
    generalAbilities.find(
      (item) =>
        item.type === c.generalAbility &&
        item.system.linkToResource &&
        item.system.resourceId === healthResourceId,
    ) ??
    generalAbilities.find(
      (item) => item.name.trim().toLowerCase() === healthResourceId,
    )
  );
}

/** What it takes to tell whether a character (a PC or an NPC) is Hurt */
type WoundedView = Pick<PCView, "effects" | "items"> & {
  readonly system: {
    readonly resources?: Readonly<
      Record<string, { readonly value: number } | undefined>
    >;
  };
};

/**
 * A character's current Health, or null if they don't have any: from the
 * ability, or without one, the resource (like `getHealth`)
 */
/** A character's current Health, or null if they don't have any */
export const getHealthIn = (actor: WoundedView): number | null =>
  findHealthAbilityIn(actor.items)?.system.pool ??
  actor.system.resources?.[healthResourceId]?.value ??
  null;

/** Whether a character is Hurt, or worse (see `isHurtFrom`) */
export function isHurtIn(
  actor: WoundedView,
  s: SettingsView = liveSettings,
): boolean {
  return isHurtFrom({
    statusesFollowHealth: s.useWoundStatusEffects,
    statuses: (actor.effects ?? [])
      .filter(isEffectOn)
      .flatMap((effect) => effect.statuses),
    health: getHealthIn(actor),
  });
}

/**
 * Whether being Hurt affects a character's tests (Trail of Cthulhu 2e, PG
 * p. 90): they are, and the rule is on
 */
export function hasHurtPenaltiesIn(
  actor: WoundedView,
  s: SettingsView = liveSettings,
): boolean {
  return s.useHurtPenalties && isHurtIn(actor, s);
}

/** A PC or an NPC: enough to tell what condition they're in */
export type CharacterView = WoundedView & {
  readonly type: typeof c.pc | typeof c.npc;
};

/** Only PCs have Stability states */
const getOwnStabilityStateIn = (actor: CharacterView, s: SettingsView) =>
  actor.type === c.pc ? getStabilityStateIn(actor, s) : null;

/**
 * How a character's condition changes the Difficulty of tests with one of
 * their General abilities, to warn them before they roll. (The test itself
 * works it out again, in `AbilityModel`.) Being Hurt doesn't affect Health.
 */
export function getTestConditionsIn(
  actor: CharacterView,
  abilityId: string | null,
  s: SettingsView = liveSettings,
): DifficultyModifier[] {
  return getGeneralTestDifficultyModifiers(getOwnStabilityStateIn(actor, s), {
    exhausted: isExhaustedIn(actor, s),
    hurt:
      hasHurtPenaltiesIn(actor, s) &&
      findHealthAbilityIn(actor.items)?._id !== abilityId,
    surprised: isSurprisedIn(actor, s),
  });
}

/** The conditions which stop a character spending Investigative points */
export function getSpendConditionsIn(
  actor: CharacterView,
  s: SettingsView = liveSettings,
): DifficultyModifier[] {
  return getGeneralTestDifficultyModifiers(getOwnStabilityStateIn(actor, s), {
    hurt: hasHurtPenaltiesIn(actor, s),
  });
}

/**
 * How a character's condition changes the Hit Thresholds of whoever they
 * attack. Being Hurt always does, whether or not it affects tests.
 */
export function getAttackConditionsIn(
  actor: CharacterView,
  s: SettingsView = liveSettings,
): DifficultyModifier[] {
  return getGeneralTestDifficultyModifiers(null, {
    exhausted: isExhaustedIn(actor, s),
    hurt: isHurtIn(actor, s),
    surprised: isSurprisedIn(actor, s),
  });
}

/**
 * What changes the Difficulty of the Stability test after a team crisis
 * (Fall of DELTA GREEN, p. 046): +1 while Shaken or worse (p. 113), and, as
 * it's made mid-operation, +1 while Exhausted (Trail of Cthulhu 2e, PG
 * p. 101) and +1 while Hurt or worse (PG p. 90)
 */
export function getTeamCrisisDifficultyModifiersIn(
  pc: PCView,
  s: SettingsView = liveSettings,
): DifficultyModifier[] {
  return getGeneralTestDifficultyModifiers(getStabilityStateIn(pc, s), {
    exhausted: isExhaustedIn(pc, s),
    hurt: hasHurtPenaltiesIn(pc, s),
  });
}

/** The Difficulty of the Stability test after a team crisis */
export function getTeamCrisisDifficultyIn(
  pc: PCView,
  s: SettingsView = liveSettings,
): number {
  return getTestDifficulty(
    crisisDifficulty,
    getTeamCrisisDifficultyModifiersIn(pc, s),
  );
}

/**
 * A Stability test's Difficulty, from its base: +1 while Shaken or worse
 * (Fall of DELTA GREEN, p. 113). Being Exhausted or Hurt doesn't count:
 * this is for rebuilding Bonds, between operations.
 */
export function getStabilityTestDifficultyIn(
  pc: PCView,
  base: number,
  s: SettingsView = liveSettings,
): number {
  return getTestDifficulty(base, getGeneralTestDifficultyModifiersIn(pc, s));
}

/** Whether the Agent has adapted to a trauma type */
export function isAdaptedToIn(
  pc: PCView,
  traumaTypeId: string,
  s: SettingsView = liveSettings,
): boolean {
  return getAdaptableTraumaTypesFrom(s).some(
    (type) =>
      type.id === traumaTypeId &&
      isAdapted(adaptationsOf(pc)[traumaTypeId] ?? 0),
  );
}

/** The trauma types the Agent has adapted to */
const adaptedTypesOf = (pc: PCView, s: SettingsView) =>
  getAdaptedTypes(getAdaptableTraumaTypesFrom(s), adaptationsOf(pc));

/** The names of the trauma types the Agent has adapted to */
export function getAdaptedTraumaNamesIn(
  pc: PCView,
  filter: (type: DeepReadonly<TraumaType>) => boolean = () => true,
  s: SettingsView = liveSettings,
): string[] {
  return adaptedTypesOf(pc, s)
    .filter(filter)
    .map((type) => type.name);
}

/** The highest a Bond can be raised to: 2 when adapted to something */
export function getBondCapIn(
  pc: PCView,
  s: SettingsView = liveSettings,
): number {
  return getBondCap(adaptedTypesOf(pc, s).some((type) => type.capsBonds));
}

/** The highest Sanity's rating can go, or null if Sanity rules are off */
export function getSanityCapIn(
  pc: PCView,
  s: SettingsView = liveSettings,
): number | null {
  if (!isSanityOn(s)) {
    return null;
  }
  const capAbility = pc.items
    .filter(isAbility)
    .find((item) => item.name === s.sanityCapAbility);
  return getSanityCap({
    base: s.sanityCapBase,
    capAbilityRating: capAbility?.system.rating ?? 0,
  });
}

/**
 * The caps on an ability's rating, with what each comes from (to say so):
 * adaptations, and Sanity's cap
 */
export function getRatingCapsIn(
  pc: PCView,
  abilityName: string,
  s: SettingsView = liveSettings,
): { cap: number; reason: string }[] {
  const caps: { cap: number; reason: string }[] = [];
  const adaptedTo = adaptedTypesOf(pc, s)
    .filter(({ cappedAbilities }) => cappedAbilities.includes(abilityName))
    .map((type) => type.name);
  if (adaptedTo.length > 0) {
    caps.push({
      cap: adaptedRatingCap,
      reason: getTranslated("AdaptedToTrauma", {
        Trauma: new Intl.ListFormat(game.i18n?.lang).format(adaptedTo),
      }),
    });
  }
  const sanityCap =
    abilityName === s.sanityAbility ? getSanityCapIn(pc, s) : null;
  if (sanityCap !== null) {
    caps.push({
      cap: sanityCap,
      reason: getTranslated("SanityCapReason", {
        Base: String(s.sanityCapBase),
        AbilityName: s.sanityCapAbility,
      }),
    });
  }
  return caps;
}

/** The cap on an ability's rating, if any: the lowest of its caps */
export function getRatingCapIn(
  pc: PCView,
  abilityName: string,
  s: SettingsView = liveSettings,
): number | null {
  const caps = getRatingCapsIn(pc, abilityName, s).map(({ cap }) => cap);
  return caps.length > 0 ? Math.min(...caps) : null;
}

const isDeltaGreenBond = (bond: ItemView) =>
  bond.type === c.bond && (bond.system.isDeltaGreen ?? false);

/** Bonds in display order: ordinary first, then DELTA GREEN, by name */
export function getBondsIn<T extends ItemView>(
  items: readonly T[],
): OfType<T, typeof c.bond>[] {
  return (
    items.filter((item) => item.type === c.bond) as OfType<T, typeof c.bond>[]
  ).toSorted((a, b) =>
    compareBonds(
      { name: a.name, isDeltaGreen: isDeltaGreenBond(a) },
      { name: b.name, isDeltaGreen: isDeltaGreenBond(b) },
    ),
  );
}

/**
 * Pillars of Sanity or Sources of Stability in display order: by name, the
 * lost ones last
 */
export function getSupportsIn<
  T extends ItemView,
  K extends typeof c.pillarOfSanity | typeof c.sourceOfStability,
>(items: readonly T[], type: K): OfType<T, K>[] {
  const isLost = (item: ItemView) =>
    item.type === type &&
    ((item.system as { isLost?: boolean }).isLost ?? false);
  return (
    items.filter((item) => item.type === type) as OfType<T, K>[]
  ).toSorted((a, b) =>
    compareSupports(
      { name: a.name, isLost: isLost(a) },
      { name: b.name, isLost: isLost(b) },
    ),
  );
}

/** Disorders in display order: by name, the cured ones last */
export function getDisordersIn<T extends ItemView>(
  items: readonly T[],
): OfType<T, typeof c.disorder>[] {
  const isCured = (item: ItemView) =>
    item.type === c.disorder && (item.system.isCured ?? false);
  return (
    items.filter((item) => item.type === c.disorder) as OfType<
      T,
      typeof c.disorder
    >[]
  ).toSorted((a, b) =>
    compareSupports(
      { name: a.name, isLost: isCured(a) },
      { name: b.name, isLost: isCured(b) },
    ),
  );
}

/** What a Bond shows: its points, and whether they've broken it */
export function getBondPointsOf(bond: ItemView): {
  points: number;
  isBroken: boolean;
} {
  const points = bond.type === c.bond ? (bond.system.points ?? 0) : 0;
  return { points, isBroken: isBondBroken(points) };
}

/**
 * Bonds that can be neglected for a new one (p. 129): ordinary ones that
 * aren't broken
 */
export function getNeglectableBondsIn<T extends ItemView>(
  items: readonly T[],
): OfType<T, typeof c.bond>[] {
  return getBondsIn(items).filter(
    (bond) => !isDeltaGreenBond(bond) && !getBondPointsOf(bond).isBroken,
  );
}

/**
 * Broken Bonds which a new Bond can re-form (p. 046: "rebuild it from
 * scratch"). DELTA GREEN Bonds form their own way.
 */
export function getReformableBondsIn<T extends ItemView>(
  items: readonly T[],
): OfType<T, typeof c.bond>[] {
  return getBondsIn(items).filter(
    (bond) => !isDeltaGreenBond(bond) && getBondPointsOf(bond).isBroken,
  );
}

/**
 * Investigative abilities in a category that the character has, by name. Some
 * may have no points left.
 */
export function getRatedAbilitiesInCategory<T extends ItemView>(
  items: readonly T[],
  categoryId: string,
): OfType<T, typeof c.investigativeAbility>[] {
  return (
    items.filter(
      (item) =>
        item.type === c.investigativeAbility &&
        item.system.categoryId === categoryId &&
        (item.system.rating ?? 0) >= 1,
    ) as OfType<T, typeof c.investigativeAbility>[]
  ).toSorted((a, b) => a.name.localeCompare(b.name));
}

/**
 * Abilities whose points can go on the test to rebuild or establish a Bond
 * (p. 128): Interpersonal ones by default, that the character has. Some may
 * have no points left.
 */
export function getRebuildSpendAbilitiesIn<T extends ItemView>(
  items: readonly T[],
  s: SettingsView = liveSettings,
): OfType<T, typeof c.investigativeAbility>[] {
  return getRatedAbilitiesInCategory(items, s.bondRebuildSpendCategory);
}

/** The Difficulty of a Stability test against this trauma */
export function getTraumaTestDifficultyIn(
  pc: PCView,
  trauma: Pick<TraumaType, "id" | "difficulty" | "adaptedDifficulty">,
  s: SettingsView = liveSettings,
): number | null {
  const stability = getStabilityAbilityIn(pc.items, s);
  if (stability === undefined) {
    return null;
  }
  return getTraumaDifficulty({
    ...trauma,
    adapted: isAdaptedToIn(pc, trauma.id, s),
    exhausted: isExhaustedIn(pc, s),
    hurt: hasHurtPenaltiesIn(pc, s),
    surprised: isSurprisedIn(pc, s),
    state: getTraumaState(
      stability.system.pool ?? 0,
      getStabilityThresholds(s),
    ),
  });
}

/** Progress towards adapting to a trauma type */
export function getAdaptationProgressIn(
  pc: PCView,
  traumaTypeId: string,
): number {
  return adaptationsOf(pc)[traumaTypeId] ?? 0;
}

/** The personal details in a slot (e.g. the occupation's), in order */
export function getPersonalDetailsInSlotIn<T extends ItemView>(
  items: readonly T[],
  slotIndex: number,
): OfType<T, typeof c.personalDetail>[] {
  return items.filter(
    (item) =>
      item.type === c.personalDetail &&
      (item.system.slotIndex ?? 0) === slotIndex,
  ) as OfType<T, typeof c.personalDetail>[];
}

/** The Network ability, which contacts' points come from */
export function getNetworkAbilityIn<T extends ItemView>(
  items: readonly T[],
  s: SettingsView = liveSettings,
): OfType<T, typeof c.generalAbility> | undefined {
  return findGeneralAbilityIn(items, s.networkAbility);
}

/** Network contacts (Fall of DELTA GREEN, p. 068), by name */
export function getNetworkContactsIn<T extends ItemView>(
  items: readonly T[],
): OfType<T, typeof c.networkContact>[] {
  return (
    items.filter((item) => item.type === c.networkContact) as OfType<
      T,
      typeof c.networkContact
    >[]
  ).toSorted((a, b) => a.name.localeCompare(b.name));
}

/** Dedicated pools (Trail of Cthulhu 2e, PG p. 81), by name */
export function getDedicatedPoolsIn<T extends ItemView>(
  items: readonly T[],
): OfType<T, typeof c.dedicatedPool>[] {
  return (
    items.filter((item) => item.type === c.dedicatedPool) as OfType<
      T,
      typeof c.dedicatedPool
    >[]
  ).toSorted((a, b) => a.name.localeCompare(b.name));
}

type PoolView = OfType<ItemView, typeof c.dedicatedPool>;

const getScope = (pool: PoolView) => ({
  abilities: pool.system.abilities ?? [],
  anyInvestigative: pool.system.anyInvestigative ?? false,
});

/** The dedicated pools with points left which work for an ability */
export function getPoolsForAbilityIn<T extends ItemView>(
  items: readonly T[],
  ability: { readonly name: string; readonly type: string },
): OfType<T, typeof c.dedicatedPool>[] {
  return getDedicatedPoolsIn(items).filter((item) => {
    const pool = item as PoolView;
    return (pool.system.pool ?? 0) > 0 && worksFor(getScope(pool), ability);
  });
}

/**
 * The extra points an ability has from dedicated pools which name it. (Not the
 * ones for any Investigative ability: marking every one says nothing.)
 */
export function getNamedPoolPointsIn(
  items: readonly ItemView[],
  abilityName: string,
): number {
  return getDedicatedPoolsIn(items)
    .filter((pool) => isNamedIn(getScope(pool), abilityName))
    .reduce((total, pool) => total + (pool.system.pool ?? 0), 0);
}

/**
 * What an ability refreshes to: its rating, except that Network leaves out
 * what contacts still hold, so its pool and theirs add up to its rating
 */
export function getRefreshTargetIn(
  pc: Pick<PCView, "items">,
  ability: {
    readonly _id: string | null;
    readonly system: { readonly rating?: number };
  },
  s: SettingsView = liveSettings,
): number {
  const rating = ability.system.rating ?? 0;
  if (
    !s.useNetworkContacts ||
    ability._id !== getNetworkAbilityIn(pc.items, s)?._id
  ) {
    return rating;
  }
  return getNetworkRefreshPool({
    rating,
    contactPools: getNetworkContactsIn(pc.items).map(
      (contact) => contact.system.pool ?? 0,
    ),
  });
}

/** How many points fewer refreshes give, for what a PC has adapted to */
export function getRefreshPenaltyIn(
  pc: PCView,
  s: SettingsView = liveSettings,
): number {
  return getAdaptationEffects(
    getAdaptableTraumaTypesFrom(s),
    pc.system.adaptations,
  ).refreshPenalty;
}

/** The Network points contacts still hold */
export function getContactPointsIn(items: readonly ItemView[]): number {
  return getNetworkContactsIn(items).reduce(
    (total, contact) => total + (contact.system.pool ?? 0),
    0,
  );
}
