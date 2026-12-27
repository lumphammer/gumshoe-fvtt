// Reading how an ability test went from its message, for cards that count them
// (challenges and contests)

import { isGeneralAbilityItem } from "../items/generalAbility";
import type { AbilityTestMessage } from "./AbilityTestMessageModel";
import { fromStoredDifficultyModifiers, getTestDifficulty } from "./outcome";

export type TestResult = {
  die: number;
  total: number;
  /** with everything that changed it */
  difficulty: number;
  oneAlwaysFails: boolean;
};

/**
 * What a test rolled, and against what: null until it's rolled. The GM can
 * take a test's Difficulty away, and then it's the one it was set.
 */
export function readTestResult(
  test: AbilityTestMessage,
  setDifficulty: number,
): TestResult | null {
  const { status, difficulty, difficultyModifiers } = test.system;
  const roll = test.rolls[0];
  if (status !== "rolled" || roll === undefined) return null;
  return {
    die: roll.dice[0]?.total ?? 0,
    total: roll.total ?? 0,
    difficulty: getTestDifficulty(
      difficulty.base ?? setDifficulty,
      fromStoredDifficultyModifiers(difficultyModifiers),
    ),
    oneAlwaysFails: test.system.oneIsDamagingFailure,
  };
}

/** Whether it's a private or blind roll */
export const isTestSecret = (test: AbilityTestMessage): boolean =>
  test.whisper.length > 0 || test.blind;

/**
 * Whether a test's author has the ability it says it used. (The rest is their
 * say-so, as with any roll.)
 */
export function isTestGenuine(test: AbilityTestMessage): boolean {
  const ability = fromUuidSync(test.system.abilityUuid);
  return (
    test.author !== null &&
    isGeneralAbilityItem(ability) &&
    ability.name === test.system.abilityName &&
    ability.testUserPermission(test.author, "OWNER")
  );
}
