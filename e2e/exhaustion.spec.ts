import type { Page } from "@playwright/test";

import {
  createActor,
  expect,
  lastChatMessage,
  openSheet,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";

async function isExhausted(page: Page, actorId: string) {
  return page.evaluate(
    (actorId) => game.actors.get(actorId)!.statuses.has("exhausted"),
    actorId,
  );
}

async function setExhausted(page: Page, actorId: string, active: boolean) {
  await page.evaluate(
    async ({ actorId, active }) => {
      await game.actors
        .get(actorId)!
        .toggleStatusEffect("exhausted", { active });
    },
    { actorId, active },
  );
}

async function getPool(page: Page, actorId: string, abilityName: string) {
  return page.evaluate(
    ({ actorId, abilityName }) =>
      (
        game.actors.get(actorId)!.items.getName(abilityName)!
          .system as unknown as { pool: number }
      ).pool,
    { actorId, abilityName },
  );
}

async function openAbilitySheet(page: Page, actorId: string, name: string) {
  const id = await page.evaluate(
    ({ actorId, name }) => game.actors.get(actorId)!.items.getName(name)!.id,
    { actorId, name },
  );
  return openSheet(page, `Actor.${actorId}.Item.${id}`);
}

test("an ability which exhausts its owner at 0 makes them Exhausted", async ({
  page,
}) => {
  const actorId = await createActor(page, { name: "Drained", type: "pc" });
  await updateAbility(page, actorId, "Athletics", {
    rating: 3,
    pool: 3,
    exhaustsAtZero: true,
  });

  // not with the rule off
  await setSettings(page, { useExhaustion: false });
  await updateAbility(page, actorId, "Athletics", { pool: 0 });
  // give the handler a chance to (wrongly) act
  await page.waitForTimeout(250);
  expect(await isExhausted(page, actorId)).toBe(false);

  await setSettings(page, { useExhaustion: true });
  await updateAbility(page, actorId, "Athletics", { pool: 2 });
  expect(await isExhausted(page, actorId)).toBe(false);
  await updateAbility(page, actorId, "Athletics", { pool: 0 });
  await expect.poll(() => isExhausted(page, actorId)).toBe(true);

  // going back up doesn't take it away
  await updateAbility(page, actorId, "Athletics", { pool: 2 });
  await page.waitForTimeout(250);
  expect(await isExhausted(page, actorId)).toBe(true);
});

test("an Exhausted character's General tests are at +1 Difficulty", async ({
  page,
}) => {
  await setSettings(page, { useExhaustion: true });
  const actorId = await createActor(page, { name: "Weary", type: "pc" });
  await updateAbility(page, actorId, "Athletics", { rating: 6, pool: 6 });
  await setExhausted(page, actorId, true);

  const athletics = await openAbilitySheet(page, actorId, "Athletics");
  await athletics.getByRole("button", { name: "Test", exact: true }).click();
  await expect(
    lastChatMessage(page).getByTestId("difficulty-modifier"),
  ).toHaveText("Exhausted +1");
});

test("the 24h refresh gives an Exhausted character half their General points back, and clears it", async ({
  page,
}) => {
  await setSettings(page, { useExhaustion: true });
  const actorId = await createActor(page, { name: "Sleepy", type: "pc" });
  await updateAbility(page, actorId, "Athletics", {
    rating: 6,
    pool: 1,
    refreshesDaily: true,
  });
  await setExhausted(page, actorId, true);

  await page.evaluate(async (actorId) => {
    const system = game.actors.get(actorId)!.system as unknown as {
      refresh24h: () => Promise<void>;
    };
    await system.refresh24h();
  }, actorId);
  // 5 spent: 3 back, rounded up
  await expect.poll(() => getPool(page, actorId, "Athletics")).toBe(4);
  await expect.poll(() => isExhausted(page, actorId)).toBe(false);

  // rested, the next refresh is in full
  await page.evaluate(async (actorId) => {
    const system = game.actors.get(actorId)!.system as unknown as {
      refresh24h: () => Promise<void>;
    };
    await system.refresh24h();
  }, actorId);
  await expect.poll(() => getPool(page, actorId, "Athletics")).toBe(6);
});

test("an Exhausted character's own ability refresh gives half back, and leaves them Exhausted", async ({
  page,
}) => {
  await setSettings(page, { useExhaustion: true });
  const actorId = await createActor(page, { name: "Haven", type: "pc" });
  await updateAbility(page, actorId, "Athletics", { rating: 6, pool: 1 });
  await setExhausted(page, actorId, true);

  await page.evaluate(async (actorId) => {
    const system = game.actors.get(actorId)!.items.getName("Athletics")!
      .system as unknown as { refreshPool: () => Promise<void> };
    await system.refreshPool();
  }, actorId);
  await expect.poll(() => getPool(page, actorId, "Athletics")).toBe(4);
  expect(await isExhausted(page, actorId)).toBe(true);
});

test("spending the last points of an ability which exhausts its owner warns first", async ({
  page,
}) => {
  await setSettings(page, { useExhaustion: true });
  const actorId = await createActor(page, { name: "Psychic", type: "pc" });
  await updateAbility(page, actorId, "Athletics", {
    rating: 3,
    pool: 3,
    exhaustsAtZero: true,
  });
  const warning = "Spending the last points will leave Psychic Exhausted.";

  const athletics = await openAbilitySheet(page, actorId, "Athletics");
  await athletics.locator("label", { hasText: /^2$/ }).click();
  await expect(athletics.getByText(warning)).toHaveCount(0);
  await athletics.locator("label", { hasText: /^3$/ }).click();
  await expect(athletics.getByText(warning)).toBeVisible();

  // a Boosted simple spend gives a point back, so only a test would
  await setSettings(page, { useBoost: true });
  await updateAbility(page, actorId, "Athletics", { boost: true });
  await expect(
    athletics.getByText(
      "Testing with the last points will leave Psychic Exhausted.",
    ),
  ).toBeVisible();
  await expect(athletics.getByText(warning)).toHaveCount(0);

  // not when they already are: then it only says what that does
  await setExhausted(page, actorId, true);
  await expect(athletics.getByRole("status")).toHaveText([
    "Difficulty +1 (Exhausted)",
  ]);
});

test("the character sheet shows the Exhausted status as a badge, which removes it, but not wound statuses", async ({
  page,
}) => {
  const actorId = await createActor(page, { name: "Sleepless", type: "pc" });
  const sheet = await openSheet(page, `Actor.${actorId}`);
  const badges = sheet.getByTestId("effect-badge");
  await expect(badges).toHaveCount(0);

  await setExhausted(page, actorId, true);
  await expect(badges).toHaveText(["Exhausted"]);

  // not the wound statuses: Health shows those
  await page.evaluate(async (actorId) => {
    const actor = game.actors.get(actorId)!;
    for (const id of ["hurt", "seriouslyWounded", "dead"]) {
      await actor.toggleStatusEffect(id, { active: true });
    }
  }, actorId);
  await expect(badges).toHaveText(["Exhausted"]);

  // clicking it offers to remove it; cancelling leaves it
  const dialog = page.locator(".application.dialog");
  await badges.click();
  await expect(dialog).toContainText("Remove Exhausted from Sleepless?");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
  expect(await isExhausted(page, actorId)).toBe(true);

  await badges.click();
  await dialog.getByRole("button", { name: "Remove", exact: true }).click();
  await expect.poll(() => isExhausted(page, actorId)).toBe(false);
  await expect(badges).toHaveCount(0);
});
