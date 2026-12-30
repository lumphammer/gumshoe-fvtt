import type { CalledShot } from "../calledShots/rules";
import type { Lethality } from "./lethality";
import type { Darkness } from "../darkness/rules";
import type { Cover, FireMode } from "./rules";

/** One damage roll, keeping the raw die so later rules (Lethality) can use it */
export type DamageRollRecord = {
  die: number;
  total: number;
  /**
   * what the die really rolled, if they paid to replace it with their spend
   * (see `stayDownRules.ts`), or null
   */
  rolledDie: number | null;
};

/** A record of damage having been applied, so it can be undone */
export type AppliedDamageRecord = {
  previousHealth: number;
  newHealth: number;
};

export type AttackTargetData = {
  /** local id for this entry, so a token can't get confused with itself */
  id: string;
  tokenUuid: string;
  /** snapshot, in case the token goes away */
  name: string;
  img: string;
  cover: Cover;
  /** how dark it is where they are */
  darkness: Darkness;
  /** carrying a light, or caught in the glow of one */
  litUp: boolean;
  /** snapshot of whether they were surprised, and so easier to hit */
  surprised: boolean;
  /** when null, use the target's armor stat */
  armorOverride: number | null;
  /** chosen to get Shot Dry's extra damage */
  shotDryBonus: boolean;
  /** added by walking fire, or paid for, rather than aimed at */
  walked: boolean;
  /**
   * for Trail of Cthulhu's automatic fire: how many of the attack's instances
   * of damage they take, if there are that many. (The first target takes
   * whatever the others don't.)
   */
  instances: number;
  damageRolls: DamageRollRecord[];
  applied: AppliedDamageRecord | null;
};

/**
 * The combat rules' view of an attack: the system data of an `attack` chat
 * message, minus the weapon details used for display. Must match
 * `attackDataSchema` (see attackDataTypes.test-d.ts).
 */
export type AttackData = {
  fireMode: FireMode;
  /** e.g. "close range" (see `WeaponAttackPanel`) */
  rangeName: string;
  hitTotal: number;
  /** the unmodified die, for critical hits */
  hitDie: number;
  /** the points they spent to add to the hit roll */
  attackSpend: number;
  /** snapshot of whether the attacker was Hurt when they attacked */
  attackerIsHurt: boolean;
  /**
   * snapshot of whether the attacker was Exhausted when they attacked (with
   * the rule on)
   */
  attackerIsExhausted: boolean;
  /**
   * snapshot of whether the attacker was surprised when they attacked (with
   * the rule on)
   */
  attackerIsSurprised: boolean;
  /**
   * added to every target's Hit Threshold: the attacker had a rating of 0 in
   * the ability (see `zeroRated/rules.ts`)
   */
  zeroRatedHitThresholdModifier: number;
  /**
   * the attacker had a rating of 0 in the ability, and its rules make a 1 an
   * automatic miss, and a damaging failure (with a firearm, hitting yourself
   * or an ally)
   */
  oneIsDamagingFailure: boolean;
  /** a 1 found the gun empty, so it misses (see `emptyGunRules.ts`) */
  gunFoundEmpty: boolean;
  /**
   * added to the target's Hit Threshold: one of the two enemies they fired two
   * pistols at (see `twoPistols.ts`)
   */
  secondTargetHitThresholdModifier: number;
  isGunfire: boolean;
  /**
   * where it was aimed, if it was a called shot. Its extra damage is in the
   * damage formula already
   */
  calledShot: CalledShot | null;
  /** snapshot of the weapon's ammo per burst: the bullets a burst shares out */
  burstSize: number;
  /**
   * fired full-auto by Trail of Cthulhu's rules: extra instances of damage by
   * margin (see `marginAutofire.ts`)
   */
  marginAutofire: boolean;
  /** an unmodified 6 on full-auto, with the Shot Dry rule on */
  isShotDry: boolean;
  /** snapshot of the weapon's Lethality, if it has one and the rule is on */
  lethality: Lethality | null;
  /** so we can roll more damage later, e.g. for a crit or a new target */
  damageFormula: string;
  damageParams: Record<string, number>;
  /** damage rolls which belong to the attack but no target is using */
  unusedDamageRolls: DamageRollRecord[];
  targets: AttackTargetData[];
};
