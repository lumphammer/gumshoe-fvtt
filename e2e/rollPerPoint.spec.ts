import { getPool, openAbilitySheet, setUpPlayerTest } from "./abilityTests.ts";
import { knife, setUpFight } from "./fight.ts";
import {
  createActor,
  expect,
  forceDice,
  lastChatMessage,
  openSheet,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";

// Abilities where each point spent adds more than 1, like Trail of Cthulhu
// 2e's Fleeing (PG p. 61)

test.beforeEach(async ({ page }) => {
  await setSettings(page, {
    defaultTestDifficulty: 4,
    hideTestDifficulty: false,
  });
});

test("each point adds 2 to a test, but only costs 1", async ({ page }) => {
  const actorId = await createActor(page, { name: "Runner", type: "pc" });
  await updateAbility(page, actorId, "Athletics", { rating: 8, pool: 8 });
  const sheet = await openAbilitySheet(page, actorId, "Athletics");
  await expect(
    sheet.getByRole("button", { name: "Test", exact: true }),
  ).toBeVisible();
  // nothing to say about the usual 1
  await expect(sheet.getByTestId("roll-per-point")).toHaveCount(0);
  await updateAbility(page, actorId, "Athletics", { rollPerPoint: 2 });
  await expect(sheet.getByTestId("roll-per-point")).toHaveText("+2 per point");

  await forceDice(page, 1);
  await sheet.getByRole("radiogroup").first().getByText("3").click();
  await sheet.getByRole("button", { name: "Test", exact: true }).click();
  const card = lastChatMessage(page);
  await expect(card.locator(".dice-total")).toHaveText("7");
  await expect(card.getByTestId("test-spend")).toHaveText(
    "Spent 3 (+2 per point)",
  );
  expect(await getPool(page, actorId)).toBe(5);

  // with nothing spent, there's nothing to explain
  await sheet.getByRole("button", { name: "Test", exact: true }).click();
  await expect(card.locator(".dice-total")).toHaveText("1");
  await expect(card.getByTestId("test-spend")).toHaveCount(0);
});

test("points from another pool still add 1 each", async ({ page }) => {
  const actorId = await createActor(page, { name: "Medium", type: "pc" });
  await updateAbility(page, actorId, "Scuffling", { rating: 8, pool: 8 });
  await updateAbility(page, actorId, "Athletics", {
    rating: 8,
    pool: 8,
    rollPerPoint: 2,
    poweredBy: "Scuffling",
  });
  const sheet = await openAbilitySheet(page, actorId, "Athletics");
  await forceDice(page, 1);
  await sheet.getByRole("radiogroup").nth(0).getByText("2").click();
  await sheet.getByRole("radiogroup").nth(1).getByText("1").click();
  await sheet.getByRole("button", { name: "Test", exact: true }).click();
  // 1, 2 points at +2 each, and 1 from Scuffling
  await expect(lastChatMessage(page).locator(".dice-total")).toHaveText("6");
  expect(await getPool(page, actorId)).toBe(6);
});

test("the GM sees it when asked for a Difficulty, and withdrawing gives back what was spent", async ({
  page,
  joinAs,
}) => {
  await setSettings(page, { defaultTestDifficulty: null });
  const { actorId, player, sheet } = await setUpPlayerTest(
    page,
    joinAs,
    "Bolter",
  );
  await updateAbility(page, actorId, "Athletics", { rollPerPoint: 2 });
  await sheet.getByRole("radiogroup").first().getByText("3").click();
  await sheet.getByRole("button", { name: "Test", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "Athletics 3 (+2 per point)",
  );
  const card = lastChatMessage(player);
  await expect(card.getByTestId("test-spend")).toHaveText(
    "Spent 3 (+2 per point)",
  );
  await expect.poll(() => getPool(page, actorId)).toBe(1);
  await card.getByRole("button", { name: "Cancel test" }).click();
  await expect.poll(() => getPool(page, actorId)).toBe(4);
});

test("it's set on the ability's sheet", async ({ page }) => {
  const actorId = await createActor(page, { name: "Sprinter", type: "pc" });
  await updateAbility(page, actorId, "Athletics", { rating: 8, pool: 8 });
  const sheet = await openAbilitySheet(page, actorId, "Athletics");
  await sheet
    .locator('.window-header [data-action="toggleSheetSettings"]')
    .click();
  await sheet.getByLabel("Each point spent adds").fill("2");
  await expect
    .poll(() =>
      page.evaluate(
        (actorId) =>
          (
            game.actors.get(actorId)!.items.getName("Athletics")!
              .system as unknown as { rollPerPoint: number }
          ).rollPerPoint,
        actorId,
      ),
    )
    .toBe(2);
});

test.describe("attacking", () => {
  test.use({ canvas: true });

  test("it counts for the hit roll too", async ({ page }) => {
    const { pcId, weaponId } = await setUpFight(page, { weapon: knife });
    await updateAbility(page, pcId, "Scuffling", {
      rating: 8,
      pool: 8,
      rollPerPoint: 2,
    });
    const sheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);
    await expect(sheet.getByTestId("roll-per-point")).toHaveText(
      "+2 per point",
    );
    await forceDice(page, 3);
    await sheet.getByRole("radiogroup").first().getByText("2").click();
    await sheet.getByRole("button", { name: /^Attack with/ }).click();
    const card = lastChatMessage(page);
    await expect(card.locator(".dice-total").first()).toHaveText("7");
    const pool = await page.evaluate(
      (pcId) =>
        (
          game.actors.get(pcId)!.items.getName("Scuffling")!
            .system as unknown as { pool: number }
        ).pool,
      pcId,
    );
    expect(pool).toBe(6);
  });
});
