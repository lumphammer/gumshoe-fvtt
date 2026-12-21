import type { Locator, Page } from "@playwright/test";

import { getPool, openAbilitySheet, setUpPlayerTest } from "./abilityTests.ts";
import { knife, setUpFight } from "./fight.ts";
import {
  createActor,
  expect,
  lastChatMessage,
  openSheet,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";

// Mastery: with a rating of 8+, a point buys an extra die, and the higher one
// counts (Trail of Cthulhu 2e, PG p. 85)

/** The dice rolled from now on, in order, over and over */
async function forceDiceInTurn(page: Page, faces: number[]) {
  await page.evaluate((faces) => {
    let i = 0;
    CONFIG.Dice.randomUniform = () => (6.5 - faces[i++ % faces.length]) / 6;
  }, faces);
}

const extraDie = (sheet: Locator) => sheet.getByLabel("Extra die");

/** Tick the box (the real input is hidden behind its label) */
const buyExtraDie = (sheet: Locator) =>
  sheet.getByText("Extra die", { exact: true }).click();

const pickSpend = (sheet: Locator, spend: string) =>
  sheet.getByRole("radiogroup").first().getByText(spend).click();

test.beforeEach(async ({ page }) => {
  await setSettings(page, {
    useMastery: true,
    defaultTestDifficulty: 4,
    hideTestDifficulty: false,
  });
});

test.afterEach(async ({ page }) => {
  await setSettings(page, { useMastery: false });
});

test("an extra die costs a point, and the higher die counts", async ({
  page,
}) => {
  const actorId = await createActor(page, { name: "Malone", type: "pc" });
  await updateAbility(page, actorId, "Athletics", { rating: 9, pool: 9 });
  const sheet = await openAbilitySheet(page, actorId, "Athletics");

  // Detective Malone's example: a 1 and a 3, +1, is 4
  await forceDiceInTurn(page, [1, 3]);
  await pickSpend(sheet, "1");
  await buyExtraDie(sheet);
  await sheet.getByRole("button", { name: "Test", exact: true }).click();
  const card = lastChatMessage(page);
  await expect(card.getByTestId("extra-die-spend")).toHaveText(
    "1 spent on an extra die",
  );
  await expect(card.locator(".dice-total")).toHaveText("4");
  await expect(card.getByTestId("dropped-die")).toHaveText("1");
  // the 1 isn't what was rolled, so it's not a failed 1 or anything else
  await expect(card.getByTestId("test-outcome")).toHaveText(/^Success/);
  expect(await getPool(page, actorId)).toBe(7);

  // it was only for that test
  await expect(extraDie(sheet)).not.toBeChecked();
  await sheet.getByRole("button", { name: "Test", exact: true }).click();
  await expect(card.getByTestId("extra-die-spend")).toHaveCount(0);
  expect(await getPool(page, actorId)).toBe(7);
});

test("it needs a rating of 8, a point left, and the rule; never for Stability or NPCs", async ({
  page,
}) => {
  const actorId = await createActor(page, { name: "Novice", type: "pc" });
  await updateAbility(page, actorId, "Athletics", { rating: 7, pool: 7 });
  await updateAbility(page, actorId, "Stability", { rating: 10, pool: 10 });
  const npcId = await createActor(page, { name: "Brute", type: "npc" });
  await updateAbility(page, npcId, "Athletics", { rating: 12, pool: 12 });

  for (const [id, name] of [
    [actorId, "Stability"],
    [npcId, "Athletics"],
  ]) {
    const other = await openAbilitySheet(page, id, name);
    await expect(
      other.getByRole("button", { name: "Test", exact: true }),
    ).toBeVisible();
    await expect(extraDie(other)).toHaveCount(0);
  }

  const sheet = await openAbilitySheet(page, actorId, "Athletics");
  await expect(
    sheet.getByRole("button", { name: "Test", exact: true }),
  ).toBeVisible();
  await expect(extraDie(sheet)).toHaveCount(0);
  await updateAbility(page, actorId, "Athletics", { rating: 8, pool: 2 });
  await expect(extraDie(sheet)).toBeEnabled();

  // it comes out of what's left to spend
  await pickSpend(sheet, "2");
  await buyExtraDie(sheet);
  await expect(sheet.getByRole("radio", { name: "1" })).toBeChecked();
  await expect(sheet.getByRole("radio", { name: "2" })).toBeDisabled();

  await updateAbility(page, actorId, "Athletics", { pool: 0 });
  await expect(extraDie(sheet)).toBeDisabled();
  await expect(sheet.getByRole("radio", { name: "0" })).toBeChecked();
  await setSettings(page, { useMastery: false });
  await expect(extraDie(sheet)).toHaveCount(0);
});

test("withdrawing a test gives the point back too", async ({
  page,
  joinAs,
}) => {
  await setSettings(page, { defaultTestDifficulty: null });
  const { actorId, player, sheet } = await setUpPlayerTest(
    page,
    joinAs,
    "Waverer",
  );
  await updateAbility(page, actorId, "Athletics", { rating: 8, pool: 8 });
  await buyExtraDie(sheet);
  await pickSpend(sheet, "2");
  await sheet.getByRole("button", { name: "Test", exact: true }).click();
  const card = lastChatMessage(player);
  await expect(card.getByTestId("extra-die-spend")).toBeVisible();
  await expect.poll(() => getPool(page, actorId)).toBe(5);
  await card.getByRole("button", { name: "Cancel test" }).click();
  await expect(card.getByTestId("test-cancelled")).toBeVisible();
  await expect.poll(() => getPool(page, actorId)).toBe(8);
});

test.describe("attacking", () => {
  test.use({ canvas: true });

  test("an extra die can be bought for the hit roll", async ({ page }) => {
    const { pcId, weaponId } = await setUpFight(page, { weapon: knife });
    await updateAbility(page, pcId, "Scuffling", { rating: 8, pool: 8 });
    const sheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);

    // two dice for the hit, then one for the damage
    await forceDiceInTurn(page, [1, 6, 3]);
    await buyExtraDie(sheet);
    await pickSpend(sheet, "2");
    await sheet.getByRole("button", { name: /^Attack with/ }).click();
    const card = lastChatMessage(page);
    await expect(card.getByTestId("extra-die-spend")).toBeVisible();
    await expect(card.locator(".dice-total")).toHaveText(["8", "3"]);
    await expect(card.getByTestId("dropped-die")).toHaveText(["1"]);
    const { hitDie, pool } = await page.evaluate((pcId) => {
      const system = game.messages.contents.at(-1)!.system as unknown as {
        hitDie: number;
      };
      const ability = game.actors.get(pcId)!.items.getName("Scuffling")!
        .system as unknown as { pool: number };
      return { hitDie: system.hitDie, pool: ability.pool };
    }, pcId);
    expect(hitDie).toBe(6);
    expect(pool).toBe(5);
    await expect(extraDie(sheet)).not.toBeChecked();
  });

  test("an attack whose card can't be made gives its points back", async ({
    page,
    pageErrors,
  }) => {
    const { pcId, weaponId } = await setUpFight(page, { weapon: knife });
    await updateAbility(page, pcId, "Scuffling", { rating: 8, pool: 8 });
    const sheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);
    await page.evaluate(() => {
      // just this once
      const rolls = Roll.prototype;
      const original = Object.getOwnPropertyDescriptor(rolls, "toMessage")!;
      rolls.toMessage = () => {
        Object.defineProperty(rolls, "toMessage", original);
        return Promise.reject(new Error("no card today"));
      };
    });
    await buyExtraDie(sheet);
    await pickSpend(sheet, "2");
    await sheet.getByRole("button", { name: /^Attack with/ }).click();
    const getScuffling = () =>
      page.evaluate(
        (pcId) =>
          (
            game.actors.get(pcId)!.items.getName("Scuffling")!
              .system as unknown as { pool: number }
          ).pool,
        pcId,
      );
    await expect(extraDie(sheet)).toBeChecked();
    await expect.poll(getScuffling).toBe(8);
    await expect.poll(() => pageErrors.join()).toContain("no card today");
    pageErrors.length = 0;
  });
});
