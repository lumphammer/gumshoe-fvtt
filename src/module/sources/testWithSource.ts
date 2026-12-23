// Foundry glue for regaining Stability with a Source (see `rules.ts`)

import * as constants from "../../constants";
import { buildAbilityCardContent } from "../../functions/buildAbilityCardContent";
import { getTranslated } from "../../functions/getTranslated";
import { getTestOutcome, isSuccessfulOutcome } from "../abilityTests/outcome";
import { isPCActor } from "../actors/pc";
import type { SourceOfStabilityItem } from "../items/sourceOfStability";
import {
  getSourceTestMargin,
  getStabilityAfterSourceTest,
  serializeSourceTestRecord,
  sourceTestCost,
} from "./rules";

/**
 * Spend a point from an ability (usually Interpersonal), and test Stability:
 * a success gives its margin back, and a failure loses the Source. One chat
 * card shows the lot.
 */
export async function testWithSource(
  source: SourceOfStabilityItem,
  {
    abilityId,
    stabilitySpend,
  }: {
    /** what the point comes from */
    abilityId: string;
    /** Stability points to add to the roll */
    stabilitySpend: number;
  },
): Promise<void> {
  const { actor } = source;
  if (!isPCActor(actor)) return;
  const test = actor.system.getSourceTest();
  const stability = actor.system.getStabilityAbility();
  const ability = test?.abilities.find(({ id }) => id === abilityId);
  // the sheet only offers what's allowed, but it may be out of date
  if (
    test === null ||
    stability === undefined ||
    ability === undefined ||
    source.system.isLost ||
    ability.pool < sourceTestCost ||
    stabilitySpend < 0 ||
    stabilitySpend > Math.max(0, test.stability.pool)
  ) {
    ui.notifications?.warn(getTranslated("CantTestWithSourceLikeThat"));
    return;
  }
  const { difficulty, zeroRated } = test;
  if (zeroRated?.needsRating) {
    ui.notifications?.warn(
      getTranslated("NeedsARatingToTest", { AbilityName: stability.name }),
    );
    return;
  }

  const roll = new Roll("1d6 + @stability", { stability: stabilitySpend });
  await roll.evaluate();
  const die = roll.dice[0]?.total ?? 0;
  const total = roll.total ?? 0;
  const outcome = getTestOutcome({
    die,
    total,
    difficulty,
    oneAlwaysFails: zeroRated?.oneIsDamagingFailure ?? false,
  });
  // (the update changes `stability` in place, but not `test`)
  const { pool } = test.stability;
  const after = getStabilityAfterSourceTest({
    pool,
    spend: stabilitySpend,
    margin: getSourceTestMargin({ outcome, total, difficulty }),
    target: stability.system.getRefreshTarget(),
  });

  await actor.updateEmbeddedDocuments("Item", [
    { _id: ability.id, system: { pool: ability.pool - sourceTestCost } },
    { _id: stability.id, system: { pool: after } },
    ...(isSuccessfulOutcome(outcome)
      ? []
      : [{ _id: source.id, system: { isLost: true } }]),
  ]);

  await roll.toMessage({
    speaker: ChatMessage.getSpeaker({ actor: actor as Actor.Stored }),
    content: buildAbilityCardContent({
      [constants.htmlDataMode]: constants.htmlDataModeSourceTest,
      [constants.htmlDataActorId]: actor.id,
      [constants.htmlDataImageUrl]: source.img,
      [constants.htmlDataSourceTest]: serializeSourceTestRecord({
        sourceName: source.name ?? "",
        stabilityName: test.stability.name,
        difficulty,
        die,
        total,
        outcome,
        regained: after - (pool - stabilitySpend),
        spends: [
          { name: ability.name, spend: sourceTestCost },
          { name: test.stability.name, spend: stabilitySpend },
        ].filter(({ spend }) => spend > 0),
      }),
    }),
  });
}
