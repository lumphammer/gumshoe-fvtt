import { memo, type ReactNode, useCallback, useState } from "react";

import * as c from "../../constants";
import { calledShotEffects } from "../calledShotEffects";
import { getTranslated } from "../../functions/getTranslated";
import {
  useActorAndSettings,
  useActorSnapshot,
} from "../../hooks/useActorSnapshot";
import { useItemSelector } from "../../hooks/useItemSnapshot";
import { useCombatIdFor } from "../../hooks/useCombatIdFor";
import { useSettings } from "../../hooks/useSettings";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import { useUserTargets } from "../../hooks/useUserTargets";
import { isPCActor } from "../../module/actors/pc";
import {
  getAttackConditionsIn,
  getPoolsForAbilityIn,
} from "../../module/actors/pcDerived";
import type { InvestigatorItem } from "../../module/items/InvestigatorItem";
import { findGeneralAbilityIn } from "../../module/items/findGeneralAbility";
import type { WeaponItem } from "../../module/items/weapon";
import { isWeaponItem } from "../../module/items/weapon";
import { Button, ToolbarButton } from "../inputs/Button";
import { CheckButtons } from "../inputs/CheckButtons";
import { RollPerPointHint } from "../abilities/RollPerPointHint";
import { GridField } from "../inputs/GridField";
import { GridFieldStacked } from "../inputs/GridFieldStacked";
import { InputGrid, inputGridClassName } from "../inputs/InputGrid";
import { Select } from "../inputs/Select";
import { SpendButtons } from "../inputs/SpendButtons";
import { EmbeddedItemSheetLink } from "../ItemSheetLink";
import { Translate } from "../Translate";
import type { ExtraSpend, PerformAttackArgs1 } from "./performAttack";
import { performAttack } from "./performAttack";
import {
  clearJamDifficulty,
  getAutofireRules,
  getFullAutoPoolLeft,
  isMarginAutofire,
} from "../../module/attacks/marginAutofire";
import { runsOutOnOne } from "../../module/attacks/emptyGunRules";
import {
  canFireTwoPistols,
  isPairOfPistols,
  twoPistolsCost,
} from "../../module/attacks/twoPistols";
import type { FireMode } from "../../module/attacks/rules";
import {
  getAvailableFireModes,
  isMultiTargetAttack,
  getMinimumSpend,
  getWastedExtraSpend,
  getSpendAfterRange,
} from "../../module/attacks/rules";
import { hasAmmoFor } from "./consumeWeaponAmmo";
import { Callout } from "../Callout";
import {
  getZeroRatedRules,
  hasZeroRatedPenalties,
} from "../../module/zeroRated/rules";
import {
  canCallShot,
  getCalledShot,
  isUnarmedAbility,
} from "../../module/calledShots/rules";
import { canBuyExtraDie, extraDieCost } from "../../module/mastery/rules";
import { ConditionsWarning } from "../abilities/ConditionsWarning";
import { MasteryField } from "../abilities/MasteryField";
import { ZeroRatedWarning } from "../abilities/ZeroRatedWarning";
import { Panel } from "../Panel";
import type { HarderTarget } from "./performTwoPistolAttack";
import { performTwoPistolAttack } from "./performTwoPistolAttack";
import { SecondPistolFields } from "./SecondPistolFields";
import {
  getConfiguredRanges,
  getRangeHover,
  getRangeOptions,
  getUsableRanges,
} from "./weaponRanges";
import { WeaponAmmoField } from "./WeaponAmmoField";
import { css, cx } from "../../styled-system/css";

const defaultSpendOptions = Array.from({ length: 8 })
  .fill(null)
  .map((_, i) => {
    const label = i.toString();
    return { label, value: Number(label), enabled: true };
  });

const fireModeText: Record<FireMode, string> = {
  single: "FireModeSingle",
  burst: "FireModeBurst",
  fullAuto: "FireModeFullAuto",
};

/**
 * Who the attack will be at, to name on its button: the first target, unless
 * the fire mode spreads across all of them (only the first target is used
 * otherwise, with a warning). Any others are just counted, to keep the button
 * short.
 */
function getTargetsLabel(
  targets: readonly { readonly name: string }[],
  isMultiTarget: boolean,
): string | null {
  const used = isMultiTarget ? targets : targets.slice(0, 1);
  if (used.length === 0) {
    return null;
  }
  const name = used[0].name ?? "";
  return used.length === 1
    ? name
    : getTranslated("NameAndCountMore", {
        Name: name,
        Count: String(used.length - 1),
      });
}

/** What the panel shows of an ability: picked out of the actor's snapshot */
type AbilityRef = { _id: string | null; name: string; pool: number };

/** The live item behind an `AbilityRef` */
const getLiveItem = (actor: Actor | null, ability: AbilityRef) =>
  actor?.items.get(ability._id ?? "") as InvestigatorItem | undefined;

/** Points spent from another ability (see `ExtraSpend`), as shown */
type ExtraSpendSnapshot = { ability: AbilityRef; spend: number };

const getSpendOptions = (available: number) =>
  defaultSpendOptions.map((option) => ({
    ...option,
    enabled: option.value <= available,
  }));

type WeaponAttackPanelProps = {
  weapon: WeaponItem;
};

/**
 * Everything for attacking with a weapon: fire mode, spends, range, the
 * attack button, ammo and initiative. Shown on the weapon's sheet and for the
 * ready weapon on a character's Combat tab.
 *
 * It reads the weapon, its actor and the settings through snapshots of its
 * own, so it works the same inside a converted sheet or not, and re-renders
 * only when something it shows changes (not for every item on the actor).
 * `weapon` is only used to write through, and to find live documents when
 * attacking.
 */
export const WeaponAttackPanel = memo(function WeaponAttackPanel({
  weapon: item,
}: WeaponAttackPanelProps) {
  const [spend, setSpend] = useState(0);
  // points to spend from each dedicated pool, by id
  const [poolSpendsById, setPoolSpendsById] = useState<Record<string, number>>(
    {},
  );
  // an extra die, if it's allowed (Mastery: Trail of Cthulhu 2e, PG p. 85)
  const [extraDieWanted, setExtraDieWanted] = useState(false);
  // where it's aimed: its place in the settings' list (names can be repeated),
  // and its name, as the list can change under it
  const [calledShotPick, setCalledShotPick] = useState<{
    index: number;
    name: string;
  } | null>(null);
  const [fireMode, setFireMode] = useState<FireMode>("single");
  // by name: which ranges are offered can change under it
  const [rangeName, setRangeName] = useState<string | null>(null);
  // spends from other abilities on full-auto, by ability name
  const [extraSpendsByName, setExtraSpendsByName] = useState<
    Record<string, number>
  >({});

  // a second pistol to fire with this one, by id, and how
  const [secondPistolId, setSecondPistolId] = useState<string | null>(null);
  const [secondSpendWanted, setSecondSpend] = useState(0);
  const [secondRangeName, setSecondRangeName] = useState<string | null>(null);
  const [harderTargetPick, setHarderTarget] = useState<HarderTarget>("none");

  // everything but the notes, which the panel doesn't show
  const weapon = useItemSelector(item, (snapshot) => {
    const { notes: _notes, ...system } = snapshot.system;
    return { name: snapshot.name, system };
  });
  const system = weapon.system;
  const { clearJam, refreshFullAutoPool } = useSystemMethods(item);
  const settings = useSettings((s) => ({
    useExtendedRange: s.useExtendedRange,
    useDamageApplication: s.useDamageApplication,
    useEmptyGuns: s.useEmptyGuns,
    useTwoPistols: s.useTwoPistols,
    useLethalityAndAutofire: s.useLethalityAndAutofire,
    useShotDryAndJams: s.useShotDryAndJams,
    useMarginAutofire: s.useMarginAutofire,
    clearJamAbility: s.clearJamAbility,
    fullAutoSpendAbilities: s.fullAutoSpendAbilities,
    zeroRatedTests: s.zeroRatedTests,
    zeroRatedAttacks: s.zeroRatedAttacks,
    useMastery: s.useMastery,
    stabilityAbility: s.stabilityAbility,
    useCalledShots: s.useCalledShots,
    calledShotLocations: s.calledShotLocations,
    unarmedAbility: s.unarmedAbility,
  }));
  const abilityName = system.ability;

  const autofireRules = getAutofireRules(settings);
  const fireModes = getAvailableFireModes({
    weaponFireModes: system.fireModes,
    autofireRules,
  });
  const effectiveFireMode: FireMode = fireModes.includes(fireMode)
    ? fireMode
    : fireModes[0];
  const isFullAuto = effectiveFireMode === "fullAuto";
  const minimumSpend = getMinimumSpend({
    fireMode: effectiveFireMode,
    weaponFireModes: system.fireModes,
    autofireRules,
  });
  const marginAutofire = isMarginAutofire(effectiveFireMode, autofireRules);

  // full-auto can also spend other abilities (Athletics and Stability in
  // FoDG), which count towards the minimum but don't add to the roll (p. 100).
  // Machine guns have no minimum, so there's no point.
  const needsExtraAbilities = isFullAuto && minimumSpend > 0;

  // the actor is the same object for the weapon's life; what's on it isn't
  // (pools can be spent elsewhere, e.g. the ability's own sheet). Select only
  // what's shown, so other changes to the actor don't re-render the panel
  const weaponActor = item.actor;
  const fromActor = useActorSnapshot(weaponActor, (actor) => {
    const findIn = (name: string) =>
      actor ? findGeneralAbilityIn(actor.items, name) : undefined;
    const toRef = (found: ReturnType<typeof findIn>): AbilityRef | undefined =>
      found && { _id: found._id, name: found.name, pool: found.system.pool };
    const find = (name: string) => toRef(findIn(name));
    const attackAbility = findIn(abilityName);
    return {
      ability: toRef(attackAbility),
      // dedicated pools with points for it (Trail of Cthulhu 2e, PG p. 81)
      pools:
        actor && attackAbility
          ? getPoolsForAbilityIn(actor.items, attackAbility).map((pool) => ({
              id: pool._id ?? "",
              name: pool.name,
              points: pool.system.pool,
            }))
          : [],
      // what attacking with it at a rating of 0 takes
      abilityRating: attackAbility && {
        rating: attackAbility.system.rating,
        zeroRated: attackAbility.system.zeroRated,
      },
      rollPerPoint: attackAbility?.system.rollPerPoint ?? 1,
      ownerType: actor?.type,
      clearJamAbility: find(settings.clearJamAbility),
      // the others which could be fired with it, if they're good enough
      otherPistols:
        effectiveFireMode === "single" &&
        canFireTwoPistols(attackAbility?.system.rating ?? 0, settings)
          ? (actor?.items ?? []).flatMap((other) => {
              if (
                other.type !== c.weapon ||
                other._id === item.id ||
                !isPairOfPistols(system, other.system)
              ) {
                return [];
              }
              const { notes: _notes, ...otherSystem } = other.system;
              return [
                { _id: other._id, name: other.name, system: otherSystem },
              ];
            })
          : [],
      fullAutoAbilities: needsExtraAbilities
        ? settings.fullAutoSpendAbilities.flatMap((name) => find(name) ?? [])
        : [],
      initiativeAbility:
        actor?.type === c.pc || actor?.type === c.npc
          ? actor.system.initiativeAbility
          : "",
    };
  });
  const ability = fromActor.ability;
  // points the weapon gives for firing it full-auto, which go first
  const combatId = useCombatIdFor(weaponActor);
  const fullAutoPool = marginAutofire
    ? getFullAutoPoolLeft({
        size: system.fullAutoPool,
        used: system.fullAutoPoolUsed,
        combatId,
        rating: fromActor.abilityRating?.rating ?? 0,
      })
    : 0;
  const conditions = useActorAndSettings(weaponActor, (actor, settings) =>
    actor === null || actor.type === c.party
      ? []
      : getAttackConditionsIn(actor, settings),
  );
  const configuredRanges = getConfiguredRanges(system);
  const ranges = getUsableRanges(configuredRanges, settings.useExtendedRange);
  // the picked range can be switched off in the config tab
  const effectiveRange =
    ranges.find((range) => range.name === rangeName) ?? ranges[0];
  // melee weapons only have point blank (from the weapon's own ranges: a gun
  // which settings leave at point blank is still fired)
  const isMeleeOnly =
    configuredRanges.length === 1 && configuredRanges[0].name === "point blank";

  // shooting at some ranges costs points, which don't add to the roll
  // (p. 098). They come out of the same pool, before the spend.
  const rangeSpend = effectiveRange?.spend ?? 0;
  const { rangeAffordable, available: afterRange } = getSpendAfterRange({
    pool: ability?.pool ?? 0,
    fullAutoPool,
    rangeSpend,
  });
  // nor does firing a second pistol, which can pay for its own range too
  const secondPistol = fromActor.otherPistols.find(
    ({ _id }) => _id === secondPistolId,
  );
  const secondRanges = secondPistol
    ? getUsableRanges(
        getConfiguredRanges(secondPistol.system),
        settings.useExtendedRange,
      )
    : [];
  // at the same range, until they pick another
  const secondRange =
    secondRanges.find((range) => range.name === secondRangeName) ??
    secondRanges.find((range) => range.name === effectiveRange?.name) ??
    secondRanges.at(0);
  const secondPistolCost = secondPistol
    ? twoPistolsCost + (secondRange?.spend ?? 0)
    : 0;
  const canAffordSecondPistol = afterRange >= secondPistolCost;
  const afterSecondPistol = Math.max(0, afterRange - secondPistolCost);
  // nor does buying an extra die
  const offersExtraDie =
    ability !== undefined &&
    fromActor.abilityRating !== undefined &&
    canBuyExtraDie(
      { name: ability.name, rating: fromActor.abilityRating.rating },
      fromActor.ownerType,
      settings,
    );
  const canAffordExtraDie = afterSecondPistol >= extraDieCost;
  const extraDie = offersExtraDie && canAffordExtraDie && extraDieWanted;
  const available = extraDie
    ? afterSecondPistol - extraDieCost
    : afterSecondPistol;
  const spendOptions = getSpendOptions(available);
  // if points get spent elsewhere, don't leave more selected than is left
  if (spend > available) {
    setSpend(available);
  }
  // the second pistol's spend is out of whatever the first one's leaves
  const secondAvailable = Math.max(0, available - spend);
  const secondSpend = Math.min(secondSpendWanted, secondAvailable);

  // somewhere in particular to aim, and what that does with this weapon
  const calledShots =
    settings.useCalledShots &&
    canCallShot(effectiveFireMode) &&
    effectiveRange !== undefined
      ? settings.calledShotLocations
          .map((location, index) => ({
            index,
            shot: getCalledShot(location, {
              isUnarmed: isUnarmedAbility(abilityName, settings.unarmedAbility),
              isGunfire: system.isGunfire,
              usesLethality:
                settings.useLethalityAndAutofire && system.lethality !== null,
              rangeName: effectiveRange.name,
            }),
          }))
          .filter(({ shot }) => shot.name.trim() !== "")
      : [];
  const calledShot = calledShots.find(
    ({ index, shot }) =>
      index === calledShotPick?.index && shot.name === calledShotPick.name,
  );

  const extraAbilities = fromActor.fullAutoAbilities
    .filter((extra) => extra._id !== ability?._id)
    // in case a name is listed twice
    .filter(
      (extra, i, all) =>
        all.findIndex((other) => other._id === extra._id) === i,
    );
  const extraSpends: ExtraSpendSnapshot[] = extraAbilities.map((extra) => ({
    ability: extra,
    spend: Math.min(extraSpendsByName[extra.name] ?? 0, extra.pool),
  }));
  const extraSpendTotal = extraSpends.reduce(
    (total, extra) => total + extra.spend,
    0,
  );
  // (a pool may have dropped since it was picked)
  const poolSpends = fromActor.pools.map(({ id, name, points }) => ({
    id,
    name,
    spend: Math.min(poolSpendsById[id] ?? 0, points),
  }));
  // what adds to the roll
  const attackSpend = poolSpends.reduce(
    (total, pool) => total + pool.spend,
    spend,
  );
  const totalSpend = attackSpend + extraSpendTotal;
  const wastedExtraSpend = getWastedExtraSpend({
    spend: attackSpend,
    extraSpend: extraSpendTotal,
    minimumSpend,
  });

  const emptyOnOne = runsOutOnOne(system, settings);
  const ammoFail = !hasAmmoFor(
    system,
    effectiveFireMode,
    marginAutofire,
    emptyOnOne,
  );
  const useJams =
    autofireRules === "margin" ||
    (settings.useLethalityAndAutofire && settings.useShotDryAndJams);
  const isJammed = useJams && system.jammed;
  const spendTooLow = totalSpend < minimumSpend;

  const targets = useUserTargets();
  // with two pistols at two targets, one's harder to hit: the second, unless
  // they say so. (If attacks don't use targets, they have to say there are two)
  const harderTarget: HarderTarget = !settings.useDamageApplication
    ? harderTargetPick
    : targets.length < 2
      ? "none"
      : harderTargetPick === "first"
        ? "first"
        : "second";

  const onAttack = () => {
    if (effectiveRange === undefined) {
      return;
    }
    // attack with the live documents (performAttack re-checks their pools)
    const liveExtraSpends = extraSpends.flatMap((extra): ExtraSpend[] => {
      const live = getLiveItem(weaponActor, extra.ability);
      return live ? [{ ability: live, spend: extra.spend }] : [];
    });
    const attackAbility = ability && getLiveItem(weaponActor, ability);
    const args: PerformAttackArgs1 = {
      spend,
      setSpend,
      poolSpends,
      resetPoolSpends: () => setPoolSpendsById({}),
      restorePoolSpends: () => setPoolSpendsById(poolSpendsById),
      ability: attackAbility,
      weapon: item,
      extraSpends: liveExtraSpends,
      resetExtraSpends: () => setExtraSpendsByName({}),
      restoreExtraSpends: () => setExtraSpendsByName(extraSpendsByName),
      extraDie,
      setExtraDie: setExtraDieWanted,
      calledShot: calledShot?.shot ?? null,
      clearCalledShot: () => setCalledShotPick(null),
      restoreCalledShot: () => setCalledShotPick(calledShotPick),
    };
    const range = {
      rangeName: effectiveRange.name,
      rangeDamage: effectiveRange.damage,
      rangeSpend,
    };
    if (!secondPistol) {
      void performAttack(args)({ ...range, fireMode: effectiveFireMode });
      return;
    }
    const liveSecond = weaponActor?.items.get(secondPistol._id ?? "");
    if (!isWeaponItem(liveSecond) || secondRange === undefined) return;
    void performTwoPistolAttack({
      first: { args, range },
      second: {
        args: {
          spend: secondSpend,
          setSpend: setSecondSpend,
          ability: attackAbility,
          weapon: liveSecond,
        },
        range: {
          rangeName: secondRange.name,
          rangeDamage: secondRange.damage,
          rangeSpend: secondRange.spend,
        },
      },
      harderTarget,
    });
  };

  const isAbilityUsed = fromActor.initiativeAbility === abilityName;

  const onClickUseForInitiative = useCallback(() => {
    void weaponActor?.update({
      system: {
        initiativeAbility: abilityName,
      },
    });
  }, [abilityName, weaponActor]);

  const activateButton = (
    <ToolbarButton onClick={onClickUseForInitiative}>
      <Translate>Activate</Translate>
    </ToolbarButton>
  );

  // everything which stops an attack, shown as hints below the attack button;
  // the first one is also the disabled attack button's tooltip
  const blockers: { key: string; message: string; action?: ReactNode }[] = [];
  // the configured ability can have been deleted or renamed, in which case
  // there's nothing to roll against
  if (ability === undefined) {
    blockers.push({
      key: "ability",
      message: getTranslated("WeaponAbilityNotFound", {
        AbilityName: abilityName,
      }),
    });
  } else if (weaponActor && isPCActor(weaponActor) && !isAbilityUsed) {
    // a PC fights with their active initiative ability
    blockers.push({
      key: "initiative",
      message: getTranslated("WeaponAbilityNotActiveForInitiative", {
        AbilityName: abilityName,
      }),
      action: activateButton,
    });
  }
  // the rules for attacking with an ability the attacker has no rating in
  const zeroRated =
    fromActor.abilityRating === undefined
      ? null
      : getZeroRatedRules(fromActor.abilityRating, "attack", settings);
  if (zeroRated?.needsRating) {
    blockers.push({
      key: "zeroRated",
      message: getTranslated("NeedsARatingToAttack", {
        AbilityName: abilityName,
      }),
    });
  }
  if (isJammed) {
    blockers.push({
      key: "jammed",
      message:
        autofireRules === "margin"
          ? getTranslated("WeaponJammedTestHint", {
              AbilityName: settings.clearJamAbility,
              Difficulty: String(clearJamDifficulty),
            })
          : getTranslated("WeaponJammedHint"),
      action: (
        <>
          {autofireRules === "margin" && fromActor.clearJamAbility && (
            <EmbeddedItemSheetLink
              actor={weaponActor}
              id={fromActor.clearJamAbility._id}
              name={fromActor.clearJamAbility.name}
            />
          )}
          <Button onClick={clearJam}>
            <Translate>Clear jam</Translate>
          </Button>
        </>
      ),
    });
  }
  if (ammoFail) {
    blockers.push({
      key: "ammo",
      message: getTranslated(
        !emptyOnOne && system.ammo.value > 0
          ? "Not enough ammo"
          : "Out of ammo",
      ),
    });
  }
  if (spendTooLow) {
    blockers.push({
      key: "spend",
      message: getTranslated(
        isFullAuto ? "FullAutoNeedsSpendOfMin" : "BurstNeedsSpendOfMin",
        {
          Min: String(minimumSpend),
        },
      ),
    });
  }

  if (effectiveRange !== undefined && !rangeAffordable) {
    blockers.push({
      key: "rangeSpend",
      message: getTranslated("RangeNeedsSpendOfN", {
        Range: effectiveRange.fullLabel,
        N: String(rangeSpend),
      }),
    });
  }
  if (effectiveRange === undefined) {
    blockers.push({
      key: "range",
      message: getTranslated(
        // its ranges are all for rules which are off
        configuredRanges.length > 0
          ? "WeaponHasNoRangesInWorld"
          : "WeaponHasNoRanges",
      ),
    });
  }

  if (secondPistol) {
    const block = (key: string, problem: string, action?: ReactNode) =>
      blockers.push({
        key,
        message: getTranslated("WeaponNameProblem", {
          WeaponName: secondPistol.name,
          Problem: problem,
        }),
        action,
      });
    const live = weaponActor?.items.get(secondPistol._id ?? "");
    if (useJams && secondPistol.system.jammed) {
      block("secondJammed", getTranslated("WeaponIsJammed"));
    }
    if (
      !hasAmmoFor(
        secondPistol.system,
        "single",
        false,
        runsOutOnOne(secondPistol.system, settings),
      )
    ) {
      block(
        "secondAmmo",
        getTranslated("Out of ammo"),
        <Button
          onClick={() => {
            if (isWeaponItem(live)) void live.system.reload();
          }}
        >
          <Translate>Reload</Translate>
        </Button>,
      );
    }
    if (secondRange === undefined) {
      block("secondRange", getTranslated("WeaponHasNoRanges"));
    }
    if (rangeAffordable && !canAffordSecondPistol) {
      block("secondPistol", getTranslated("NotEnoughPointsToSpend"));
    }
  }

  const attackTitle = blockers[0]?.message;

  // attacks only use targets when damage is applied to them
  const targetsLabel = settings.useDamageApplication
    ? getTargetsLabel(
        targets,
        isMultiTargetAttack({ fireMode: effectiveFireMode, marginAutofire }),
      )
    : null;
  const attackLabel = secondPistol
    ? targetsLabel === null
      ? getTranslated("FireBothPistols")
      : targets.length > 1
        ? getTranslated("FirePistolsAtTwoTargets", {
            First: targets[0].name,
            Second: targets[1].name,
          })
        : getTranslated("FireBothPistolsAtTarget", { Target: targetsLabel })
    : targetsLabel === null
      ? getTranslated(isMeleeOnly ? "AttackWithWeaponName" : "FireWeaponName", {
          WeaponName: weapon.name,
        })
      : getTranslated(
          isMeleeOnly
            ? "AttackTargetsWithWeaponName"
            : "FireWeaponNameAtTargets",
          {
            WeaponName: weapon.name,
            Targets: targetsLabel,
          },
        );

  return (
    <>
      <Panel className={cx(inputGridClassName, css({ marginBottom: "0.5em" }))}>
        {fireModes.length > 1 && (
          <GridField label="Fire mode">
            <CheckButtons
              size={1}
              onChange={(index) => setFireMode(fireModes[index])}
              selected={fireModes.indexOf(effectiveFireMode)}
              options={fireModes.map((mode, index) => ({
                label: getTranslated(fireModeText[mode]),
                value: index,
                enabled: hasAmmoFor(
                  system,
                  mode,
                  isMarginAutofire(mode, autofireRules),
                  emptyOnOne,
                ),
              }))}
            />
          </GridField>
        )}
        {fireModes.length === 1 && effectiveFireMode !== "single" && (
          <GridField label="Fire mode">
            <span
              className={css({ display: "inline-block", paddingTop: "0.3em" })}
            >
              <Translate>{fireModeText[effectiveFireMode]}</Translate>
            </span>
          </GridField>
        )}
        {marginAutofire && (
          <GridField label="Full-auto points" noLabel>
            <span
              data-testid="full-auto-pool"
              className={css({
                display: "flex",
                alignItems: "center",
                gap: "0.5em",
              })}
            >
              <span className={css({ flex: "[1]" })}>
                <Translate
                  values={{
                    N: String(fullAutoPool),
                    Size: String(system.fullAutoPool),
                  }}
                >
                  FullAutoPoolNOfSize
                </Translate>
              </span>
              {fullAutoPool < system.fullAutoPool &&
                (fromActor.abilityRating?.rating ?? 0) > 0 && (
                  <ToolbarButton onClick={refreshFullAutoPool}>
                    <Translate>Reset</Translate>
                  </ToolbarButton>
                )}
            </span>
          </GridField>
        )}
        {/* alongside other abilities' spends, name the ability being spent */}
        <GridField
          label={
            ability ? (
              <>
                <EmbeddedItemSheetLink
                  actor={weaponActor}
                  id={ability._id}
                  name={ability.name}
                />
                <RollPerPointHint rollPerPoint={fromActor.rollPerPoint} />
              </>
            ) : (
              "Spend"
            )
          }
          // not a <label> for the spends, so clicking the link only opens it
          noLabel
        >
          <CheckButtons
            size={1}
            onChange={setSpend}
            selected={spend}
            options={spendOptions}
          />
        </GridField>
        {fromActor.pools.map(({ id, name, points }, i) => (
          <GridField
            key={id}
            label={
              <EmbeddedItemSheetLink actor={weaponActor} id={id} name={name} />
            }
            noLabel
          >
            <SpendButtons
              value={poolSpends[i]?.spend ?? 0}
              onChange={(value) =>
                setPoolSpendsById((spends) => ({ ...spends, [id]: value }))
              }
              max={points}
              overflowToMax
            />
          </GridField>
        ))}
        {offersExtraDie && (
          <MasteryField
            checked={extraDie}
            onChange={setExtraDieWanted}
            disabled={!canAffordExtraDie}
          />
        )}
        {extraSpends.map((extra) => (
          <GridField
            key={extra.ability._id}
            label={
              <EmbeddedItemSheetLink
                actor={weaponActor}
                id={extra.ability._id}
                name={extra.ability.name}
              />
            }
            noLabel
          >
            <CheckButtons
              size={1}
              onChange={(value) =>
                setExtraSpendsByName((spends) => ({
                  ...spends,
                  [extra.ability.name]: value,
                }))
              }
              selected={extra.spend}
              options={getSpendOptions(extra.ability.pool)}
            />
          </GridField>
        ))}
        {ranges.length === 1 && (
          <GridField label="Range">{getRangeHover(ranges[0])}</GridField>
        )}
        {ranges.length > 1 && (
          <GridField label="Range">
            <CheckButtons
              size={1}
              onChange={(index) => setRangeName(ranges[index].name)}
              selected={effectiveRange ? ranges.indexOf(effectiveRange) : -1}
              options={getRangeOptions(ranges)}
            />
          </GridField>
        )}
        {calledShots.length > 0 && (
          <GridField label="Called shot">
            <Select
              value={calledShot?.index ?? ""}
              onChange={(e) => {
                const picked = calledShots.find(
                  ({ index }) => String(index) === e.currentTarget.value,
                );
                setCalledShotPick(
                  picked
                    ? { index: picked.index, name: picked.shot.name }
                    : null,
                );
              }}
              className={css({ width: "100%" })}
            >
              <option value="">{getTranslated("None")}</option>
              {calledShots.map(({ index, shot }) => (
                <option key={index} value={index}>
                  {`${shot.name} (${calledShotEffects(shot)})`}
                </option>
              ))}
            </Select>
          </GridField>
        )}
        {fromActor.otherPistols.length > 0 && (
          <SecondPistolFields
            pistols={fromActor.otherPistols}
            pistolId={secondPistol?._id ?? null}
            onPick={setSecondPistolId}
            spend={secondSpend}
            onSpend={setSecondSpend}
            spendOptions={getSpendOptions(secondAvailable)}
            ranges={secondRanges}
            range={secondRange}
            onRange={setSecondRangeName}
            harderTarget={harderTarget}
            onHarderTarget={setHarderTarget}
            targetNames={
              settings.useDamageApplication
                ? targets.map(({ name }) => name ?? "")
                : null
            }
          />
        )}
        <GridFieldStacked>
          <Button
            kind="cta"
            className={css({ lineHeight: 1.5, margin: 0 })}
            disabled={blockers.length > 0}
            title={attackTitle}
            onClick={onAttack}
          >
            {attackLabel}
          </Button>
        </GridFieldStacked>
        {/* All the sheet's warnings render here, in one place, just below
            the attack button so it doesn't move as hints come and go. */}
        {blockers.map((blocker) => (
          <GridFieldStacked key={blocker.key}>
            <Callout tone="danger" action={blocker.action}>
              {blocker.message}
            </Callout>
          </GridFieldStacked>
        ))}
        <ConditionsWarning modifiers={conditions} use="attack" />
        {hasZeroRatedPenalties(zeroRated) && (
          <GridFieldStacked>
            <ZeroRatedWarning rules={zeroRated} use="attack" />
          </GridFieldStacked>
        )}
        {wastedExtraSpend > 0 && (
          <GridFieldStacked>
            <Callout tone="warning">
              <Translate
                values={{
                  Wasted: String(wastedExtraSpend),
                  Min: String(minimumSpend),
                }}
              >
                WastedExtraSpend
              </Translate>
            </Callout>
          </GridFieldStacked>
        )}
      </Panel>
      <InputGrid className={css({ rowGap: "0.3em" })}>
        <WeaponAmmoField weapon={item} />
      </InputGrid>
    </>
  );
});
