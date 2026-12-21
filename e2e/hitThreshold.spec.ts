import type { Page } from "@playwright/test";

import {
  createActor,
  createOwnedItem,
  expect,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";

async function getHitThreshold(page: Page, actorId: string) {
  return page.evaluate(
    (actorId) =>
      (
        game.actors.get(actorId)!.system as unknown as {
          stats: Record<string, number>;
        }
      ).stats["hitThreshold"],
    actorId,
  );
}

async function setHitThreshold(page: Page, actorId: string, value: number) {
  await page.evaluate(
    async ({ actorId, value }) => {
      await game.actors
        .get(actorId)!
        .update({ system: { stats: { hitThreshold: value } } });
    },
    { actorId, value },
  );
}

const pcStats = {
  hitThreshold: { name: "Hit threshold", default: 3, placement: "combat" },
};

test("a PC's Hit Threshold follows their Athletics rating across 8", async ({
  page,
}) => {
  await setSettings(page, { pcStats, hitThresholdAbility: "Athletics" });
  const actorId = await createActor(page, { name: "Runner", type: "pc" });
  await updateAbility(page, actorId, "Athletics", { rating: 7, pool: 7 });
  await page.waitForTimeout(250);
  expect(await getHitThreshold(page, actorId)).toBe(3);

  await updateAbility(page, actorId, "Athletics", { rating: 8, pool: 8 });
  await expect.poll(() => getHitThreshold(page, actorId)).toBe(4);

  // it's the rating that counts, not the pool, and a value set by hand stays
  await setHitThreshold(page, actorId, 6);
  await updateAbility(page, actorId, "Athletics", { pool: 0 });
  await updateAbility(page, actorId, "Athletics", { rating: 10 });
  await page.waitForTimeout(250);
  expect(await getHitThreshold(page, actorId)).toBe(6);

  // until the rating next crosses 8
  await updateAbility(page, actorId, "Athletics", { rating: 7 });
  await expect.poll(() => getHitThreshold(page, actorId)).toBe(3);
});

test("adding or removing a high Athletics changes a PC's Hit Threshold", async ({
  page,
}) => {
  await setSettings(page, { pcStats, hitThresholdAbility: "Athletics" });
  const actorId = await createActor(page, { name: "Swapper", type: "pc" });
  const deleteAthletics = () =>
    page.evaluate(async (actorId) => {
      await game.actors.get(actorId)!.items.getName("Athletics")!.delete();
    }, actorId);
  await deleteAthletics();
  await createOwnedItem(page, actorId, {
    name: "Athletics",
    type: "generalAbility",
    system: { rating: 9, pool: 9 },
  });
  await expect.poll(() => getHitThreshold(page, actorId)).toBe(4);
  await deleteAthletics();
  await expect.poll(() => getHitThreshold(page, actorId)).toBe(3);
});

test("renaming a high ability to or from Athletics changes a PC's Hit Threshold", async ({
  page,
}) => {
  await setSettings(page, { pcStats, hitThresholdAbility: "Athletics" });
  const actorId = await createActor(page, { name: "Renamer", type: "pc" });
  await updateAbility(page, actorId, "Athletics", { rating: 9, pool: 9 });
  await expect.poll(() => getHitThreshold(page, actorId)).toBe(4);
  const update = (name: string, changes: object) =>
    page.evaluate(
      async ({ actorId, name, changes }) => {
        await game.actors.get(actorId)!.items.getName(name)!.update(changes);
      },
      { actorId, name, changes },
    );
  await update("Athletics", { name: "Running" });
  await expect.poll(() => getHitThreshold(page, actorId)).toBe(3);
  await update("Running", { name: "Athletics" });
  await expect.poll(() => getHitThreshold(page, actorId)).toBe(4);
  // both at once
  await update("Athletics", { name: "Running", system: { rating: 10 } });
  await expect.poll(() => getHitThreshold(page, actorId)).toBe(3);
});

test("Hit Threshold is left alone for NPCs, and with no ability set", async ({
  page,
}) => {
  await setSettings(page, { pcStats, hitThresholdAbility: "Athletics" });
  const npcId = await createActor(page, { name: "Thug", type: "npc" });
  await createOwnedItem(page, npcId, {
    name: "Athletics",
    type: "generalAbility",
    system: { rating: 9, pool: 9 },
  });
  await page.waitForTimeout(250);
  expect(await getHitThreshold(page, npcId)).toBe(3);

  await setSettings(page, { hitThresholdAbility: "" });
  const pcId = await createActor(page, { name: "Plain", type: "pc" });
  await updateAbility(page, pcId, "Athletics", { rating: 9, pool: 9 });
  await page.waitForTimeout(250);
  expect(await getHitThreshold(page, pcId)).toBe(3);
});
