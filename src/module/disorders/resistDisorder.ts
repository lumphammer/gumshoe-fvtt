// Foundry glue for resisting a disorder (see `rules.ts`)

import * as constants from "../../constants";
import { buildAbilityCardContent } from "../../functions/buildAbilityCardContent";
import { changeTogether } from "../../functions/changeTogether";
import { confirmBondSpends } from "../../functions/confirmBondSpends";
import { getTranslated } from "../../functions/getTranslated";
import { assertGame } from "../../functions/isGame";
import type { Draw } from "../abilityTests/draws";
import { toStoredDifficultyModifier } from "../abilityTests/outcome";
import {
  getDrawOperations,
  runWithDrawsHeld,
} from "../abilityTests/refundSpends";
import { isPCActor } from "../actors/pc";
import { doesSpendBreakBond, getMaxBondSpend } from "../bonds/rules";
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

/** Whether an actor's still there, and ours to change */
const canStillChange = (actor: Actor): boolean =>
  actor.isOwner &&
  (fromUuidSync(actor.uuid ?? "") as unknown) === (actor as unknown);

/**
 * What a test needs, as things are now, or null (having said why) if it can't
 * be made: the sheet only offers what's allowed, but it may be out of date
 */
function prepareTest(
  disorder: DisorderItem,
  { difficultyModifier, stabilitySpend, bondSpends }: ResistChoices,
  /** Bonds (by id) they've said they're happy to break */
  breakable: ReadonlySet<string>,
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
    !canStillChange(pc) ||
    pc.items.get(disorder.id ?? "") !== disorder ||
    disorder.system.isCured ||
    !Number.isInteger(difficultyModifier) ||
    stabilitySpend < 0 ||
    stabilitySpend > Math.max(0, stability.system.pool) ||
    bondSpends.some(
      ({ bond, spend }) =>
        (!breakable.has(bond.id ?? "") &&
          doesSpendBreakBond(bond.system.points, spend)) ||
        !test.bonds.some(({ id }) => id === bond.id) ||
        spend > getMaxBondSpend(bond.system.points),
    )
  ) {
    ui.notifications?.warn(getTranslated("CantResistLikeThat"));
    return null;
  }
  return { pc, test, stability };
}

/**
 * Spend the points, and post the card: all or nothing. Resolves to whether it
 * was done.
 */
async function applyTest(
  disorder: DisorderItem,
  choices: ResistChoices,
  breakable: ReadonlySet<string>,
  roll: Roll<{ stability: number; bonds: number }>,
): Promise<boolean> {
  assertGame(game);
  // again, as rolling can take a while (dice can be entered by hand)
  const prepared = prepareTest(disorder, choices, breakable);
  if (prepared === null) return false;
  const { pc, test, stability } = prepared;
  const { stabilitySpend, bondSpends } = choices;
  const { difficulty } = test;
  const total = roll.total ?? 0;
  const draws: Draw[] = [
    {
      kind: "ability" as const,
      id: stability.id ?? "",
      name: stability.name ?? "",
      spend: stabilitySpend,
      addsToRoll: true,
    },
    ...bondSpends.map(({ bond, spend }) => ({
      kind: "bond" as const,
      id: bond.id ?? "",
      name: bond.name ?? "",
      spend,
      addsToRoll: true,
    })),
  ].filter(({ spend }) => spend > 0);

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
        spends: draws.map(({ name, spend }) => ({ name, spend })),
        episode: isResisted({ total, difficulty })
          ? ""
          : disorder.system.episode,
      }),
    }),
  });
  message.applyMode(
    game.settings.get("core", "messageMode") as ChatMessage.Mode,
  );
  await changeTogether([
    ...getDrawOperations(pc, draws),
    {
      action: "create",
      documentName: "ChatMessage",
      data: [message.toObject()],
    },
  ]);
  return true;
}

/**
 * Test Stability to stop a disorder taking hold, with a chat card to say
 * whether it does. Nothing's lost but the points spent: what the disorder
 * does next is for the table. Resolves to whether it was made: not if they
 * think better of breaking a Bond, or it can't be any more.
 */
export async function resistDisorder(
  disorder: DisorderItem,
  choices: ResistChoices,
): Promise<boolean> {
  // (a Bond that isn't being used doesn't matter)
  const bondSpends = choices.bondSpends.filter(({ spend }) => spend > 0);
  const used = { ...choices, bondSpends };
  // which can be broken, as long as they agree: one which would only break
  // because of something that happened meanwhile can't
  const breakable = new Set(
    bondSpends
      .filter(({ bond, spend }) =>
        doesSpendBreakBond(bond.system.points, spend),
      )
      .map(({ bond }) => bond.id ?? ""),
  );
  if (!(await confirmBondSpends(bondSpends))) return false;
  const { actor } = disorder;
  if (actor === null || prepareTest(disorder, used, breakable) === null) {
    return false;
  }
  const roll = new Roll("1d6 + @stability + @bonds", {
    stability: used.stabilitySpend,
    bonds: bondSpends.reduce((sum, { spend }) => sum + spend, 0),
  });
  await roll.evaluate();
  return runWithDrawsHeld(actor, () =>
    applyTest(disorder, used, breakable, roll),
  );
}
