import {
  getGeneralTestDifficultyModifiers,
  getZeroRatedDifficultyModifiers,
  toStoredDifficultyModifier,
  standardDifficulty,
} from "../abilityTests/outcome";
import { assertGame } from "../../functions/isGame";
import { nanoid } from "nanoid";

import * as constants from "../../constants";
import { buildAbilityCardContent } from "../../functions/buildAbilityCardContent";
import { getTranslated } from "../../functions/getTranslated";
import { maybeNotesObjectToString } from "../../functions/maybeNotesObjectToString";
import { migrateValue } from "../../functions/migrateValue";
import { TypeDataModel } from "../../fvtt-exports";
import { settings } from "../../settings/settings";
import { liveSettings } from "../../settings/settingsView";
import type {
  AbilityZeroRatedSetting,
  ZeroRatedRules,
  ZeroRatedUse,
} from "../zeroRated/rules";
import { getZeroRatedRules } from "../zeroRated/rules";
import type {
  MWDifficulty,
  SituationalModifier,
  SpecialitiesMode,
  Unlock,
} from "../../types";
import type { PCModel } from "../actors/pc";
import { getCappedRating, getRefreshedPool } from "../bonds/adaptation";
import type { StabilityState } from "../stability/states";
import { isRevelationAbility } from "../stability/settings";
import { postRevelation } from "../revelations/revelations";
import { isExhausted } from "../exhaustion/isExhausted";
import { findHealthAbility } from "../attacks/health";
import { hasHurtPenalties } from "../hurt/isHurt";
import { isSurprised } from "../surprise/surprise";
import { getOpenChallenge } from "../challenges/challenges";
import { getContestTurn } from "../contests/contests";
import { raiseAmount } from "../contests/rules";
import { testForGroup } from "../groupTests/groupTests";
import type { Helper } from "../groupTests/rules";
import {
  getAssists,
  getAssistsToRoll,
  getGroupDifficultyModifiers,
} from "../groupTests/rules";
import { canBuyExtraDie, extraDieCost, getTestDice } from "../mastery/rules";
import type { Draw } from "../abilityTests/draws";
import {
  findOverdrawn,
  getDrawsToRoll,
  getPoweringDraws,
} from "../abilityTests/draws";
import {
  getDrawSources,
  refundSpends,
  runWithDrawsHeld,
  takeSpends,
} from "../abilityTests/refundSpends";
import type { PoolSpend } from "../dedicatedPools/rules";
import { getPoolDraws } from "../dedicatedPools/rules";
import { serializeBondSpends } from "../bonds/bondSpends";
import { confirmSpendInState } from "./confirmSpendInState";
import { getPoweringAbilityIn } from "./findGeneralAbility";
import type { BondItem } from "./bond";
import type { AbilitySchema } from "./createAbilitySchema";
import type { AbilityItem } from "./exports";
import {
  clearActiveSituationalModifiers,
  getActiveSituationalModifiers,
  toggleActiveSituationalModifier,
} from "./activeSituationalModifiers";
import { migrateCategoryToCategoryId } from "./migrateCategoryToCategoryId";
import { getSpecialitiesOf } from "./abilitySnapshots";
import { resizeSpecialities } from "./resizeSpecialities";

/** Say which pool can't give what a test asked of it */
function warnOverdrawn(draw: Draw): void {
  ui.notifications?.warn(
    draw.kind === "bond"
      ? getTranslated("BondCantSpareThatMany", { BondName: draw.name })
      : getTranslated("NotEnoughPoolPoints", { PoolName: draw.name }),
  );
}

/** What else goes on a test, besides points from the ability's own pool */
type TestOptions = {
  bondSpends?: { bond: BondItem; spend: number }[];
  /** points from the powering ability's pool, on the roll */
  poweringSpend?: number;
  /** points from dedicated pools (see `dedicatedPools/rules.ts`) */
  poolSpends?: readonly PoolSpend[];
  /** buy an extra die (Mastery: Trail of Cthulhu 2e, PG p. 85) */
  extraDie?: boolean;
  /** the continuing challenge it counts towards (see `challenges/rules.ts`) */
  challengeId?: string;
  /** the contest whose turn it's for (see `contests/rules.ts`) */
  contestId?: string;
  /** make it harder, in a contest */
  raise?: boolean;
  /** how many foes they're running away from (see `fleeing/rules.ts`) */
  fleeingFrom?: number;
};

/**
 * AbilityModel
 */
export abstract class AbilityModel<
  TSchema extends AbilitySchema,
  TParent extends Item.Stored,
> extends TypeDataModel<TSchema, TParent> {
  static migrateData(source) {
    migrateValue(source, "notes", maybeNotesObjectToString);
    migrateCategoryToCategoryId(source);
    return super.migrateData(source);
  }

  /**
   * The situational modifiers that are currently active (see
   * `activeSituationalModifiers.ts`)
   */
  get activeSituationalModifiers(): readonly string[] {
    return getActiveSituationalModifiers(this.parent.uuid);
  }

  /**
   * classic gumshoe test: spend a number of points from the pool, and add that
   * to a d6. Points from Bonds (Fall of DELTA GREEN, p. 120) add to the roll
   * too. A powered ability (Trail of Cthulhu 2e, PG p. 64) takes its
   * activation cost from its powering ability, and points from that pool can
   * go on the roll.
   *
   * A test can ask the GM for its Difficulty first: then the points are spent
   * now, and the GM rolls it once they've set one (see `editAbilityTest`).
   * With no GM around, it waits for one, or for the tester to roll it without
   * a Difficulty.
   *
   * @param difficulty the test's Difficulty before modifiers, or null to ask
   * the GM for it; undefined for the default (which may be null too). The
   * GM's own tests never ask: they start at the usual Difficulty.
   */
  async testAbility(
    spend: number,
    {
      groupTestId = "",
      ...options
    }: TestOptions & {
      /** the card others joined it from (see `groupTests/rules.ts`) */
      groupTestId?: string;
    } = {},
    difficulty?: number | null,
  ): Promise<void> {
    // a new pool or rating may still be on its way (see `setPoints`)
    const system = await this.holdingPools((current) =>
      Promise.resolve(current),
    );
    if (groupTestId === "") {
      await system.makeTest(spend, options, difficulty);
      return;
    }
    await testForGroup(groupTestId, this.parent, (helpers) =>
      system.makeTest(spend, options, difficulty, { groupTestId, helpers }),
    );
  }

  /**
   * Do something which reads and changes this pool once any other changes to
   * the owner's pools are done, with nothing else changing them meanwhile (see
   * `runWithDrawsHeld`: so it can't take spends itself). It's given this as it
   * is by then, since an update replaces an item's `system`.
   */
  protected holdingPools<T>(job: (system: this) => Promise<T>): Promise<T> {
    const run = () => job(this.parent.system as unknown as this);
    const { actor } = this.parent;
    return actor ? runWithDrawsHeld(actor, run) : run();
  }

  /** Make a test (see `testAbility`), if it can be. Resolves to whether it was. */
  protected async makeTest(
    spend: number,
    {
      bondSpends = [],
      poweringSpend = 0,
      poolSpends = [],
      extraDie = false,
      challengeId = "",
      contestId = "",
      raise = false,
      fleeingFrom = 0,
    }: TestOptions,
    difficulty: number | null | undefined,
    {
      groupTestId,
      helpers,
    }: { groupTestId: string; helpers: readonly Helper[] } = {
      groupTestId: "",
      helpers: [],
    },
  ): Promise<boolean> {
    assertGame(game);
    const actor = this.parent.parent;
    if (actor === null) {
      return false;
    }
    const challenge = challengeId === "" ? null : getOpenChallenge(challengeId);
    if (challengeId !== "" && challenge === null) {
      ui.notifications?.warn(getTranslated("ChallengeIsOver"));
      return false;
    }
    const contest =
      contestId === "" ? null : getContestTurn(contestId, this.parent.uuid);
    if (contestId !== "" && contest === null) {
      ui.notifications?.warn(getTranslated("NotYourTurnInContest"));
      return false;
    }
    // a card which sets the Difficulty
    const setBy = challenge ?? contest;
    // the sheet doesn't offer a test the rules forbid, but it may be out of date
    const zeroRated = this.getZeroRatedRules("test");
    if (zeroRated?.needsRating) {
      ui.notifications?.warn(
        getTranslated("NeedsARatingToTest", { AbilityName: this.parent.name }),
      );
      return false;
    }
    if (extraDie && !this.canBuyExtraDie()) {
      ui.notifications?.warn(
        getTranslated("CantUseMastery", { AbilityName: this.parent.name }),
      );
      return false;
    }
    const extraDieSpend = extraDie ? extraDieCost : 0;
    // everything from this ability's own pool
    const poolSpend = (Number(spend) || 0) + extraDieSpend;
    if (poolSpend > 0 && poolSpend > this.pool) {
      ui.notifications?.warn(getTranslated("NotEnoughPointsToSpend"));
      return false;
    }
    const draws = [
      ...bondSpends.map(({ bond, spend }): Draw => ({
        kind: "bond",
        id: bond.id ?? "",
        name: bond.name ?? "",
        spend,
        addsToRoll: true,
      })),
      ...this.getPoweringDraws(actor, poweringSpend),
      ...getPoolDraws(poolSpends),
    ].filter((draw) => draw.spend > 0);
    // the sheet only offers what each pool can spare, but it may be out of
    // date (and a missing powering ability can't spare anything)
    const overdrawn = findOverdrawn(draws, getDrawSources(actor, draws));
    if (overdrawn) {
      warnOverdrawn(overdrawn);
      return false;
    }
    const bondsToRoll = getDrawsToRoll(
      draws.filter(({ kind }) => kind === "bond"),
    );
    const poweringToRoll = getDrawsToRoll(
      draws.filter(({ kind }) => kind === "ability"),
    );
    const poolsToRoll = getDrawsToRoll(
      draws.filter(({ kind }) => kind === "dedicated"),
    );
    const assists = getAssists(helpers);
    const assistsToRoll = getAssistsToRoll(assists);
    // Shaken (or worse): General tests are at +1 Difficulty (Fall of DELTA
    // GREEN, p. 113), and Exhausted, another +1 (Trail of Cthulhu 2e, PG
    // p. 101). So does being Hurt (PG p. 90). A zero-rated ability can have
    // its own modifier.
    const difficultyModifiers =
      this.parent.type === constants.generalAbility
        ? [
            ...getGeneralTestDifficultyModifiers(
              this.getOwnerStabilityState(),
              {
                exhausted: isExhausted(this.parent.actor),
                hurt: this.isAffectedByBeingHurt(),
                surprised: isSurprised(this.parent.actor),
              },
            ),
            ...getZeroRatedDifficultyModifiers(zeroRated),
            ...getGroupDifficultyModifiers(helpers),
            ...(contest !== null && raise
              ? [{ kind: "raised" as const, amount: raiseAmount }]
              : []),
          ]
        : [];
    const isBoosted = settings.useBoost.get() && this.boost;
    const boost = isBoosted ? 1 : 0;
    const situationalModifiers = this.activeSituationalModifiers.map((id) => {
      const situationalModifier = this.situationalModifiers.find(
        (situationalModifier) => situationalModifier?.id === id,
      );
      return situationalModifier;
    });

    let rollExpression = `${getTestDice(extraDie)} + @spend`;
    const rollPerPoint = this.getRollPerPoint();
    const rollValues: Record<string, number> = { spend: spend * rollPerPoint };
    if (bondsToRoll > 0) {
      rollExpression += " + @bonds";
      rollValues["bonds"] = bondsToRoll;
    }
    if (poweringToRoll > 0) {
      rollExpression += " + @powering";
      rollValues["powering"] = poweringToRoll;
    }
    if (poolsToRoll > 0) {
      // as good as the ability's own
      rollExpression += " + @pools";
      rollValues["pools"] = poolsToRoll * rollPerPoint;
    }
    if (assistsToRoll > 0) {
      rollExpression += " + @assists";
      rollValues["assists"] = assistsToRoll;
    }
    if (isBoosted) {
      rollExpression += " + @boost";
      rollValues["boost"] = boost;
    }
    for (const situationalModifier of situationalModifiers) {
      if (situationalModifier === undefined) {
        continue;
      }
      rollExpression += ` + @${situationalModifier.id}`;
      rollValues[situationalModifier.id] = situationalModifier.modifier;
    }

    const alwaysHidden = this.isDifficultyAlwaysHidden();
    // a player can't pick a Difficulty they mustn't know
    const asked =
      setBy !== null
        ? // set when it was started; a GM can still change it
          ((game.user.isGM ? difficulty : null) ?? setBy.difficulty)
        : // (running away sets its own)
          alwaysHidden && !game.user.isGM && fleeingFrom === 0
          ? null
          : difficulty === undefined
            ? settings.defaultTestDifficulty.get()
            : difficulty;
    // the GM can't ask themselves
    const base = asked === null && game.user.isGM ? standardDifficulty : asked;
    const system = {
      abilityUuid: this.parent.uuid,
      abilityName: this.parent.name,
      abilityImg: this.parent.img ?? "",
      formula: rollExpression,
      params: rollValues,
      spend,
      rollPerPoint,
      extraDieSpend,
      draws,
      assists,
      groupTestId,
      challengeId,
      contestId,
      contestTurn: contest?.turn ?? 0,
      fleeingFrom,
      difficultyModifiers: difficultyModifiers.map(toStoredDifficultyModifier),
      oneIsDamagingFailure: zeroRated?.oneIsDamagingFailure ?? false,
    };
    // the GM's Difficulty, whether asked for or on their own test
    const hidden =
      setBy !== null
        ? setBy.hidden || alwaysHidden
        : (settings.hideTestDifficulty.get() || alwaysHidden) &&
          (base === null ||
            game.user.isGM ||
            (alwaysHidden && fleeingFrom > 0));
    const messageData = {
      type: "abilityTest" as const,
      speaker: ChatMessage.getSpeaker({
        actor: this.parent.actor as Actor.Stored,
      }),
      // a bare marker for the card to render into. Without some content,
      // Foundry would fill the message with its own roll display.
      content: buildAbilityCardContent({}),
    };
    // they were for this test
    clearActiveSituationalModifiers(this.parent.uuid);
    // take the points before anyone can act on the card, and give back
    // whatever was taken if it never appears
    let posted: ChatMessage | undefined;
    const taken = {
      spend: 0,
      draws: [] as Draw[],
    };
    try {
      // checked again as they're taken, in case another test took them since
      const refused = await takeSpends(this.parent, {
        spend: poolSpend,
        draws,
      });
      if (refused) {
        warnOverdrawn(refused);
        return false;
      }
      taken.draws = draws;
      taken.spend = poolSpend;
      if (base === null) {
        // nothing's rolled until the GM has set the Difficulty
        const mode = game.settings.get(
          "core",
          "messageMode",
        ) as ChatMessage.Mode;
        const message = new ChatMessage.implementation({
          ...messageData,
          system: {
            ...system,
            status: "requested",
            blindRoll: mode === "blind",
            difficulty: { base: null, hidden },
          },
        });
        // the GM has to see a request, and whoever asked has to be able to
        // withdraw it: a blind or private one goes to the GM, and a blind
        // one's roll is blind
        message.applyMode(mode === "blind" || mode === "self" ? "gm" : mode);
        posted = await ChatMessage.implementation.create(message.toObject());
      } else {
        const roll = new Roll(rollExpression, rollValues);
        await roll.evaluate();
        posted = await roll.toMessage({
          ...messageData,
          system: {
            ...system,
            status: "rolled",
            difficulty: { base, hidden },
          },
        });
      }
    } catch (error) {
      await refundSpends({ ability: this.parent, ...taken });
      throw error;
    }
    if (!posted) {
      // a hook stopped it: that isn't an error, but nothing was made
      await refundSpends({ ability: this.parent, ...taken });
      return false;
    }
    return true;
  }

  /**
   * The rules for using this ability at a rating of 0 (see
   * `zeroRated/rules.ts`): null if it has a rating, or isn't a general ability
   */
  getZeroRatedRules(use: ZeroRatedUse): ZeroRatedRules | null {
    if (this.parent.type !== constants.generalAbility) return null;
    const system = this.parent.system as {
      rating: number;
      zeroRated?: AbilityZeroRatedSetting;
    };
    return getZeroRatedRules(system, use, liveSettings);
  }

  /**
   * Whether players never see the Difficulty of tests of this ability, even
   * if the world shows them (Trail of Cthulhu 2e's Sense Trouble, PG p. 66)
   */
  isDifficultyAlwaysHidden(): boolean {
    if (this.parent.type !== constants.generalAbility) return false;
    return (
      (this.parent.system as { alwaysHideDifficulty?: boolean })
        .alwaysHideDifficulty ?? false
    );
  }

  /** What each point spent from this pool adds to a test or an attack */
  getRollPerPoint(): number {
    if (this.parent.type !== constants.generalAbility) return 1;
    return (this.parent.system as { rollPerPoint?: number }).rollPerPoint ?? 1;
  }

  /**
   * Whether an extra die can be bought for a test or an attack with this
   * ability, if there's a point left for it (see `mastery/rules.ts`)
   */
  canBuyExtraDie(): boolean {
    return (
      this.parent.type === constants.generalAbility &&
      canBuyExtraDie(
        { name: this.parent.name, rating: this.rating },
        this.parent.actor?.type,
        liveSettings,
      )
    );
  }

  /**
   * What a test of this ability takes from its powering ability (see
   * `poweredBy`): the activation cost, and `spend` on the roll. If the actor
   * doesn't have the powering ability, the draws are on nothing, so they
   * can't be made.
   */
  private getPoweringDraws(actor: Actor, spend: number): Draw[] {
    if (this.parent.type !== constants.generalAbility) return [];
    const system = this.parent.system as {
      poweredBy?: string;
      activationCost?: number;
    };
    const poweredBy = system.poweredBy ?? "";
    if (poweredBy === "" || poweredBy === this.parent.name) return [];
    const powering = getPoweringAbilityIn(actor.items.contents, this.parent);
    return getPoweringDraws(
      { id: powering?.id ?? "", name: powering?.name ?? poweredBy },
      system.activationCost ?? 0,
      spend,
    );
  }

  /**
   * Whether tests with this ability are harder because its owner is Hurt.
   * Not tests of Health: they're to stay conscious, which being Hurt doesn't
   * make harder (Fall of DELTA GREEN, p. 094).
   */
  private isAffectedByBeingHurt(): boolean {
    const actor = this.parent.actor;
    return (
      !!actor &&
      hasHurtPenalties(actor) &&
      findHealthAbility(actor)?.id !== this.parent.id
    );
  }

  /**
   * Spend, but ask first if it's an Investigative ability and the owner is in
   * no state to (see `confirmSpendInState`). Resolves to whether it spent.
   */
  confirmSpendAbility = async (
    spend: number,
    poolSpends: readonly PoolSpend[] = [],
  ): Promise<boolean> => {
    if (
      (spend > 0 || getPoolDraws(poolSpends).length > 0) &&
      this.parent.type === constants.investigativeAbility &&
      !(await confirmSpendInState(this.parent.actor, this.parent.name ?? ""))
    ) {
      return false;
    }
    return this.spendAbility(spend, poolSpends);
  };

  /**
   * Whether using this costs Stability and Sanity, as the GM says (Trail of
   * Cthulhu 2e's Cthulhu Mythos, PG p. 110)
   */
  private isRevelation(): boolean {
    return (
      this.parent.type === constants.investigativeAbility &&
      this.getPCSystem() !== null &&
      isRevelationAbility(this.parent.name)
    );
  }

  /**
   * gumshoe spend - no dice, just spend a number of points in exchange for some
   * goodies. Some can come from dedicated pools. Resolves to whether it spent:
   * it doesn't if a pool can't give what was asked of it.
   */
  async spendAbility(
    spend: number,
    poolSpends: readonly PoolSpend[] = [],
  ): Promise<boolean> {
    const actor = this.parent.parent;
    if (actor === null) {
      return false;
    }
    const points = Number(spend) || 0;
    const draws = getPoolDraws(poolSpends);
    // (nothing spent, nothing for a Boost to give back)
    const boost =
      settings.useBoost.get() && this.boost && (points > 0 || !draws.length)
        ? 1
        : 0;
    if (this.isRevelation()) {
      const refused = await postRevelation(
        this.parent as AbilityItem,
        points,
        points > 0 ? points - boost : 0,
        draws,
      );
      if (refused) warnOverdrawn(refused);
      return !refused;
    }
    const cost = points - boost;
    const refused = await takeSpends(this.parent, {
      spend: points,
      cost,
      draws,
    });
    if (refused) {
      warnOverdrawn(refused);
      return false;
    }
    let posted: ChatMessage | undefined;
    try {
      const roll = new Roll(draws.length > 0 ? "@spend + @pools" : "@spend", {
        spend,
        pools: getDrawsToRoll(draws),
      });
      await roll.evaluate();
      posted = await roll.toMessage({
        speaker: ChatMessage.getSpeaker({
          actor: this.parent.actor as Actor.Stored,
        }),
        content: buildAbilityCardContent({
          [constants.htmlDataItemId]: this.parent.id,
          [constants.htmlDataActorId]: actor.id,
          [constants.htmlDataMode]: constants.htmlDataModeSpend,
          [constants.htmlDataName]: this.parent.name,
          [constants.htmlDataImageUrl]: this.parent.img,
          [constants.htmlDataTokenId]: actor.token?.id,
          [constants.htmlDataPoolSpends]: serializeBondSpends(
            draws.map(({ name, spend }) => ({ name, spend })),
          ),
        }),
      });
    } finally {
      // no card, so nothing's spent
      if (!posted) {
        await refundSpends({ ability: this.parent, spend: cost, draws });
      }
    }
    return posted !== undefined;
  }

  /**
   * DERPG/"Moribund World" style roll - d6 +/- a difficulty modifier, with an
   * additional boon or levy on the pool. can be re-rolled for one extra point.
   */
  mwTestAbility(
    difficulty: MWDifficulty,
    boonLevy: number,
    reRoll: number | null = null,
  ): Promise<void> {
    return this.holdingPools((system) =>
      system.makeMwTest(difficulty, boonLevy, reRoll),
    );
  }

  protected async makeMwTest(
    difficulty: MWDifficulty,
    boonLevy: number,
    reRoll: number | null,
  ): Promise<void> {
    if (this.parent.parent === null) {
      return;
    }
    // "Caught Without the Right Ability": a penalty to the roll, or none at
    // all if it needs a rating
    const zeroRated = this.getZeroRatedRules("test");
    if (zeroRated?.needsRating) {
      ui.notifications?.warn(
        getTranslated("NeedsARatingToTest", { AbilityName: this.parent.name }),
      );
      return;
    }
    const diffMod = difficulty === "easy" ? 0 : difficulty;
    const zeroRatedPenalty = zeroRated?.difficultyModifier ?? 0;
    let rollExpression = "1d6";
    const rollValues: Record<string, number> = {};
    if (diffMod !== 0) {
      rollExpression += ` ${diffMod < 0 ? "-" : "+"} @diffMod`;
      rollValues["diffMod"] = Math.abs(diffMod);
    }
    // a Difficulty penalty takes away from the roll
    if (zeroRatedPenalty !== 0) {
      rollExpression += ` ${zeroRatedPenalty > 0 ? "-" : "+"} @zeroRated`;
      rollValues["zeroRated"] = Math.abs(zeroRatedPenalty);
    }
    const roll = new Roll(rollExpression, rollValues);
    await roll.evaluate();
    const cost = (reRoll === 1 ? 4 : reRoll === null ? 0 : 1) - boonLevy;
    if (cost > this.pool) {
      ui.notifications?.error(
        `Attempted to ${reRoll ? `re-roll a ${reRoll} with` : "roll"} ${
          this.parent.name
        } with a levy of ${boonLevy} but pool is currently at ${this.pool}`,
      );
      return;
    }
    const newPool = Math.max(0, this.pool - cost);
    await roll.toMessage({
      speaker: ChatMessage.getSpeaker({
        actor: this.parent.actor as Actor.Stored,
      }),
      content: buildAbilityCardContent({
        [constants.htmlDataItemId]: this.parent.id,
        [constants.htmlDataActorId]: this.parent.parent?.id,
        [constants.htmlDataMode]: constants.htmlDataModeMwTest,
        [constants.htmlDataMwDifficulty]: difficulty,
        [constants.htmlDataMwBoonLevy]: boonLevy,
        [constants.htmlDataMwReRoll]: reRoll,
        [constants.htmlDataMwPool]: newPool,
        [constants.htmlDataMwOneFails]: zeroRated?.oneIsDamagingFailure
          ? "true"
          : undefined,
        [constants.htmlDataTokenId]: this.parent.parent?.token?.id,
      }),
    });
    await this.parent.update({ system: { pool: newPool } });
  }

  mWNegateIllustrious(): Promise<void> {
    return this.holdingPools((system) => system.negateNow());
  }

  protected async negateNow(): Promise<void> {
    const newPool = Math.max(0, this.pool - constants.mwNegateCost);
    await ChatMessage.create({
      content: buildAbilityCardContent({
        [constants.htmlDataItemId]: this.parent.id,
        [constants.htmlDataActorId]: this.parent.parent?.id,
        [constants.htmlDataMode]: constants.htmlDataModeMwNegate,
        [constants.htmlDataMwPool]: newPool,
      }),
    });
    await this.parent.update({ system: { pool: newPool } });
  }

  mWWallop(): Promise<void> {
    return this.holdingPools((system) => system.wallopNow());
  }

  protected async wallopNow(): Promise<void> {
    const newPool = Math.max(0, this.pool - constants.mwWallopCost);
    await ChatMessage.create({
      content: buildAbilityCardContent({
        [constants.htmlDataItemId]: this.parent.id,
        [constants.htmlDataActorId]: this.parent.parent?.id,
        [constants.htmlDataMode]: constants.htmlDataModeMwWallop,
        [constants.htmlDataMwPool]: newPool,
      }),
    });
    await this.parent.update({ system: { pool: newPool } });
  }

  /** The owning PC's system, if there is one (adaptations are on PCs) */
  /**
   * What a refresh brings the pool to: the rating, except for a PC's Network
   * ability, which leaves out what their contacts hold
   */
  getRefreshTarget(): number {
    return (
      this.getPCSystem()?.getRefreshTarget(this.parent as AbilityItem) ??
      this.rating ??
      0
    );
  }

  private getPCSystem(): PCModel | null {
    const actor = this.parent.actor;
    // by type rather than isPCActor: pc.ts imports this file
    return actor?.type === constants.pc ? (actor.system as PCModel) : null;
  }

  /**
   * The owner's Stability state, if this is their Stability ability and
   * states are in use
   */
  getStabilityState(): StabilityState | null {
    const system = this.getPCSystem();
    return system?.getStabilityAbility()?.id === this.parent.id
      ? system.getStabilityState()
      : null;
  }

  /** The owner's Stability state, if states are in use (for any ability) */
  getOwnerStabilityState(): StabilityState | null {
    return this.getPCSystem()?.getStabilityState() ?? null;
  }

  /**
   * The cap on the rating (from adaptations, or Sanity's cap), if there is
   * one
   */
  getRatingCap(): number | null {
    return this.getPCSystem()?.getRatingCap(this.parent.name ?? "") ?? null;
  }

  /** What caps the rating, to say so */
  getRatingCapReasons(): string[] {
    return (
      this.getPCSystem()
        ?.getRatingCaps(this.parent.name ?? "")
        .map(({ reason }) => reason) ?? []
    );
  }

  /**
   * reset the pool to the rating (short by any refresh penalty, e.g. when
   * Adapted to Helplessness). An Exhausted owner's General abilities only get
   * half their spent points back, as in the 24h refresh, e.g. when refreshing
   * a few in a safe haven (Trail of Cthulhu 2e, PG pp. 101, 115); this doesn't
   * clear Exhausted.
   */
  /** What a full refresh makes the pool */
  getPoolAfterRefresh(): number {
    return getRefreshedPool({
      pool: this.pool,
      rating: this.getRefreshTarget(),
      refreshPenalty:
        this.getPCSystem()?.getAdaptationEffects().refreshPenalty ?? 0,
      halved:
        this.parent.type === constants.generalAbility &&
        isExhausted(this.parent.actor),
    });
  }

  async refreshPool(): Promise<void> {
    await this.parent.update({ system: { pool: this.getPoolAfterRefresh() } });
  }

  setCategoryId = async (categoryId: string): Promise<void> => {
    const updateData = {
      categoryId,
      fields: {},
    };
    await this.parent.update({ system: updateData });
  };

  setMin = async (min: number): Promise<void> => {
    await this.parent.update({ system: { min } });
  };

  setMax = async (max: number): Promise<void> => {
    await this.parent.update({ system: { max } });
  };

  setOccupational = async (occupational: boolean): Promise<void> => {
    await this.parent.update({ system: { occupational } });
  };

  setShowTracker = async (showTracker: boolean): Promise<void> => {
    await this.parent.update({ system: { showTracker } });
  };

  setExcludeFromGeneralRefresh = async (
    excludeFromGeneralRefresh: boolean,
  ): Promise<void> => {
    await this.parent.update({ system: { excludeFromGeneralRefresh } });
  };

  setRefreshesDaily = async (refreshesDaily: boolean): Promise<void> => {
    await this.parent.update({ system: { refreshesDaily } });
  };

  getSpecialities = (): string[] => getSpecialitiesOf(this);

  setSpecialities = async (newSpecs: string[]): Promise<void> => {
    await this.parent.update({
      system: {
        specialities: resizeSpecialities(newSpecs, {
          hasSpecialities: this.hasSpecialities,
          rating: this.rating,
          specialitiesMode: this.specialitiesMode,
        }),
      },
    });
  };

  /** What changes with the rating, for an update */
  getRatingUpdate = (rating: number) => {
    const newRating = getCappedRating(rating, this.getRatingCap());
    return {
      rating: newRating,
      specialities: resizeSpecialities(this.specialities, {
        hasSpecialities: this.hasSpecialities,
        rating: newRating,
        specialitiesMode: this.specialitiesMode,
      }),
    };
  };

  setRating = async (rating: number): Promise<void> => {
    await this.parent.update({ system: this.getRatingUpdate(rating) });
  };

  setRatingAndRefreshPool = async (rating: number): Promise<void> => {
    const update = this.getRatingUpdate(rating);
    await this.parent.update({ system: { ...update, pool: update.rating } });
  };

  setHasSpecialities = async (hasSpecialities: boolean): Promise<void> => {
    await this.parent.update({
      system: {
        hasSpecialities,
      },
    });
  };

  setNotes = async (newNotes: string): Promise<void> => {
    await this.parent.update({ system: { notes: newNotes } });
  };

  setPool = (pool: number) => {
    return this.parent.update({ system: { pool } });
  };

  setBoost = (boost: boolean) => {
    return this.parent.update({ system: { boost } });
  };

  toggleSituationalModifier = (id: string): void => {
    toggleActiveSituationalModifier(this.parent.uuid, id);
  };

  isSituationalModifierActive = (id: string): boolean => {
    return this.activeSituationalModifiers.includes(id);
  };

  setUnlockDescription = async (
    index: number,
    description: string,
  ): Promise<void> => {
    const unlocks = [...this.unlocks];
    unlocks[index] = {
      ...unlocks[index],
      description,
    };
    await this.parent.update({ system: { unlocks } });
  };

  setUnlockRating = async (index: number, rating: number): Promise<void> => {
    const unlocks = [...this.unlocks];
    unlocks[index] = {
      ...unlocks[index],
      rating,
    };
    await this.parent.update({ system: { unlocks } });
  };

  deleteUnlock = async (index: number): Promise<void> => {
    const unlocks = [...this.unlocks];
    unlocks.splice(index, 1);
    await this.parent.update({ system: { unlocks } });
  };

  addUnlock = async () => {
    const unlocks: Unlock[] = [
      ...this.unlocks,
      {
        description: "",
        rating: 0,
        id: nanoid(),
      },
    ];
    await this.parent.update({ system: { unlocks } });
  };

  setSituationalModifierSituation = async (
    index: number,
    situation: string,
  ) => {
    const situationalModifiers = [...this.situationalModifiers];
    situationalModifiers[index] = {
      ...situationalModifiers[index],
      situation,
    };
    await this.parent.update({ system: { situationalModifiers } });
  };

  setSituationalModifierModifier = async (
    index: number,
    modifier: number,
  ): Promise<void> => {
    const situationalModifiers = [...this.situationalModifiers];
    situationalModifiers[index] = {
      ...situationalModifiers[index],
      modifier,
    };
    await this.parent.update({ system: { situationalModifiers } });
  };

  deleteSituationalModifier = async (index: number): Promise<void> => {
    const situationalModifiers = [...this.situationalModifiers];
    situationalModifiers.splice(index, 1);
    await this.parent.update({ system: { situationalModifiers } });
  };

  addSituationalModifier = async (): Promise<void> => {
    const situationalModifiers: SituationalModifier[] = [
      ...this.situationalModifiers,
      {
        situation: "",
        modifier: 0,
        id: nanoid(),
      },
    ];
    await this.parent.update({ system: { situationalModifiers } });
  };

  setSpecialitiesMode = async (mode: SpecialitiesMode): Promise<void> => {
    await this.parent.update({ system: { specialitiesMode: mode } });
  };

  setAllowPoolToExceedRating = async (
    allowPoolToExceedRating: boolean,
  ): Promise<void> => {
    await this.parent.update({ system: { allowPoolToExceedRating } });
  };
}
