import type { EquipmentFieldMetadata } from "@lumphammer/investigator-fvtt-types";

import type * as constants from "./constants";
import type { AbilityTestEdit } from "./module/abilityTests/abilityTestEdits";
import type { AttackEdit } from "./module/attacks/attackEdits";
import type { GroupTestRequest } from "./module/groupTests/rules";
import type { HealingRequest } from "./module/healing/rules";
import type { PillarLossEdit } from "./module/pillars/pillarLossEdits";
// SOCKET STUFF ----------------------------------------------------------------

/**
 * args passed to the `requestTurnPass` hook. this is sent out over the
 * websocket and broadcast to everyone. the GM's client picks it up and acts on
 * it.
 */
export type RequestTurnPassArgs = {
  combatantId: string;
};

/**
 * args passed to the `editAttack` hook. Everyone but the active GM sends
 * this to get the GM's client to make a change to an attack card (see
 * `editAttack`).
 */
export type EditAttackArgs = {
  messageId: string;
  edit: AttackEdit;
};

/**
 * args passed to the `editAbilityTest` hook: everyone but the active GM sends
 * this to get the GM's client to change an ability test card (see
 * `editAbilityTest`).
 */
export type EditAbilityTestArgs = {
  messageId: string;
  edit: AbilityTestEdit;
};

/**
 * args passed to the `requestHealing` hook: everyone but the active GM sends
 * this to get the GM's client to heal someone, or undo it (see
 * `module/healing`).
 */
export type RequestHealingArgs = { request: HealingRequest };

/**
 * args passed to the `requestGroupTest` hook: everyone but the active GM sends
 * this to get the GM's client to post or change a group test card (see
 * `module/groupTests`).
 */
export type RequestGroupTestArgs = { request: GroupTestRequest };

/**
 * args passed to the `editPillarLoss` hook: everyone but the active GM sends
 * this to get the GM's client to settle a card about losing Pillars of Sanity
 * (see `module/pillars`).
 */
export type EditPillarLossArgs = {
  messageId: string;
  edit: PillarLossEdit;
};

export type SystemSocketAction =
  | {
      type: "requestNextTurn";
    }
  | {
      type: "requestTurnPass";
      combatantId: string;
    }
  | ({
      type: "editAttack";
    } & EditAttackArgs)
  | ({
      type: "editAbilityTest";
    } & EditAbilityTestArgs)
  | ({
      type: "requestHealing";
    } & RequestHealingArgs)
  | ({
      type: "requestGroupTest";
    } & RequestGroupTestArgs)
  | ({
      type: "editPillarLoss";
    } & EditPillarLossArgs);

// FOUNDRY STUFF ---------------------------------------------------------------

/** Foundry's idea of a resource */
export type Resource = {
  min?: number;
  max: number;
  value: number;
};

// MORIBUND WORLD --------------------------------------------------------------

/** MW Injury status */
export type MwInjuryStatus =
  | "uninjured"
  | "hurt"
  | "down"
  | "unconscious"
  | "dead";

/** difficulty levels for MW */
export type MWDifficulty = "easy" | number;

// #############################################################################
// #############################################################################
// Item stuff
// #############################################################################
// #############################################################################

export type AbilityType =
  | typeof constants.investigativeAbility
  | typeof constants.generalAbility;

export type Unlock = {
  id: string;
  rating: number;
  description: string;
};

export type SituationalModifier = {
  id: string;
  situation: string;
  modifier: number;
};

export type SpecialitiesMode = "one" | "twoThreeFour";

export type MwRefreshGroup = 2 | 4 | 8;

export type MwType =
  | "tweak"
  | "spell"
  | "cantrap"
  | "enchantedItem"
  | "meleeWeapon"
  | "missileWeapon"
  | "manse"
  | "sandestin"
  | "retainer";
export type RangeTuple = [number, number, number, number];

/** system data forMoribund World stuff */
export type MwItemSystemData = {
  mwType: MwType;
  notes: string;
  charges: number;
  ranges: RangeTuple;
};

/** system data forpersonal details */
export type PersonalDetailSystemData = {
  notes: string;
  slotIndex: number;
  compendiumPackId: string | null;
};

export type CardCategoryMembership = {
  categoryId: string;
  nonlethal: boolean;
  worth: number;
};

export type CardSystemData = {
  cardCategoryMemberships: CardCategoryMembership[];
  styleKeyCategoryId: string | null;
  supertitle: string;
  title: string;
  subtitle: string;
  effects: string;
  description: string;
  type: string;
  flags: string[];
  active: boolean;
  continuity: boolean;
};

// #############################################################################
// #############################################################################
// UTILITY LIBRARY
// #############################################################################
// #############################################################################

/**
 * this is wild - extract a subset of prperties from a type based on a test
 * see https://stackoverflow.com/a/57386444/212676
 *
 * this was a dumb experiment but i'm leaving it here because TS is cool.
 */
export type PickByType<T, P> = Omit<
  T,
  { [K in keyof T]: T[K] extends P ? never : K }[keyof T]
>;

// eslint-disable-next-line typescript/no-unsafe-function-type
export type RecursivePartial<T> = T extends Function
  ? T
  : {
      [P in keyof T]?: RecursivePartial<T[P]>;
    };

// eslint-disable-next-line typescript/no-unsafe-function-type
export type RecursiveRequired<T> = T extends Function
  ? T
  : {
      [P in keyof T]-?: RecursiveRequired<T[P]>;
    };

export type EquipmentFieldType = Pick<EquipmentFieldMetadata, "type">["type"];

export type Mandatory<T> = Exclude<T, undefined | null>;
