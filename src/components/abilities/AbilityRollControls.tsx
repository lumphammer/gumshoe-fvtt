import { memo } from "react";

import { useSettings } from "../../hooks/useSettings";
import type { TestChallenge } from "../../module/challenges/rules";
import type { TestContest } from "../../module/contests/rules";
import type { TestGroup } from "../../module/groupTests/rules";
import type { AbilitySnapshot } from "../../module/items/abilitySnapshots";
import {
  isGeneralAbilitySnapshot,
  isPushOrQuickShock,
} from "../../module/items/abilitySnapshots";
import type { AbilityItem } from "../../module/items/exports";
import { AbilityTest } from "./AbilityTest";
import { AbilityTestMW } from "./AbilityTestMW";
import { getZeroRatedRules } from "../../module/zeroRated/rules";
import { PushPoolButton } from "./PushPoolButton";

interface AbilityRollControlsProps {
  /** Only to write through: read from `ability`. */
  item: AbilityItem;
  ability: AbilitySnapshot;
  /** Called once something has been rolled or spent */
  onDone?: () => void;
  /** A Stability test against trauma to start with, at this potential loss */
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

/**
 * How an ability is tested or spent: Moribund World's test and spend box, a
 * push pool's Push button, or a spend/test box. On the ability's sheet, and in
 * the roll popover on a character sheet's ability rows. Nothing for an ability
 * that isn't on an actor.
 */
export const AbilityRollControls = memo(function AbilityRollControls({
  item,
  ability,
  onDone,
  initialPotentialLoss,
  onTraumaTest,
  group,
  challenge,
  contest,
}: AbilityRollControlsProps) {
  const settings = useSettings((s) => ({
    useMwStyleAbilities: s.useMwStyleAbilities,
    zeroRatedTests: s.zeroRatedTests,
    zeroRatedAttacks: s.zeroRatedAttacks,
  }));

  // only a character's abilities can be tested or spent (an item keeps its
  // parent for life, so this can be read live)
  if (!item.isOwned) {
    return null;
  }

  return settings.useMwStyleAbilities && isGeneralAbilitySnapshot(ability) ? (
    <AbilityTestMW
      item={item}
      pool={ability.system.pool}
      zeroRated={getZeroRatedRules(ability.system, "test", settings)}
      onDone={onDone}
    />
  ) : isPushOrQuickShock(ability) ? (
    <PushPoolButton item={item} onDone={onDone} />
  ) : (
    <AbilityTest
      item={item}
      ability={ability}
      onDone={onDone}
      initialPotentialLoss={initialPotentialLoss}
      onTraumaTest={onTraumaTest}
      group={group}
      challenge={challenge}
      contest={contest}
    />
  );
});
