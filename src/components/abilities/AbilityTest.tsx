import { memo, useState } from "react";
import { FaHeartCrack } from "react-icons/fa6";

import * as c from "../../constants";
import { confirmADoodleDo } from "../../functions/confirmADoodleDo";
import { getTranslated } from "../../functions/getTranslated";
import { useActorAndSettings } from "../../hooks/useActorSnapshot";
import { useSettings } from "../../hooks/useSettings";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import { isPCActor } from "../../module/actors/pc";
import {
  getBondPointsOf,
  getBondsIn,
  getPoolsForAbilityIn,
  getSpendConditionsIn,
  getStabilityAbilityIn,
  getTestConditionsIn,
  getTraumaTestDifficultyIn,
  isExhaustedIn,
} from "../../module/actors/pcDerived";
import { doesSpendBreakBond, getMaxBondSpend } from "../../module/bonds/rules";
import type { AbilitySnapshot } from "../../module/items/abilitySnapshots";
import { isGeneralAbilitySnapshot } from "../../module/items/abilitySnapshots";
import { doesSpendExhaust } from "../../module/exhaustion/rules";
import {
  canActivate,
  getMaxPoweringSpend,
} from "../../module/abilityTests/draws";
import { getPoweringAbilityIn } from "../../module/items/findGeneralAbility";
import { isBondItem } from "../../module/items/bond";
import type { AbilityItem } from "../../module/items/exports";
import { isGeneralAbilityItem } from "../../module/items/generalAbility";
import {
  startGroupTest,
  warnGroupTestFailed,
} from "../../module/groupTests/groupTests";
import type { TestChallenge } from "../../module/challenges/rules";
import type { TestContest } from "../../module/contests/rules";
import { raiseAmount } from "../../module/contests/rules";
import {
  canFleeWith,
  countFoes,
  getFleeingDifficulty,
} from "../../module/fleeing/rules";
import { getFightersStore } from "../../module/snapshots/gameStores";
import { useSnapshotSelector } from "../../hooks/useSnapshot";
import type { TestGroup } from "../../module/groupTests/rules";
import { getGroupDifficultyModifiers } from "../../module/groupTests/rules";
import { canHeal } from "../../module/healing/rules";
import {
  areBondsOn,
  getTraumaTypes,
  getTraumaTypesFrom,
  isRevelationAbility,
} from "../../module/stability/settings";
import { systemLogger } from "../../functions/utilities";
import { traumaTest } from "../../module/stability/traumaTest";
import { Callout } from "../Callout";
import { Button } from "../inputs/Button";
import { DifficultySelect } from "./DifficultySelect";
import {
  getZeroRatedRules,
  hasZeroRatedPenalties,
} from "../../module/zeroRated/rules";
import { canBuyExtraDie, extraDieCost } from "../../module/mastery/rules";
import { ConditionsWarning } from "./ConditionsWarning";
import { FleeingField } from "./FleeingField";
import { HealingPanel } from "./HealingPanel";
import { MasteryField } from "./MasteryField";
import { RaiseField } from "./RaiseField";
import { RollPerPointHint } from "./RollPerPointHint";
import { ZeroRatedWarning } from "./ZeroRatedWarning";
import { useIsGM } from "../../hooks/useIsGM";
import { standardDifficulty } from "../../module/abilityTests/outcome";
import { GridField } from "../inputs/GridField";
import { GridFieldStacked } from "../inputs/GridFieldStacked";
import { inputGridClassName } from "../inputs/InputGrid";
import { Select } from "../inputs/Select";
import { SpendButtons } from "../inputs/SpendButtons";
import { EmbeddedItemSheetLink } from "../ItemSheetLink";
import { Translate } from "../Translate";
import { Panel } from "../Panel";
import { css, cx } from "../../styled-system/css";

/** the book's losses run from 1 to 8; a little room beyond */
const potentialLosses = Array.from({ length: 12 }, (_, i) => i + 1);

interface AbilityTestProps {
  /** Only to write through: read from `ability`. */
  item: AbilityItem;
  ability: AbilitySnapshot;
  /** Called once a test or spend has been made (not if it was cancelled) */
  onDone?: () => void;
  /**
   * A Stability test against trauma to start with, fixed at this potential loss
   * (e.g. for a smashed Pillar of Sanity), against the first trauma type
   */
  initialPotentialLoss?: number;
  /** Called once a Stability test against trauma has been made */
  onTraumaTest?: () => void;
  /** Making the test of a group others have joined (see `module/groupTests`) */
  group?: TestGroup;
  /** Testing towards a continuing challenge (see `module/challenges`) */
  challenge?: TestChallenge;
  /** Taking a turn in a contest (see `module/contests`) */
  contest?: TestContest;
}

export const AbilityTest = memo(function AbilityTest({
  item,
  ability,
  onDone,
  initialPotentialLoss,
  onTraumaTest,
  group,
  challenge,
  contest,
}: AbilityTestProps) {
  const methods = useSystemMethods(item);
  const [spend, setSpend] = useState(0);
  // a spend waiting on its confirmation or the server: no second one meanwhile
  const [spending, setSpending] = useState(false);
  // an extra die, if it's allowed (Mastery: Trail of Cthulhu 2e, PG p. 85)
  const [extraDieWanted, setExtraDieWanted] = useState(false);
  // making it harder, in a contest
  const [raise, setRaise] = useState(false);
  // running away from a fight, and from how many (by default, the foes in it)
  const [fleeingWanted, setFleeingWanted] = useState(false);
  const [pickedFoes, setPickedFoes] = useState<number | null>(null);
  // points to spend from each Bond, by id
  const [bondSpends, setBondSpends] = useState<Record<string, number>>({});
  // points from the powering ability's pool, on the roll
  const [poweringSpend, setPoweringSpend] = useState(0);
  // points to spend from each dedicated pool, by id
  const [poolSpends, setPoolSpends] = useState<Record<string, number>>({});
  // a Stability test against trauma, or an ordinary test
  // by trauma type id
  // undefined: the first type, until another's picked
  const [traumaId, setTraumaId] = useState<string | undefined>(
    initialPotentialLoss === undefined ? "" : undefined,
  );
  const [potentialLoss, setPotentialLoss] = useState(initialPotentialLoss ?? 1);
  // a number, null to ask the GM, or undefined for the default
  const [pickedDifficulty, setPickedDifficulty] = useState<number | null>();
  const isGM = useIsGM();
  // the GM can't ask themselves: their tests start at the usual Difficulty
  const usualDifficulty = useSettings((s) =>
    isGM
      ? (s.defaultTestDifficulty ?? standardDifficulty)
      : s.defaultTestDifficulty,
  );

  // a card which sets the Difficulty
  const setBy = challenge ?? contest;
  const defaultDifficulty = setBy?.difficulty ?? usualDifficulty;

  const isGeneral = isGeneralAbilitySnapshot(ability);
  const isDifficultySecret =
    (isGeneral && ability.system.alwaysHideDifficulty) ||
    setBy?.hidden === true;
  const actor = item.actor;
  // what happens when it's tested at a rating of 0
  const zeroRatedSettings = useSettings((s) => ({
    zeroRatedTests: s.zeroRatedTests,
    zeroRatedAttacks: s.zeroRatedAttacks,
  }));
  // Fall of DELTA GREEN: Stability tests against trauma (pp. 115–121)
  const traumaTypes = useSettings((s) => getTraumaTypesFrom(s));
  // the type may have gone from settings since it was picked
  const pickedTrauma = traumaTypes.find(
    ({ id }) => id === (traumaId ?? traumaTypes[0]?.id),
  );

  // Bonds live on the actor, not this item
  const fromActor = useActorAndSettings(actor, (snapshot, settings) => {
    const isStability =
      isGeneral &&
      snapshot?.type === c.pc &&
      getStabilityAbilityIn(snapshot.items, settings)?._id === ability._id;
    const exhausted =
      snapshot === null || !settings.useExhaustion
        ? true
        : isExhaustedIn(snapshot, settings);
    // Trail of Cthulhu 2e: psychic abilities are powered by Psi (PG p. 64)
    const poweredBy = isGeneral ? ability.system.poweredBy : "";
    const powering =
      isGeneral && snapshot !== null
        ? getPoweringAbilityIn(snapshot.items, ability)
        : undefined;
    return {
      isStability,
      conditions:
        snapshot === null || snapshot.type === c.party
          ? []
          : isGeneral
            ? getTestConditionsIn(snapshot, ability._id, settings)
            : getSpendConditionsIn(snapshot, settings),
      powered:
        poweredBy !== "" && poweredBy !== ability.name
          ? {
              name: powering?.name ?? poweredBy,
              // to open its sheet; null if it isn't there
              id: powering?._id ?? null,
              // none if it isn't there
              pool: powering?.system.pool ?? 0,
              exhausts: !exhausted && powering?.system.exhaustsAtZero === true,
            }
          : null,
      // Trail of Cthulhu 2e: spending the last points of an ability like Psi
      // leaves its owner Exhausted (PG pp. 64, 101), unless they already are
      canExhaust: isGeneral && ability.system.exhaustsAtZero && !exhausted,
      offersExtraDie:
        isGeneral &&
        canBuyExtraDie(
          { name: ability.name, rating: ability.system.rating },
          snapshot?.type,
          settings,
        ),
      actorName: snapshot?.name ?? "",
      // Trail of Cthulhu 2e: using Cthulhu Mythos costs Stability and Sanity,
      // whether or not any points are spent (PG p. 110)
      reveals:
        !isGeneral &&
        snapshot?.type === c.pc &&
        isRevelationAbility(ability.name, settings)
          ? {
              Stability: settings.stabilityAbility,
              Sanity: settings.sanityAbility,
            }
          : null,
      // a Boosted ability's simple spend gives a point back (a test doesn't)
      spendRefund: settings.useBoost && ability.system.boost === true ? 1 : 0,
      // Fall of DELTA GREEN: Bond points can go on Stability tests (p. 120)
      bonds:
        isStability && areBondsOn(settings)
          ? // broken ones too, so nobody goes looking for them
            getBondsIn(snapshot.items).map((bond) => ({
              _id: bond._id,
              name: bond.name,
              ...getBondPointsOf(bond),
            }))
          : [],
      // dedicated pools with points for it (Trail of Cthulhu 2e, PG p. 81)
      pools:
        snapshot === null
          ? []
          : getPoolsForAbilityIn(snapshot.items, ability).map((pool) => ({
              id: pool._id ?? "",
              name: pool.name,
              points: pool.system.pool,
            })),
      traumaDifficulty:
        isStability && pickedTrauma !== undefined
          ? getTraumaTestDifficultyIn(snapshot, pickedTrauma, settings)
          : null,
    };
  });
  const { isStability, bonds, canExhaust, actorName, spendRefund, reveals } =
    fromActor;
  // from a card, which is only for making a test
  const isFromCard = group !== undefined || setBy !== undefined;
  // (a trauma test is only about whoever's shocked)
  const canTestTrauma =
    !isFromCard && isStability && isPCActor(actor) && traumaTypes.length > 0;
  const trauma = canTestTrauma ? pickedTrauma : undefined;
  const traumaDifficulty = canTestTrauma ? fromActor.traumaDifficulty : null;
  // (nor does a trauma test use the ability)
  const pools = trauma === undefined ? fromActor.pools : [];
  // (a pool may have dropped since it was picked)
  const usedPoolSpends = pools.map(({ id, name, points }) => ({
    id,
    name,
    spend: Math.min(poolSpends[id] ?? 0, points),
  }));
  const spendsFromPools = usedPoolSpends.some(({ spend }) => spend > 0);
  const foesInFight = useSnapshotSelector(getFightersStore(), (fighters) =>
    countFoes(fighters, actor?.uuid ?? ""),
  );
  const fleesWith = useSettings((s) =>
    canFleeWith(ability.name, s.hitThresholdAbility),
  );
  const canFlee =
    isGeneral &&
    trauma === undefined &&
    !isFromCard &&
    fleesWith &&
    foesInFight !== null &&
    foesInFight > 0;
  const fleeing = canFlee && fleeingWanted;
  const foes = pickedFoes ?? foesInFight ?? 0;
  // a trauma test doesn't use the ability, so it isn't powered
  const powered = trauma === undefined ? fromActor.powered : null;
  const activationCost = isGeneral ? ability.system.activationCost : 0;
  // a trauma test is imposed, so the rules for zero-rated abilities don't
  // apply to it
  const zeroRated =
    isGeneral && trauma === undefined
      ? getZeroRatedRules(ability.system, "test", zeroRatedSettings)
      : null;
  const needsRating = zeroRated?.needsRating === true;
  const canActivatePowering =
    powered === null || canActivate(powered.pool, activationCost);
  const canTest = canActivatePowering && !needsRating;
  const maxPoweringSpend =
    powered === null ? 0 : getMaxPoweringSpend(powered.pool, activationCost);
  // the pool may have dropped since it was picked
  const usedPoweringSpend = Math.min(poweringSpend, maxPoweringSpend);
  const testExhaustsPowering =
    powered !== null &&
    canTest &&
    powered.exhausts &&
    doesSpendExhaust(powered.pool, activationCost + usedPoweringSpend);
  const canAffordExtraDie = ability.system.pool >= extraDieCost;
  const extraDie =
    fromActor.offersExtraDie && canAffordExtraDie && extraDieWanted;
  const extraDieSpend = extraDie ? extraDieCost : 0;
  const maxSpend = Math.max(0, ability.system.pool - extraDieSpend);
  // the pool may have dropped since it was picked, or the last point gone on
  // an extra die
  if (spend > maxSpend) {
    setSpend(maxSpend);
  }
  const testExhausts =
    canExhaust && doesSpendExhaust(ability.system.pool, spend + extraDieSpend);
  const simpleSpendExhausts =
    canExhaust && doesSpendExhaust(ability.system.pool, spend, spendRefund);

  const handleClickTest = async () => {
    // test with the live Bonds (the test re-checks what they can spare)
    const spends = bonds.flatMap((bond) => {
      const live = actor?.items.get(bond._id ?? "");
      return isBondItem(live)
        ? [{ bond: live, spend: bondSpends[bond._id ?? ""] ?? 0 }]
        : [];
    });
    const breaking = spends.filter(({ bond, spend }) =>
      doesSpendBreakBond(bond.system.points, spend),
    );
    if (breaking.length > 0) {
      const yes = await confirmADoodleDo({
        message: "SpendBreaksBondsConfirm",
        confirmText: "Test",
        cancelText: "Cancel",
        confirmIconClass: "fa-dice",
        resolveFalseOnCancel: true,
        values: {
          BondNames: new Intl.ListFormat(game.i18n?.lang).format(
            breaking.map(({ bond }) => bond.name ?? ""),
          ),
        },
      });
      if (!yes) {
        return;
      }
    }
    const liveTrauma =
      trauma && getTraumaTypes().find(({ id }) => id === trauma.id);
    if (canTestTrauma && liveTrauma !== undefined && isPCActor(actor)) {
      // only once it's made: it isn't if the pool's been spent elsewhere
      traumaTest(actor, {
        trauma: liveTrauma,
        potentialLoss,
        spend,
        bondSpends: spends,
      })
        .then((made) => {
          if (made) onTraumaTest?.();
        })
        .catch((error: unknown) => {
          systemLogger.error("Failed to make a Stability test", error);
        });
    } else {
      void methods.testAbility(
        spend,
        {
          bondSpends: spends,
          poweringSpend: usedPoweringSpend,
          poolSpends: usedPoolSpends,
          extraDie,
          groupTestId: group?.messageId,
          challengeId: challenge?.messageId,
          contestId: contest?.messageId,
          raise,
          fleeingFrom: fleeing ? foes : 0,
        },
        fleeing ? getFleeingDifficulty(foes) : pickedDifficulty,
      );
    }
    setSpend(0);
    setBondSpends({});
    setPoweringSpend(0);
    setPoolSpends({});
    setExtraDieWanted(false);
    setPickedDifficulty(undefined);
    setRaise(false);
    setFleeingWanted(false);
    setPickedFoes(null);
    onDone?.();
  };

  const { confirmSpendAbility } = methods;
  const handleClickSpend = async () => {
    setSpending(true);
    try {
      // a cancelled confirmation (spending while Shaken) keeps the spend, and
      // the popover open
      if (!(await confirmSpendAbility(spend, usedPoolSpends))) {
        return;
      }
    } finally {
      setSpending(false);
    }
    setSpend(0);
    setPoolSpends({});
    onDone?.();
  };

  const handleClickTogether = () => {
    setSpending(true);
    startGroupTest(item)
      .then(() => onDone?.())
      .catch((error: unknown) => {
        systemLogger.error("Failed to start a group test", error);
        warnGroupTestFailed();
      })
      .finally(() => setSpending(false));
  };

  const handleHealed = () => {
    setSpend(0);
    onDone?.();
  };

  // alongside Bonds, dedicated pools or a powering ability, name the ability being spent (as
  // the weapon sheet does)
  const spendLabel =
    bonds.length > 0 || pools.length > 0 || powered !== null
      ? ability.name
      : undefined;

  return (
    <Panel className={cx(inputGridClassName, css({ marginBottom: "0.5em" }))}>
      {canTestTrauma && (
        <>
          <GridField label="Trauma">
            <Select
              value={trauma?.id ?? ""}
              onChange={(e) => setTraumaId(e.currentTarget.value)}
              className={css({ width: "100%" })}
            >
              <option value="">{getTranslated("None")}</option>
              {traumaTypes.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </Select>
          </GridField>
          {trauma !== undefined && (
            <GridField label="Potential loss">
              <div
                className={css({
                  display: "flex",
                  gap: "0.5em",
                  alignItems: "center",
                })}
              >
                <Select
                  value={potentialLoss}
                  // whatever asked for the test says what's at stake
                  disabled={initialPotentialLoss !== undefined}
                  onChange={(e) =>
                    setPotentialLoss(Number(e.currentTarget.value))
                  }
                >
                  {potentialLosses.map((loss) => (
                    <option key={loss} value={loss}>
                      {loss}
                    </option>
                  ))}
                </Select>
                {traumaDifficulty !== null && (
                  <span data-testid="trauma-difficulty">
                    <Translate
                      values={{ Difficulty: String(traumaDifficulty) }}
                    >
                      DifficultyN
                    </Translate>
                  </span>
                )}
              </div>
            </GridField>
          )}
        </>
      )}
      {isGeneral &&
        trauma === undefined &&
        !isGM &&
        !fleeing &&
        (isDifficultySecret || setBy !== undefined) && (
          <GridField label="Difficulty">
            {/* level with the field's label */}
            <span
              data-testid={
                isDifficultySecret ? "secret-difficulty" : "set-difficulty"
              }
              className={css({ paddingTop: "0.2em" })}
            >
              {isDifficultySecret ? (
                <Translate>Secret</Translate>
              ) : (
                setBy?.difficulty
              )}
            </span>
          </GridField>
        )}
      {isGeneral &&
        trauma === undefined &&
        !fleeing &&
        (isGM || !(isDifficultySecret || setBy !== undefined)) && (
          <GridField label="Difficulty">
            <DifficultySelect
              canAskTheGM={!isGM}
              value={
                pickedDifficulty === undefined
                  ? defaultDifficulty
                  : pickedDifficulty
              }
              onChange={setPickedDifficulty}
              className={css({ width: "100%" })}
              data-testid="test-difficulty-picker"
            />
          </GridField>
        )}
      {fleeing && (
        <GridField label="Difficulty">
          {/* level with the field's label */}
          <span
            data-testid="fleeing-difficulty"
            className={css({ paddingTop: "0.2em" })}
          >
            {isDifficultySecret && !isGM ? (
              <Translate>Secret</Translate>
            ) : (
              getFleeingDifficulty(foes)
            )}
          </span>
        </GridField>
      )}
      {canFlee && (
        <FleeingField
          checked={fleeing}
          onChange={setFleeingWanted}
          foes={foes}
          onChangeFoes={setPickedFoes}
        />
      )}
      <GridField
        label={
          <>
            {spendLabel ?? <Translate>Spend</Translate>}
            {/* a trauma test isn't really a use of the ability */}
            {isGeneral && trauma === undefined && (
              <RollPerPointHint rollPerPoint={ability.system.rollPerPoint} />
            )}
          </>
        }
      >
        <SpendButtons
          value={spend}
          onChange={setSpend}
          max={maxSpend}
          overflowToMax
        />
      </GridField>
      {pools.map(({ id, name, points }, i) => (
        <GridField
          key={id}
          label={<EmbeddedItemSheetLink actor={actor} id={id} name={name} />}
          // a label would pass clicks on the link to the buttons
          noLabel
        >
          <SpendButtons
            value={usedPoolSpends[i]?.spend ?? 0}
            onChange={(poolSpend) =>
              setPoolSpends((current) => ({ ...current, [id]: poolSpend }))
            }
            max={points}
            overflowToMax
          />
        </GridField>
      ))}
      {fromActor.offersExtraDie && (
        <MasteryField
          checked={extraDie}
          onChange={setExtraDieWanted}
          disabled={!canAffordExtraDie}
        />
      )}
      {contest !== undefined && (
        <RaiseField checked={raise} onChange={setRaise} />
      )}
      {powered !== null && (
        <GridField
          label={
            <>
              {powered.id === null ? (
                powered.name
              ) : (
                <EmbeddedItemSheetLink
                  actor={actor}
                  id={powered.id}
                  name={powered.name}
                />
              )}
              {activationCost > 0 && (
                <div
                  data-testid="activation-cost"
                  className={css({ fontSize: "0.85em", fontWeight: "normal" })}
                >
                  <Translate values={{ N: String(activationCost) }}>
                    NToActivate
                  </Translate>
                </div>
              )}
            </>
          }
          // a label would pass clicks on the link to the buttons
          noLabel
        >
          <SpendButtons
            value={usedPoweringSpend}
            onChange={setPoweringSpend}
            max={maxPoweringSpend}
            disabled={!canActivatePowering}
            overflowToMax
          />
        </GridField>
      )}
      {bonds.map((bond) => (
        <GridField
          key={bond._id}
          label={
            <>
              <EmbeddedItemSheetLink
                actor={actor}
                id={bond._id}
                name={bond.name}
              />
              {/* no points: the enabled buttons say how many there are */}
              {bond.isBroken && (
                <>
                  {" "}
                  <FaHeartCrack
                    aria-hidden={false}
                    role="img"
                    title={getTranslated("Broken")}
                    className={css({ verticalAlign: "middle" })}
                  />
                </>
              )}
            </>
          }
          // a label would pass clicks on the link to the buttons
          noLabel
        >
          <SpendButtons
            value={bondSpends[bond._id ?? ""] ?? 0}
            onChange={(bondSpend) => {
              const id = bond._id ?? "";
              setBondSpends((current) => ({ ...current, [id]: bondSpend }));
            }}
            max={getMaxBondSpend(bond.points)}
            disabled={bond.isBroken}
          />
        </GridField>
      ))}
      <GridFieldStacked>
        <div
          className={css({
            display: "flex",
            flexDirection: "row",
          })}
        >
          {!isFromCard && (
            <Button
              className={css({ flex: "[1]" })}
              disabled={
                (spend === 0 && !spendsFromPools && reveals === null) ||
                spending
              }
              onClick={handleClickSpend}
            >
              <Translate>
                {isGeneral
                  ? "Simple Spend"
                  : reveals !== null && spend === 0 && !spendsFromPools
                    ? "UseWithoutSpending"
                    : "Spend"}
              </Translate>
            </Button>
          )}
          {isGeneral && (
            <Button
              kind="cta"
              className={css({ flex: "[1]" })}
              onClick={handleClickTest}
              disabled={!canTest}
            >
              <Translate>Test</Translate> <i className="fa fa-dice" />
            </Button>
          )}
        </div>
      </GridFieldStacked>
      {isGeneral && trauma === undefined && !isFromCard && (
        <GridFieldStacked>
          <Button
            disabled={needsRating || spending}
            onClick={handleClickTogether}
            title={getTranslated("TestTogetherHint")}
            className={css({ width: "100%", margin: "0" })}
          >
            <Translate>TestTogether</Translate> <i className="fa fa-users" />
          </Button>
        </GridFieldStacked>
      )}
      {isGeneral &&
        !isFromCard &&
        actor !== null &&
        isGeneralAbilityItem(item) &&
        canHeal(ability.name, ability.system.healing) && (
          <HealingPanel
            item={item}
            actor={actor}
            abilityName={ability.name}
            config={ability.system.healing}
            pool={ability.system.pool}
            spend={spend}
            onDone={handleHealed}
          />
        )}
      {reveals !== null && (
        <GridFieldStacked>
          <div data-testid="revelation-warning">
            <Callout tone="warning">
              <Translate values={reveals}>RevelationWarning</Translate>
            </Callout>
          </div>
        </GridFieldStacked>
      )}
      {needsRating && (
        <GridFieldStacked>
          <div data-testid="needs-a-rating">
            <Callout tone="danger">
              <Translate values={{ AbilityName: ability.name }}>
                NeedsARatingToTest
              </Translate>
            </Callout>
          </div>
        </GridFieldStacked>
      )}
      {!needsRating && (
        <ConditionsWarning
          modifiers={[
            ...fromActor.conditions,
            ...getGroupDifficultyModifiers(group?.helpers ?? []),
            ...(raise
              ? [{ kind: "raised" as const, amount: raiseAmount }]
              : []),
          ]}
          use={!isGeneral ? "spend" : trauma !== undefined ? "trauma" : "test"}
        />
      )}
      {hasZeroRatedPenalties(zeroRated) && (
        <GridFieldStacked>
          <ZeroRatedWarning rules={zeroRated} use="test" />
        </GridFieldStacked>
      )}
      {powered !== null && !canActivatePowering && (
        <GridFieldStacked>
          <Callout tone="warning">
            <Translate
              values={{
                PoolName: powered.name,
                AbilityName: ability.name,
                N: String(activationCost),
              }}
            >
              NotEnoughPoolPointsToActivate
            </Translate>
          </Callout>
        </GridFieldStacked>
      )}
      {testExhaustsPowering && (
        <GridFieldStacked>
          <Callout tone="warning">
            <Translate
              values={{ PoolName: powered.name, ActorName: actorName }}
            >
              TestingTakesTheLastPoolPointsExhausts
            </Translate>
          </Callout>
        </GridFieldStacked>
      )}
      {testExhausts && (
        <GridFieldStacked>
          <Callout tone="warning">
            <Translate values={{ ActorName: actorName }}>
              {simpleSpendExhausts
                ? "SpendingTheLastPointsExhausts"
                : "TestingWithTheLastPointsExhausts"}
            </Translate>
          </Callout>
        </GridFieldStacked>
      )}
    </Panel>
  );
});
