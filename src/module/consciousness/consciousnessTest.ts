// Foundry glue for consciousness tests. The rules are in `rules.ts`.

import * as constants from "../../constants";
import { buildAbilityCardContent } from "../../functions/buildAbilityCardContent";
import { createKeyedQueue } from "../../functions/createKeyedQueue";
import { getTranslated } from "../../functions/getTranslated";
import type { PCActor } from "../actors/pc";
import { findHealthAbility, getHealth, setHealth } from "../attacks/health";
import { settings } from "../../settings/settings";
import {
  canTestConsciousness,
  type ConsciousnessCall,
  type ConsciousnessTestRecord,
  getMaxStrain,
  needsConsciousnessTest,
  resolveConsciousnessTest,
} from "./rules";

/** Foundry's own status */
export const unconsciousStatusId = "unconscious";

/**
 * Update option for Health given up to stay conscious: it doesn't call for
 * another test, even if it leaves them Seriously Wounded
 */
export const strainOption = "investigatorConsciousnessStrain";

const runExclusive = createKeyedQueue();

/**
 * After a change to a PC's Health, call for a consciousness test if it needs
 * one, with a chat card for whoever plays them. The actor remembers which test
 * they owe, so a card only works while its test is still to be made: a newer
 * one replaces it, and recovering or dying (or turning the rule off) means
 * there's none.
 */
export function updateConsciousnessTest(
  actor: PCActor,
  before: number,
  after: number,
): Promise<void> {
  return runExclusive(actor.uuid ?? "", async () => {
    const isOn = settings.useConsciousnessTests.get();
    if (!isOn || !needsConsciousnessTest(before, after)) {
      if (
        actor.system.consciousnessTestId !== null &&
        (!isOn || !canTestConsciousness(after))
      ) {
        await actor.update({ system: { consciousnessTestId: null } });
      }
      return;
    }
    const testId = foundry.utils.randomID();
    await actor.update({ system: { consciousnessTestId: testId } });
    const call: ConsciousnessCall = {
      actorUuid: actor.uuid ?? "",
      actorName: actor.name ?? "",
      testId,
    };
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: actor as Actor.Stored }),
      content: buildAbilityCardContent({
        [constants.htmlDataMode]: constants.htmlDataModeConsciousnessCall,
        [constants.htmlDataImageUrl]: findHealthAbility(actor)?.img,
        [constants.htmlDataConsciousness]: JSON.stringify(call),
      }),
    });
  });
}

/**
 * A PC's Health, if they can make this test, straining this much; otherwise
 * null. The card only offers what's allowed, but it may be out of date.
 */
function getTestableHealth(
  actor: PCActor,
  testId: string,
  strain: number,
): number | null {
  const health = getHealth(actor);
  return settings.useConsciousnessTests.get() &&
    health !== null &&
    actor.system.consciousnessTestId === testId &&
    canTestConsciousness(health) &&
    Number.isInteger(strain) &&
    strain >= 0 &&
    strain <= getMaxStrain(health)
    ? health
    : null;
}

/**
 * Make the consciousness test a PC owes, giving up `strain` Health for a
 * bonus. Failing leaves them Unconscious.
 */
export function makeConsciousnessTest(
  actor: PCActor,
  testId: string,
  strain: number,
): Promise<void> {
  return runExclusive(actor.uuid ?? "", async () => {
    const warn = () => {
      ui.notifications?.warn(getTranslated("CantMakeConsciousnessTest"));
    };
    if (getTestableHealth(actor, testId, strain) === null) {
      warn();
      return;
    }
    const ability = findHealthAbility(actor);
    const roll = new Roll("1d6 + @strain", { strain });
    await roll.evaluate();
    // rolling can take a while (Foundry can ask for real dice), so their
    // Health may have changed, or the test gone
    const health = getTestableHealth(actor, testId, strain);
    if (health === null) {
      warn();
      return;
    }
    const result = resolveConsciousnessTest({
      health,
      strain,
      die: roll.dice[0]?.total ?? 0,
    });
    const record: ConsciousnessTestRecord = {
      ...result,
      healthName: ability?.name ?? getTranslated("Health"),
    };
    // first, so it can't be made twice
    await actor.update({ system: { consciousnessTestId: null } });
    if (strain > 0) {
      // from what it is now, so as not to undo damage dealt in the meantime
      await setHealth(actor, (getHealth(actor) ?? health) - strain, {
        [strainOption]: true,
      });
    }
    if (!result.succeeded && !actor.statuses.has(unconsciousStatusId)) {
      await actor.toggleStatusEffect(unconsciousStatusId, { active: true });
    }
    await roll.toMessage({
      speaker: ChatMessage.getSpeaker({ actor: actor as Actor.Stored }),
      content: buildAbilityCardContent({
        [constants.htmlDataMode]: constants.htmlDataModeConsciousnessTest,
        [constants.htmlDataImageUrl]: ability?.img,
        [constants.htmlDataConsciousness]: JSON.stringify(record),
      }),
    });
  });
}
