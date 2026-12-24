// Foundry glue for regaining Stability with a Source (see `rules.ts`)

import * as constants from "../../constants";
import { buildAbilityCardContent } from "../../functions/buildAbilityCardContent";
import { changeTogether, poolUpdate } from "../../functions/changeTogether";
import { createKeyedQueue } from "../../functions/createKeyedQueue";
import { getTranslated } from "../../functions/getTranslated";
import { assertGame } from "../../functions/isGame";
import { getTestOutcome, isSuccessfulOutcome } from "../abilityTests/outcome";
import { isPCActor } from "../actors/pc";
import { isAbilityItem } from "../items/exports";
import type { SourceOfStabilityItem } from "../items/sourceOfStability";
import { areSourceTestsOn } from "../stability/settings";
import {
  getSourceTestMargin,
  getStabilityAfterSourceTest,
  serializeSourceTestRecord,
  sourceTestCost,
} from "./rules";

type Spends = {
  /** what the point comes from */
  abilityId: string;
  /** Stability points to add to the roll */
  stabilitySpend: number;
};

// the same Source is on the PC's sheet and its own, and one pool can be spent
// with several of them
const runExclusive = createKeyedQueue();

/**
 * What a test needs, as things are now, or null (having said why) if it can't
 * be made: the sheet only offers what's allowed, but it may be out of date
 */
function prepareTest(
  source: SourceOfStabilityItem,
  { abilityId, stabilitySpend }: Spends,
) {
  const { actor } = source;
  const pc = isPCActor(actor) ? actor : null;
  const test = areSourceTestsOn() ? pc?.system.getSourceTest() : null;
  const stability = pc?.system.getStabilityAbility();
  const ability = pc?.items.get(abilityId);
  if (
    pc === null ||
    !test ||
    stability === undefined ||
    !isAbilityItem(ability) ||
    // it, or its PC, may have been deleted
    pc.items.get(source.id ?? "") !== source ||
    source.system.isLost ||
    !test.abilities.some(
      ({ id, pool }) => id === abilityId && pool >= sourceTestCost,
    ) ||
    stabilitySpend < 0 ||
    stabilitySpend > Math.max(0, stability.system.pool)
  ) {
    ui.notifications?.warn(getTranslated("CantTestWithSourceLikeThat"));
    return null;
  }
  if (test.zeroRated?.needsRating) {
    ui.notifications?.warn(
      getTranslated("NeedsARatingToTest", { AbilityName: stability.name }),
    );
    return null;
  }
  return { pc, test, stability, ability };
}

/** Spend the points, and apply what was rolled, with a card: all or nothing */
async function applyTest(
  source: SourceOfStabilityItem,
  spends: Spends,
  roll: Roll<{ stability: number }>,
): Promise<void> {
  assertGame(game);
  // again, as rolling can take a while (dice can be entered by hand)
  const prepared = prepareTest(source, spends);
  if (prepared === null) return;
  const { pc, test, stability, ability } = prepared;
  const { stabilitySpend } = spends;
  const { difficulty, zeroRated } = test;
  const die = roll.dice[0]?.total ?? 0;
  const total = roll.total ?? 0;
  const outcome = getTestOutcome({
    die,
    total,
    difficulty,
    oneAlwaysFails: zeroRated?.oneIsDamagingFailure ?? false,
  });
  const { pool } = stability.system;
  const after = getStabilityAfterSourceTest({
    pool,
    spend: stabilitySpend,
    margin: getSourceTestMargin({ outcome, total, difficulty }),
    target: stability.system.getRefreshTarget(),
  });

  const message = new ChatMessage.implementation({
    speaker: ChatMessage.getSpeaker({ actor: pc as Actor.Stored }),
    rolls: [JSON.stringify(roll)],
    sound: CONFIG.sounds.dice,
    content: buildAbilityCardContent({
      [constants.htmlDataMode]: constants.htmlDataModeSourceTest,
      [constants.htmlDataActorId]: pc.id,
      [constants.htmlDataImageUrl]: source.img,
      [constants.htmlDataSourceTest]: serializeSourceTestRecord({
        sourceName: source.name ?? "",
        stabilityName: stability.name ?? "",
        difficulty,
        die,
        total,
        outcome,
        regained: after - (pool - stabilitySpend),
        spends: [
          { name: ability.name ?? "", spend: sourceTestCost },
          { name: stability.name ?? "", spend: stabilitySpend },
        ].filter(({ spend }) => spend > 0),
      }),
    }),
  });
  message.applyMode(
    game.settings.get("core", "messageMode") as ChatMessage.Mode,
  );
  await changeTogether([
    poolUpdate(ability, ability.system.pool - sourceTestCost),
    // an update which changes nothing would count as cancelled
    ...(after === pool ? [] : [poolUpdate(stability, after)]),
    ...(isSuccessfulOutcome(outcome)
      ? []
      : [
          {
            action: "update" as const,
            documentName: "Item" as const,
            updates: [{ _id: source.id, system: { isLost: true } }],
            parent: pc,
          },
        ]),
    {
      action: "create",
      documentName: "ChatMessage",
      data: [message.toObject()],
    },
  ]);
}

/**
 * Spend a point from an ability (usually Interpersonal), and test Stability:
 * a success gives its margin back, and a failure loses the Source. One chat
 * card shows the lot.
 */
export async function testWithSource(
  source: SourceOfStabilityItem,
  spends: Spends,
): Promise<void> {
  if (prepareTest(source, spends) === null) return;
  const roll = new Roll("1d6 + @stability", {
    stability: spends.stabilitySpend,
  });
  await roll.evaluate();
  await runExclusive(source.actor?.uuid ?? "", () =>
    applyTest(source, spends, roll),
  );
}
