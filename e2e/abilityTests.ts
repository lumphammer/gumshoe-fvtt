import type { Locator, Page } from "@playwright/test";

import {
  createActor,
  createPlayer,
  expect,
  giveOwnership,
  openSheet,
  updateAbility,
} from "./foundry.ts";

// helpers for testDifficulty.spec.ts and testRequests.spec.ts

export async function openAbilitySheet(
  page: Page,
  actorId: string,
  name: string,
) {
  const id = await page.evaluate(
    ({ actorId, name }) => game.actors.get(actorId)!.items.getName(name)!.id,
    { actorId, name },
  );
  return openSheet(page, `Actor.${actorId}.Item.${id}`);
}

/** A PC owned by a new player, who's joined */
export async function setUpPlayerTest(
  page: Page,
  joinAs: (userName: string) => Promise<Page>,
  name: string,
) {
  const actorId = await createActor(page, { name, type: "pc" });
  await updateAbility(page, actorId, "Athletics", { rating: 4, pool: 4 });
  const playerId = await createPlayer(page, `${name}'s player`);
  await giveOwnership(page, actorId, playerId);
  const player = await joinAs(`${name}'s player`);
  const sheet = await openAbilitySheet(player, actorId, "Athletics");
  return { actorId, player, sheet };
}

export async function getPool(page: Page, actorId: string) {
  return page.evaluate(
    (actorId) =>
      game.actors.get(actorId)!.items.getName("Athletics")!.system
        .pool as number,
    actorId,
  );
}

/** Whether a card stands out in the chat log, as it does while it's going on */
export const expectToStandOut = (card: Locator, stands: boolean) =>
  expect
    .poll(() =>
      card.evaluate((el) =>
        getComputedStyle(el.closest(".chat-message")!).backgroundImage.includes(
          "repeating-linear-gradient",
        ),
      ),
    )
    .toBe(stands);
