// Foundry glue for resisting a disorder (see `rules.ts`)

import * as constants from "../../constants";
import { buildAbilityCardContent } from "../../functions/buildAbilityCardContent";
import type { BatchOperation } from "../../functions/changeTogether";
import { changeTogether, poolUpdate } from "../../functions/changeTogether";
import { createKeyedQueue } from "../../functions/createKeyedQueue";
import { getTranslated } from "../../functions/getTranslated";
import { assertGame } from "../../functions/isGame";
import { toStoredDifficultyModifier } from "../abilityTests/outcome";
import { isPCActor } from "../actors/pc";
import { clampBondPoints, getMaxBondSpend } from "../bonds/rules";
import type { BondItem } from "../items/bond";
import type { DisorderItem } from "../items/disorder";
import { areDisordersOn } from "../stability/settings";
import { isResisted, serializeResistTestRecord } from "./rules";

export type ResistChoices = {
  /** usually the disorder's own */
  difficultyModifier: number;
  /** points from the Stability ability */
  stabilitySpend: number;
  bondSpends: { bond: BondItem; spend: number }[];
};

// several disorders can be resisted with the same pool
const runExclusive = createKeyedQueue();

/**
 * What a test needs, as things are now, or null (having said why) if it can't
 * be made: the sheet only offers what's allowed, but it may be out of date
 */
function prepareTest(
  disorder: DisorderItem,
  { difficultyModifier, stabilitySpend, bondSpends }: ResistChoices,
) {
  const { actor } = disorder;
  const pc = isPCActor(actor) ? actor : null;
  const test = areDisordersOn()
    ? pc?.system.getResistTest(difficultyModifier)
    : null;
  const stability = pc?.system.getStabilityAbility();
  if (
    pc === null ||
    !test ||
    stability === undefined ||
    // it, or its PC, may have been deleted
    pc.items.get(disorder.id ?? "") !== disorder ||
    disorder.system.isCured ||
    !Number.isInteger(difficultyModifier) ||
    stabilitySpend < 0 ||
    stabilitySpend > Math.max(0, stability.system.pool) ||
    bondSpends.some(
      ({ bond, spend }) =>
        spend < 0 ||
        !test.bonds.some(({ id }) => id === bond.id) ||
        spend > getMaxBondSpend(bond.system.points),
    )
  ) {
    ui.notifications?.warn(getTranslated("CantResistLikeThat"));
    return null;
  }
  return { pc, test, stability };
}

/** Spend the points, and post the card: all or nothing */
async function applyTest(
  disorder: DisorderItem,
  choices: ResistChoices,
  roll: Roll<{ stability: number; bonds: number }>,
): Promise<void> {
  assertGame(game);
  // again, as rolling can take a while (dice can be entered by hand)
  const prepared = prepareTest(disorder, choices);
  if (prepared === null) return;
  const { pc, test, stability } = prepared;
  const { stabilitySpend, bondSpends } = choices;
  const { difficulty } = test;
  const total = roll.total ?? 0;

  const message = new ChatMessage.implementation({
    speaker: ChatMessage.getSpeaker({ actor: pc as Actor.Stored }),
    rolls: [JSON.stringify(roll)],
    sound: CONFIG.sounds.dice,
    content: buildAbilityCardContent({
      [constants.htmlDataMode]: constants.htmlDataModeResistTest,
      [constants.htmlDataActorId]: pc.id,
      [constants.htmlDataImageUrl]: disorder.img,
      [constants.htmlDataResistTest]: serializeResistTestRecord({
        disorderName: disorder.name ?? "",
        stabilityName: stability.name ?? "",
        difficulty,
        conditions: test.conditions.map(toStoredDifficultyModifier),
        die: roll.dice[0]?.total ?? 0,
        total,
        spends: [
          { name: stability.name ?? "", spend: stabilitySpend },
          ...bondSpends.map(({ bond, spend }) => ({
            name: bond.name ?? "",
            spend,
          })),
        ].filter(({ spend }) => spend > 0),
        episode: isResisted({ total, difficulty })
          ? ""
          : disorder.system.episode,
      }),
    }),
  });
  message.applyMode(
    game.settings.get("core", "messageMode") as ChatMessage.Mode,
  );
  const usedBondSpends = bondSpends.filter(({ spend }) => spend > 0);
  // an update which changes nothing would count as cancelled
  const operations: BatchOperation[] = [];
  if (stabilitySpend > 0) {
    operations.push(
      poolUpdate(stability, stability.system.pool - stabilitySpend),
    );
  }
  if (usedBondSpends.length > 0) {
    operations.push({
      action: "update",
      documentName: "Item",
      updates: usedBondSpends.map(({ bond, spend }) => ({
        _id: bond.id,
        system: { points: clampBondPoints(bond.system.points - spend) },
      })),
      parent: pc,
    });
  }
  await changeTogether([
    ...operations,
    {
      action: "create",
      documentName: "ChatMessage",
      data: [message.toObject()],
    },
  ]);
}

/**
 * Test Stability to stop a disorder taking hold, with a chat card to say
 * whether it does. Nothing's lost but the points spent: what the disorder
 * does next is for the table.
 */
export async function resistDisorder(
  disorder: DisorderItem,
  choices: ResistChoices,
): Promise<void> {
  if (prepareTest(disorder, choices) === null) return;
  const roll = new Roll("1d6 + @stability + @bonds", {
    stability: choices.stabilitySpend,
    bonds: choices.bondSpends.reduce((sum, { spend }) => sum + spend, 0),
  });
  await roll.evaluate();
  await runExclusive(disorder.actor?.uuid ?? "", () =>
    applyTest(disorder, choices, roll),
  );
}
