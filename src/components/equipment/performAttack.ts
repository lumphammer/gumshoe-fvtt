import { buildAbilityCardContent } from "../../functions/buildAbilityCardContent";
import { getTranslated } from "../../functions/getTranslated";
import { assertGame } from "../../functions/isGame";
import { PoolTerm } from "../../fvtt-exports";
import { systemLogger } from "../../functions/utilities";
import { getDrawsToRoll } from "../../module/abilityTests/draws";
import {
  refundSpends,
  takeSpends,
} from "../../module/abilityTests/refundSpends";
import { isNPCActor } from "../../module/actors/npc";
import type { AnyRoll } from "../../module/attacks/attackTargets";
import {
  addTargetsForTokens,
  getCombatIdFor,
  createAttackTarget,
  fillMissingDamageRolls,
  getAutofireRulesLive,
  pickSingleTargetToken,
  pickTargetTokens,
  rollToRecord,
} from "../../module/attacks/attackTargets";
import type { PoolSpend } from "../../module/dedicatedPools/rules";
import { getPoolDraws } from "../../module/dedicatedPools/rules";
import { isExhausted } from "../../module/exhaustion/isExhausted";
import { isHurt } from "../../module/hurt/isHurt";
import { isSurprised } from "../../module/surprise/surprise";
import type { FireMode } from "../../module/attacks/rules";
import { isFoundEmpty, runsOutOnOne } from "../../module/attacks/emptyGunRules";
import { getFullAutoLethality } from "../../module/attacks/lethality";
import {
  getFullAutoPoolLeft,
  isMarginAutofire,
} from "../../module/attacks/marginAutofire";
import {
  getAvailableFireModes,
  getJamUpdate,
  getMinimumSpend,
  isSamePendingJam,
  isShotDry,
  isMultiTargetAttack,
  payForAttack,
} from "../../module/attacks/rules";
import type { AttackData } from "../../module/attacks/types";
import type { CalledShot } from "../../module/calledShots/rules";
import { canCallShot } from "../../module/calledShots/rules";
import { extraDieCost, getTestDice } from "../../module/mastery/rules";
import type { ZeroRatedRules } from "../../module/zeroRated/rules";
import { assertAbilityItem, isAbilityItem } from "../../module/items/exports";
import { isGeneralAbilityItem } from "../../module/items/generalAbility";
import type { InvestigatorItem } from "../../module/items/InvestigatorItem";
import type { WeaponItem } from "../../module/items/weapon";
import { settings } from "../../settings/settings";
import { consumeWeaponAmmo, hasAmmoFor } from "./consumeWeaponAmmo";

/**
 * Points spent from another ability, which count towards a minimum spend but
 * don't add to the roll (Athletics and Stability on full-auto, p. 100)
 */
export type ExtraSpend = {
  ability: InvestigatorItem;
  spend: number;
};

export type PerformAttackArgs1 = {
  spend: number;
  setSpend: (value: number) => void;
  weapon: WeaponItem;
  ability: InvestigatorItem | undefined;
  /**
   * points from dedicated pools (see `dedicatedPools/rules.ts`), as good as
   * the ability's own
   */
  poolSpends?: readonly PoolSpend[];
  resetPoolSpends?: () => void;
  restorePoolSpends?: () => void;
  /** only used for full-auto */
  extraSpends?: ExtraSpend[];
  resetExtraSpends?: () => void;
  /** buy an extra die (Mastery: Trail of Cthulhu 2e, PG p. 85) */
  extraDie?: boolean;
  setExtraDie?: (value: boolean) => void;
  /** where it's aimed, if anywhere in particular */
  calledShot?: CalledShot | null;
  /** the next attack is an ordinary one, unless this one goes wrong */
  clearCalledShot?: () => void;
  restoreCalledShot?: () => void;
};

export type PerformAttackArgs2 = {
  rangeName: string;
  rangeDamage: number;
  /**
   * points needed to shoot at this range at all, taken from the same pool as
   * the spend but not added to the roll (Extended Range, p. 098)
   */
  rangeSpend?: number;
  fireMode: FireMode;
  /** who it's at, if that's been decided already: otherwise, their target */
  token?: TokenDocument | null;
  /** if it's one of two pistols: points for that, which don't add to the roll */
  twoPistols?: { spend: number; hitThresholdModifier: number };
};

/**
 * Build the attack data. With damage application on, this includes the user's
 * current target (or all of them, for full-auto): the attack's own damage
 * roll goes to the first if it needs one, and anything else needed (e.g. for a
 * critical hit) gets rolled here.
 */
async function buildAttackData({
  fireMode,
  rangeName,
  hitRoll,
  attackSpend,
  damageRoll,
  damageFormula,
  damageParams,
  weapon,
  zeroRated,
  calledShot,
  emptyOnOne,
  oneCanJam,
  token: chosenToken,
  secondTargetModifier,
}: {
  fireMode: FireMode;
  rangeName: string;
  hitRoll: AnyRoll;
  attackSpend: number;
  damageRoll: AnyRoll;
  damageFormula: string;
  damageParams: Record<string, number>;
  weapon: WeaponItem;
  /** the rules for attacking with a zero-rated ability, or null if rated */
  zeroRated: ZeroRatedRules | null;
  calledShot: CalledShot | null;
  /** see `runsOutOnOne` */
  emptyOnOne: boolean;
  oneCanJam: boolean;
  /** undefined for whoever the user has targeted */
  token: TokenDocument | null | undefined;
  secondTargetModifier: number;
}): Promise<{ attack: AttackData; extraRolls: AnyRoll[] }> {
  assertGame(game);
  const marginAutofire = isMarginAutofire(fireMode, getAutofireRulesLive());
  const hitDie = hitRoll.dice[0]?.total ?? 0;
  const oneIsDamagingFailure = zeroRated?.oneIsDamagingFailure ?? false;
  let attack: AttackData = {
    fireMode,
    rangeName,
    hitTotal: hitRoll.total ?? 0,
    hitDie,
    attackSpend,
    attackerIsHurt: isHurt(weapon.actor),
    attackerIsExhausted: isExhausted(weapon.actor),
    attackerIsSurprised: isSurprised(weapon.actor),
    zeroRatedHitThresholdModifier: zeroRated?.difficultyModifier ?? 0,
    oneIsDamagingFailure,
    gunFoundEmpty:
      emptyOnOne &&
      isFoundEmpty({
        hitDie,
        loadState: weapon.system.loadState,
        oneCanJam,
        oneIsDamagingFailure,
      }),
    secondTargetHitThresholdModifier: secondTargetModifier,
    isGunfire: weapon.system.isGunfire,
    calledShot,
    burstSize: weapon.system.ammoPerBurst,
    marginAutofire,
    isShotDry:
      settings.useLethalityAndAutofire.get() &&
      settings.useShotDryAndJams.get() &&
      isShotDry({ fireMode, hitDie }),
    lethality:
      fireMode === "fullAuto" && !marginAutofire
        ? getFullAutoLethality({
            weaponFireModes: weapon.system.fireModes,
            weaponLethality: weapon.system.lethality,
          })
        : settings.useLethalityAndAutofire.get()
          ? weapon.system.lethality
          : null,
    damageFormula,
    damageParams,
    unusedDamageRolls: [rollToRecord(damageRoll)],
    targets: [],
  };
  const extraRolls: AnyRoll[] = [];
  if (!settings.useDamageApplication.get()) {
    return { attack, extraRolls };
  }
  // only use targets here, not selection: your selected token is usually
  // the one doing the shooting
  if (isMultiTargetAttack(attack)) {
    const added = await addTargetsForTokens(
      attack,
      pickTargetTokens({ allowSelected: false }),
    );
    return { attack: added.attack, extraRolls: added.rolls };
  }
  const token =
    chosenToken === undefined
      ? pickSingleTargetToken({ allowSelected: false })
      : chosenToken;
  if (token) {
    const filled = await fillMissingDamageRolls(
      attack,
      createAttackTarget(token),
    );
    extraRolls.push(...filled.rolls);
    attack = { ...filled.attack, targets: [filled.target] };
  }
  return { attack, extraRolls };
}

/**
 * Actors with an attack under way (from this client). They take turns, whatever
 * they're attacking with, so two attacks can't spend the same points.
 */
export const actorsAttacking = new WeakSet<Actor>();

/** @returns whether the attack was made */
export const performAttack =
  ({
    spend,
    ability,
    weapon,
    setSpend,
    poolSpends = [],
    resetPoolSpends,
    restorePoolSpends,
    extraSpends = [],
    resetExtraSpends,
    extraDie = false,
    setExtraDie,
    calledShot: wantedCalledShot = null,
    clearCalledShot,
    restoreCalledShot,
  }: PerformAttackArgs1) =>
  async ({
    rangeName,
    rangeDamage,
    rangeSpend = 0,
    fireMode,
    token,
    twoPistols,
  }: PerformAttackArgs2): Promise<boolean> => {
    assertGame(game);
    assertAbilityItem(ability);
    const attacker = weapon.actor;
    if (attacker === null) {
      return false;
    }
    const zeroRated = ability.system.getZeroRatedRules("attack");
    if (zeroRated?.needsRating) {
      ui.notifications?.warn(
        getTranslated("NeedsARatingToAttack", { AbilityName: ability.name }),
      );
      return false;
    }
    if (extraDie && !ability.system.canBuyExtraDie()) {
      ui.notifications?.warn(
        getTranslated("CantUseMastery", { AbilityName: ability.name }),
      );
      return false;
    }
    const calledShot =
      settings.useCalledShots.get() && canCallShot(fireMode)
        ? wantedCalledShot
        : null;
    const extraDieSpend = extraDie ? extraDieCost : 0;
    const secondPistolSpend = twoPistols?.spend ?? 0;
    const autofireRules = getAutofireRulesLive();
    const marginAutofire = isMarginAutofire(fireMode, autofireRules);
    // the attack panel shouldn't let these through, but just in case
    const availableFireModes = getAvailableFireModes({
      weaponFireModes: weapon.system.fireModes,
      autofireRules,
    });
    if (!availableFireModes.includes(fireMode)) {
      return false;
    }
    const minimumSpend = getMinimumSpend({
      fireMode,
      weaponFireModes: weapon.system.fireModes,
      autofireRules,
    });
    // other abilities only help towards full-auto's minimum spend
    const usableExtraSpends =
      fireMode === "fullAuto" && minimumSpend > 0 ? extraSpends : [];
    const draws = getPoolDraws(poolSpends);
    // what adds to the roll
    const attackSpend = Number(spend) + getDrawsToRoll(draws);
    const totalSpend =
      attackSpend +
      usableExtraSpends.reduce((total, extra) => total + extra.spend, 0);
    if (totalSpend < minimumSpend) {
      return false;
    }
    // the panel only checks ammo and spend as of its last render, so a quick
    // second click could fire again before this attack has used them up
    // (a pair of pistols has its own hold on them: see `performTwoPistolAttack`)
    if (twoPistols === undefined && actorsAttacking.has(attacker)) {
      return false;
    }
    const emptyOnOne = runsOutOnOne(weapon.system, {
      useEmptyGuns: settings.useEmptyGuns.get(),
    });
    if (!hasAmmoFor(weapon.system, fireMode, marginAutofire, emptyOnOne)) {
      return false;
    }
    const useJams =
      autofireRules === "margin" ||
      (settings.useLethalityAndAutofire.get() &&
        settings.useShotDryAndJams.get());
    if (useJams && weapon.system.jammed) {
      ui.notifications?.warn(getTranslated("WeaponIsJammed"));
      return false;
    }
    actorsAttacking.add(attacker);
    try {
      // pools can change after the points were chosen, e.g. if they get
      // spent from the ability's own sheet or another weapon. Check them and
      // take the points straight away, before anything else can spend them.
      const currentPool =
        ability && isAbilityItem(ability) ? ability.system.pool : 0;
      const combatId = getCombatIdFor(attacker);
      // (a copy: the update below changes the weapon's)
      const poolUsedBefore = weapon.system.fullAutoPoolUsed && {
        ...weapon.system.fullAutoPoolUsed,
      };
      const payment = payForAttack({
        pool: currentPool,
        fullAutoPool: marginAutofire
          ? getFullAutoPoolLeft({
              size: weapon.system.fullAutoPool,
              used: poolUsedBefore,
              combatId,
              rating: ability.system.rating,
            })
          : 0,
        spend: Number(spend),
        costs: rangeSpend + extraDieSpend + secondPistolSpend,
      });
      if (
        !payment.affordable ||
        usableExtraSpends.some(
          (extra) =>
            !isAbilityItem(extra.ability) ||
            extra.spend > extra.ability.system.pool,
        )
      ) {
        ui.notifications?.warn(getTranslated("NotEnoughPointsToSpend"));
        return false;
      }
      // if anything goes wrong before the attack is made, these give the
      // points back. They add back what was taken rather than restoring the
      // old value, so they don't undo anything else spent in the meantime.
      const refunds: (() => Promise<void>)[] = [];
      const giveBack = async () => {
        for (const refund of refunds.reverse()) {
          await refund().catch(console.error);
        }
      };
      let shotDry = false;
      try {
        const poolSpend = currentPool - payment.pool;
        const refused = await takeSpends(ability, {
          spend: poolSpend,
          draws,
        }).catch((error: unknown) => {
          // (a module can stop these updates: then none are made, and there's
          // nothing to give back)
          systemLogger.warn("Couldn't take the points for an attack", error);
          return null;
        });
        if (refused === null) return false;
        if (refused) {
          ui.notifications?.warn(
            getTranslated("NotEnoughPoolPoints", { PoolName: refused.name }),
          );
          return false;
        }
        refunds.push(async () => {
          // (first, as it doesn't need the points back)
          restoreCalledShot?.();
          restorePoolSpends?.();
          await refundSpends({ ability, spend: poolSpend, draws });
          setSpend(spend);
          setExtraDie?.(extraDie);
        });
        if (payment.fullAutoPoolUsed > 0) {
          const updated = await weapon.update({
            system: {
              fullAutoPoolUsed: {
                combatId,
                points:
                  payment.fullAutoPoolUsed +
                  (poolUsedBefore?.combatId === combatId
                    ? poolUsedBefore.points
                    : 0),
              },
            },
          });
          if (!updated) {
            await giveBack();
            return false;
          }
          refunds.push(async () => {
            // (unless it's been reset, or there's a new fight, since)
            const now = weapon.system.fullAutoPoolUsed;
            if (now === null || now.combatId !== combatId) return;
            await weapon.update({
              system: {
                fullAutoPoolUsed: {
                  combatId,
                  points: Math.max(0, now.points - payment.fullAutoPoolUsed),
                },
              },
            });
          });
        }
        resetPoolSpends?.();
        setSpend(0);
        setExtraDie?.(false);
        clearCalledShot?.();
        for (const extra of usableExtraSpends) {
          const extraAbility = extra.ability;
          if (extra.spend > 0 && isAbilityItem(extraAbility)) {
            const previous = extraAbility.system.pool;
            const next = Math.max(0, previous - extra.spend);
            if (!(await extraAbility.system.setPool(next))) {
              await giveBack();
              return false;
            }
            refunds.push(async () => {
              await extraAbility.system.setPool(
                extraAbility.system.pool + (previous - next),
              );
            });
          }
        }
        resetExtraSpends?.();

        const damage = weapon.system.damage;

        const useBoost = settings.useBoost.get();
        const isBoosted =
          useBoost && ability !== undefined && ability.system.boost;
        const boost = isBoosted ? 1 : 0;

        let hitTerm = `${getTestDice(extraDie)} + @spend`;
        const hitParams: { [name: string]: number } = {
          spend: spend * ability.system.getRollPerPoint(),
        };
        if (draws.length > 0) {
          hitTerm += " + @pools";
          hitParams["pools"] =
            getDrawsToRoll(draws) * ability.system.getRollPerPoint();
        }
        if (isBoosted) {
          hitTerm += " + @boost";
          hitParams["boost"] = boost;
        }

        const useNpcBonuses =
          settings.useNpcCombatBonuses.get() &&
          ability?.isOwned &&
          ability.parent &&
          isNPCActor(ability.parent) &&
          isGeneralAbilityItem(ability);

        const parent = ability.parent;
        if (useNpcBonuses) {
          hitTerm += " + @npcCombatBonus";
          if (isNPCActor(parent)) {
            hitParams["npcCombatBonus"] = parent.system.combatBonus;
          }
          hitTerm += " + @abilityCombatBonus";
          hitParams["abilityCombatBonus"] = ability.system.combatBonus;
        }
        const hitRoll = new Roll(hitTerm, hitParams);

        await hitRoll.evaluate();

        hitRoll.dice[0].options = {
          rollOrder: 1,
        };

        hitRoll.dice[0].options.rollOrder = 1;

        let damageTerm = "1d6 + @damage + @rangeDamage";
        const damageParams: { [name: string]: number } = {
          damage,
          rangeDamage,
        };
        if (useNpcBonuses) {
          damageTerm += " + @npcDamageBonus";
          if (isNPCActor(parent)) {
            damageParams["npcDamageBonus"] = parent.system.damageBonus;
          }
          damageTerm += " + @abilityDamageBonus";
          damageParams["abilityDamageBonus"] = ability.system.damageBonus;
        }
        // "Fighting Without Abilities": usually -2
        if (zeroRated !== null && zeroRated.damageModifier !== 0) {
          damageTerm += " + @zeroRatedDamage";
          damageParams["zeroRatedDamage"] = zeroRated.damageModifier;
        }
        if (calledShot !== null && calledShot.damageModifier !== 0) {
          damageTerm += " + @calledShotDamage";
          damageParams["calledShotDamage"] = calledShot.damageModifier;
        }

        const damageRoll = new Roll(damageTerm, damageParams);
        await damageRoll.evaluate();
        damageRoll.dice[0].options.rollOrder = 2;

        const { attack, extraRolls } = await buildAttackData({
          fireMode,
          rangeName,
          hitRoll,
          attackSpend,
          damageRoll,
          damageFormula: damageTerm,
          damageParams,
          weapon,
          zeroRated,
          calledShot,
          emptyOnOne,
          oneCanJam: useJams && fireMode === "fullAuto",
          token,
          secondTargetModifier: twoPistols?.hitThresholdModifier ?? 0,
        });
        extraRolls.forEach((roll, i) => {
          roll.dice[0].options.rollOrder = 3 + i;
        });
        shotDry = attack.isShotDry;
        // somebody else can have fired the last of it in the meantime (the
        // lock is only for this client)
        if (emptyOnOne && weapon.system.loadState === "empty") {
          ui.notifications?.warn(getTranslated("Out of ammo"));
          await giveBack();
          return false;
        }
        // with the rule off, any count gets cleared, and nothing starts a new
        // one, so turning the rule on never counts rolls made while it was off
        const jamUpdate = useJams
          ? getJamUpdate({
              fireMode,
              hitDie: attack.hitDie,
              pendingJam: weapon.system.pendingJam,
              combatId,
              marginAutofire,
            })
          : { jams: false, pendingJam: null };
        const jams = jamUpdate.jams;
        const jammedBefore = weapon.system.jammed;
        const pendingJamBefore = weapon.system.pendingJam && {
          ...weapon.system.pendingJam,
        };
        // Trail of Cthulhu's full-auto takes a round to reload after, and Shot
        // Dry empties it too
        const loadStateBefore = weapon.system.loadState;
        const loadState = !emptyOnOne
          ? loadStateBefore
          : attack.gunFoundEmpty || marginAutofire || shotDry
            ? "empty"
            : "used";
        // save these before announcing them, so the card can't claim a jam
        // the weapon doesn't have
        if (
          jams ||
          loadState !== loadStateBefore ||
          !isSamePendingJam(jamUpdate.pendingJam, weapon.system.pendingJam)
        ) {
          const updated = await weapon.update({
            system: {
              jammed: weapon.system.jammed || jams,
              pendingJam: jamUpdate.pendingJam,
              ...(emptyOnOne && { loadState }),
            },
          });
          // a module can stop this too (nothing's returned either if there was
          // nothing left to change)
          if (
            !updated &&
            ((jams && !weapon.system.jammed) ||
              (emptyOnOne && weapon.system.loadState !== loadState))
          ) {
            await giveBack();
            return false;
          }
          refunds.push(async () => {
            await weapon.update({
              system: {
                jammed: jammedBefore,
                pendingJam: pendingJamBefore,
                // (unless it's been reloaded since)
                ...(emptyOnOne &&
                  weapon.system.loadState === loadState && {
                    loadState: loadStateBefore,
                  }),
              },
            });
          });
        }

        const rolls = [hitRoll, damageRoll, ...extraRolls];
        // @ts-expect-error fvtt-types
        const pool = PoolTerm.fromRolls(rolls);
        const actualRoll = Roll.fromTerms([pool]);

        const message = await actualRoll.toMessage({
          type: "attack",
          speaker: ChatMessage.getSpeaker({
            actor: weapon.actor as Actor.Stored,
          }),
          // a bare marker for the card to render into. Without some content,
          // Foundry would fill the message with its own roll display.
          content: buildAbilityCardContent({}),
          system: {
            ...attack,
            weaponJammed: jams,
            weaponUuid: weapon.uuid,
            abilityName: ability.name,
            weaponName: weapon.name,
            weaponImg: weapon.img ?? "",
            rangeSpend,
            extraDieSpend,
            secondPistolSpend,
            pools: draws.map(({ name, spend }) => ({ name, spend })),
          },
        });
        // a module can stop a message being posted: then there's no attack
        if (!message) {
          await giveBack();
          return false;
        }
      } catch (error) {
        await giveBack();
        throw error;
      }

      // (there's no count to take it from: see `loadState` above)
      if (emptyOnOne) return true;
      await consumeWeaponAmmo(weapon.system, fireMode, marginAutofire);
      // Shot Dry empties the weapon (p. 101)
      if (shotDry && weapon.system.usesAmmo) {
        await weapon.system.setAmmo(0);
      }
      return true;
    } finally {
      if (twoPistols === undefined) actorsAttacking.delete(attacker);
    }
  };
