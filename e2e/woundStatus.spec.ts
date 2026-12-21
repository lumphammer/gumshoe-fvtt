import type { Page } from "@playwright/test";

import {
  createActor,
  createOwnedItem,
  expect,
  openSheet,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";

async function getStatuses(page: Page, actorId: string) {
  return page.evaluate(
    (actorId) =>
      [...game.actors.get(actorId)!.statuses]
        .filter((s) => ["hurt", "seriouslyWounded", "dead"].includes(s))
        .sort(),
    actorId,
  );
}

test.afterEach(async ({ page }) => {
  await setSettings(page, { useWoundStatusEffects: false });
});

test("wound statuses and badges follow Health", async ({ page }) => {
  await setSettings(page, { useWoundStatusEffects: true });
  const actorId = await createActor(page, { name: "Battered", type: "pc" });
  await updateAbility(page, actorId, "Health", {
    rating: 8,
    pool: 8,
    showTracker: true,
  });
  const healthId = await page.evaluate(
    (actorId) => game.actors.get(actorId)!.items.getName("Health")!.id,
    actorId,
  );
  const actorSheet = await openSheet(page, `Actor.${actorId}`);
  const abilitySheet = await openSheet(
    page,
    `Actor.${actorId}.Item.${healthId}`,
  );
  const trackerBadge = actorSheet
    .getByTestId("pool-tracker")
    .filter({ hasText: "Health" })
    .getByTestId("wound-state-badge");
  const sheetBadge = abilitySheet.getByTestId("wound-state-badge");
  await expect(trackerBadge).toHaveCount(0);
  await expect(sheetBadge).toHaveCount(0);

  for (const [pool, status, label] of [
    [0, "hurt", "Hurt"],
    [-6, "seriouslyWounded", "Seriously Wounded"],
    [-12, "dead", "Dead"],
  ] as const) {
    await updateAbility(page, actorId, "Health", { pool });
    await expect.poll(() => getStatuses(page, actorId)).toEqual([status]);
    await expect(trackerBadge).toHaveText(label);
    await expect(sheetBadge).toHaveText(label);
  }

  await updateAbility(page, actorId, "Health", { pool: 5 });
  await expect.poll(() => getStatuses(page, actorId)).toEqual([]);
  await expect(trackerBadge).toHaveCount(0);
  await expect(sheetBadge).toHaveCount(0);
});

async function createHealthyNpc(page: Page, name: string) {
  const actorId = await createActor(page, { name, type: "npc" });
  const hasHealth = await page.evaluate(
    (actorId) => game.actors.get(actorId)!.items.getName("Health") != null,
    actorId,
  );
  if (!hasHealth) {
    await createOwnedItem(page, actorId, {
      name: "Health",
      type: "generalAbility",
    });
  }
  await updateAbility(page, actorId, "Health", { rating: 8, pool: 8 });
  return actorId;
}

test("NPCs can die below 0 Health, and each can be set not to", async ({
  page,
}) => {
  await setSettings(page, {
    useWoundStatusEffects: true,
    npcsDieBelowZero: true,
  });
  const npcId = await createHealthyNpc(page, "Ghoul");
  await updateAbility(page, npcId, "Health", { pool: 0 });
  await expect.poll(() => getStatuses(page, npcId)).toEqual(["hurt"]);
  await updateAbility(page, npcId, "Health", { pool: -3 });
  await expect.poll(() => getStatuses(page, npcId)).toEqual(["dead"]);

  // set by hand on the sheet: the status follows straight away
  const sheet = await openSheet(page, `Actor.${npcId}`);
  const rule = sheet.getByRole("combobox", { name: "Below 0 Health" });
  await expect(rule.locator("option:checked")).toHaveText(
    "World default (dies)",
  );
  await rule.selectOption({ label: "Hurt, then Seriously Wounded" });
  await expect.poll(() => getStatuses(page, npcId)).toEqual(["hurt"]);
  await rule.selectOption({ label: "Dies" });
  await expect.poll(() => getStatuses(page, npcId)).toEqual(["dead"]);

  // PCs keep the full rules
  const pcId = await createActor(page, { name: "Hero", type: "pc" });
  await updateAbility(page, pcId, "Health", { rating: 8, pool: 8 });
  await updateAbility(page, pcId, "Health", { pool: -3 });
  await expect.poll(() => getStatuses(page, pcId)).toEqual(["hurt"]);
});

test("with the rule off, only NPCs set to die below 0 Health do", async ({
  page,
}) => {
  await setSettings(page, {
    useWoundStatusEffects: true,
    npcsDieBelowZero: false,
  });
  const cultistId = await createHealthyNpc(page, "Cultist");
  const ghoulId = await createHealthyNpc(page, "Ghoul");
  await page.evaluate(async (ghoulId) => {
    await game.actors
      .get(ghoulId)!
      .update({ system: { belowZeroHealth: "dies" } });
  }, ghoulId);
  for (const id of [cultistId, ghoulId]) {
    await updateAbility(page, id, "Health", { pool: -3 });
  }
  await expect.poll(() => getStatuses(page, cultistId)).toEqual(["hurt"]);
  await expect.poll(() => getStatuses(page, ghoulId)).toEqual(["dead"]);
});
