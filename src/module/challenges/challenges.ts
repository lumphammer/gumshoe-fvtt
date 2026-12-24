// Foundry glue for continuing challenges (see `rules.ts`). Players only make
// ordinary ability tests, which say which challenge they're for. The active
// GM's client works out from each one what it adds, and writes it on the
// challenge's card; so correcting a test's Difficulty corrects the total too.

import { createKeyedQueue } from "../../functions/createKeyedQueue";
import { assertGame } from "../../functions/isGame";
import type { AbilityTestMessage } from "../abilityTests/AbilityTestMessageModel";
import { isAbilityTestMessage } from "../abilityTests/AbilityTestMessageModel";
import {
  fromStoredDifficultyModifiers,
  getTestDifficulty,
} from "../abilityTests/outcome";
import { isGeneralAbilityItem } from "../items/generalAbility";
import type { ChallengeMessage } from "./ChallengeMessageModel";
import { isChallengeMessage } from "./ChallengeMessageModel";
import type { TestChallenge } from "./rules";
import {
  adjustChallenge,
  getContributionAmount,
  isAbilityAllowed,
  isOvercome,
  recordContribution,
} from "./rules";

function getChallenge(messageId: string): ChallengeMessage | null {
  const message = game.messages?.get(messageId);
  return message && isChallengeMessage(message) ? message : null;
}

/** A challenge to make a test towards, or null if it's over */
export function getOpenChallenge(messageId: string): TestChallenge | null {
  const system = getChallenge(messageId)?.system;
  return system?.status === "open" && !isOvercome(system)
    ? {
        messageId,
        difficulty: system.testDifficulty,
        hidden: system.hidden,
      }
    : null;
}

/**
 * Whether a test's author has the ability it says it used. (The rest is their
 * say-so, as with any roll.)
 */
function isTestGenuine(test: AbilityTestMessage): boolean {
  const ability = fromUuidSync(test.system.abilityUuid);
  return (
    test.author !== null &&
    isGeneralAbilityItem(ability) &&
    ability.name === test.system.abilityName &&
    ability.testUserPermission(test.author, "OWNER")
  );
}

/** the contributions with this test's, if it counts */
function withTest(
  message: ChallengeMessage,
  contributions: readonly ChallengeMessage["system"]["contributions"][number][],
  test: AbilityTestMessage,
) {
  const { abilityNames, testDifficulty } = message.system;
  const { status, abilityName, difficulty, difficultyModifiers } = test.system;
  const roll = test.rolls[0];
  if (
    status !== "rolled" ||
    roll === undefined ||
    !isAbilityAllowed(abilityNames, abilityName) ||
    // (its ability may be gone by now, if it's one we've counted)
    !(
      contributions.some(({ testId }) => testId === test.id) ||
      isTestGenuine(test)
    )
  ) {
    return contributions;
  }
  return recordContribution(contributions, {
    testId: test.id ?? "",
    actorName: test.alias,
    abilityName,
    amount: getContributionAmount({
      die: roll.dice[0]?.total ?? 0,
      total: roll.total ?? 0,
      // (the GM can take a test's Difficulty away)
      difficulty: getTestDifficulty(
        difficulty.base ?? testDifficulty,
        fromStoredDifficultyModifiers(difficultyModifiers),
      ),
      oneAlwaysFails: test.system.oneIsDamagingFailure,
    }),
    isSecret: test.whisper.length > 0 || test.blind,
  });
}

/** one at a time, as each writes the whole list */
const runExclusive = createKeyedQueue();

/**
 * Count these tests towards a challenge, if this is the active GM's client.
 * One that was already being made when the challenge ended still counts, as its
 * points are spent, but doesn't change that it's ended.
 */
async function countTests(
  messageId: string,
  tests: readonly AbilityTestMessage[],
): Promise<void> {
  assertGame(game);
  if (!game.user.isActiveGM) return;
  await runExclusive(messageId, async () => {
    const message = getChallenge(messageId);
    if (message === null) return;
    const before = message.system.contributions;
    const contributions = tests.reduce(
      (current, test) => withTest(message, current, test),
      before as readonly (typeof before)[number][],
    );
    if (contributions !== before) {
      const { adjustment } = message.system;
      await message.update({
        system: {
          contributions: [...contributions],
          // a correction can leave less to take a setback from
          adjustment: adjustChallenge({ contributions, adjustment }, 0),
        },
      });
    }
  });
}

/** Count a test that was just made, or changed, if it's towards a challenge */
export async function countTest(message: ChatMessage): Promise<void> {
  if (isAbilityTestMessage(message) && message.system.challengeId !== "") {
    await countTests(message.system.challengeId, [message]);
  }
}

/** Count every test that was made while there was no GM around to do it */
export async function countMissedTests(): Promise<void> {
  assertGame(game);
  const tests = game.messages.contents.filter(
    (message): message is AbilityTestMessage & ChatMessage.Stored =>
      isAbilityTestMessage(message) && message.system.challengeId !== "",
  );
  for (const [id, ours] of Map.groupBy(
    tests,
    (test) => test.system.challengeId,
  )) {
    await countTests(id, ours);
  }
}

/** Change a challenge's total by hand (GMs only) */
export async function adjustChallengeTotal(
  message: ChallengeMessage,
  by: number,
): Promise<void> {
  await runExclusive(message.id ?? "", async () => {
    await message.update({
      system: { adjustment: adjustChallenge(message.system, by) },
    });
  });
}

/** Call an end to a challenge, or carry on with it (GMs only) */
export async function setChallengeEnded(
  message: ChallengeMessage,
  ended: boolean,
): Promise<void> {
  await message.update({ system: { status: ended ? "ended" : "open" } });
}
