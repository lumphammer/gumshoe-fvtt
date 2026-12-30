import type { Page } from "@playwright/test";

import { pistol, setUpFight } from "./fight.ts";
import {
  createActor,
  createOwnedItem,
  expect,
  forceDice,
  openSheet,
  setSettings,
  targetTokens,
  test,
  updateAbility,
} from "./foundry.ts";
import { goTo, openSystemSettings } from "./systemSettings.ts";

const handgun = { ...pistol, isPistol: true };

const getPool = (page: Page, pcId: string) =>
  page.evaluate(
    (pcId) =>
      game.actors.get(pcId)!.items.getName("Firearms")!.system.pool as number,
    pcId,
  );

/** Someone with a pistol in each hand, and the first one's sheet open */
async function setUp(page: Page, second: object = {}) {
  await setSettings(page, { useTwoPistols: true });
  const fight = await setUpFight(page, { weapon: handgun, cultists: 2 });
  const secondId = await createOwnedItem(page, fight.pcId, {
    name: "Left hand",
    type: "weapon",
    system: { ...handgun, ...second },
  });
  return { ...fight, secondId };
}

const openWeapon = (page: Page, pcId: string, weaponId: string) =>
  openSheet(page, `Actor.${pcId}.Item.${weaponId}`);

test.describe("firing two pistols", () => {
  test.use({ canvas: true });

  test.afterEach(async ({ page }) => {
    // (the page is shared)
    await page.evaluate(() => {
      delete document.body.dataset["blocked"];
    });
  });

  test("at two targets, one of them's harder to hit", async ({ page }) => {
    const { pcId, weaponId, npcTokenIds } = await setUp(page);
    await targetTokens(page, npcTokenIds);
    await forceDice(page, 3);
    const sheet = await openWeapon(page, pcId, weaponId);
    await sheet.getByLabel("Second pistol").selectOption({ index: 1 });
    // the second target, unless they say otherwise
    const harder = sheet.getByLabel("+2 Hit Threshold for");
    await expect(harder).toHaveValue("second");
    // the first's spend is the first row of numbers, and the second's the next
    const pick = (n: number, row: number) =>
      sheet
        .locator("label", { hasText: new RegExp(`^${n}$`) })
        .nth(row)
        .click();
    await pick(1, 0);
    await pick(1, 1);
    // 6 points, less the second pistol's and the first's spend
    await expect(sheet.getByRole("radio", { name: "5" }).last()).toBeDisabled();
    await expect(sheet.getByRole("radio", { name: "4" }).last()).toBeEnabled();
    await sheet
      .getByRole("button", { name: "Fire at Cultist 1 and Cultist 2" })
      .click();

    const cards = page.locator("#chat .chat-message");
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0)).toContainText("Cultist 1");
    await expect(cards.nth(0).getByTestId("target-damage")).toHaveText("3");
    await expect(cards.nth(0).getByTestId("two-pistols")).toHaveCount(0);
    await expect(cards.nth(1)).toContainText("Cultist 2");
    await expect(cards.nth(1)).toContainText("Miss");
    await expect(cards.nth(1).getByTestId("two-pistols")).toHaveText(
      "Two pistols: 1 spent to fire both, Hit Threshold +2",
    );
    expect(await getPool(page, pcId)).toBe(3);

    // or the first
    await harder.selectOption("first");
    await sheet
      .getByRole("button", { name: "Fire at Cultist 1 and Cultist 2" })
      .click();
    await expect(cards).toHaveCount(4);
    await expect(cards.nth(2)).toContainText("Miss");
    await expect(cards.nth(3).getByTestId("target-damage")).toHaveText("3");
    expect(await getPool(page, pcId)).toBe(2);
  });

  test("both can be at one target, each with its own ammo", async ({
    page,
  }) => {
    const { pcId, weaponId, npcTokenIds } = await setUp(page, {
      usesAmmo: true,
      ammo: { min: 0, max: 6, value: 1 },
    });
    await targetTokens(page, npcTokenIds.slice(0, 1));
    await forceDice(page, 3);
    const sheet = await openWeapon(page, pcId, weaponId);
    await sheet.getByLabel("Second pistol").selectOption({ index: 1 });
    await expect(sheet.getByLabel("+2 Hit Threshold for")).toHaveCount(0);
    const fire = sheet.getByRole("button", {
      name: "Fire both pistols at Cultist 1",
    });
    await fire.click();
    const cards = page.locator("#chat .chat-message");
    await expect(cards).toHaveCount(2);
    await expect(page.getByTestId("target-damage")).toHaveText(["3", "3"]);
    // now the second one needs reloading, which can be done from here
    await expect(sheet).toContainText("Left hand: Out of ammo");
    await expect(fire).toBeDisabled();
    await sheet.getByRole("button", { name: "Reload" }).click();
    await expect(fire).toBeEnabled();
  });

  test("the second one's point comes back if it can't be fired", async ({
    page,
  }) => {
    const { pcId, weaponId, npcTokenIds } = await setUp(page);
    await targetTokens(page, npcTokenIds.slice(0, 1));
    await createOwnedItem(page, pcId, {
      name: "Duelling",
      type: "dedicatedPool",
      system: { rating: 2, pool: 2, abilities: ["Firearms"] },
    });
    const sheet = await openWeapon(page, pcId, weaponId);
    await sheet.getByLabel("Second pistol").selectOption({ index: 1 });
    // the first takes a point from the pool (the second row), and the second
    // its point from the ability
    await sheet.locator("label", { hasText: /^1$/ }).nth(1).click();
    await page.evaluate(() => {
      const hook = Hooks.on("preCreateChatMessage", () => {
        if (game.messages.size === 0) return;
        Hooks.off("preCreateChatMessage", hook);
        document.body.dataset["blocked"] = "true";
        return false;
      });
    });
    await sheet.getByRole("button", { name: "Fire both pistols" }).click();
    await expect(page.locator('body[data-blocked="true"]')).toHaveCount(1);
    await expect.poll(() => getPool(page, pcId)).toBe(6);
    const cards = page.locator("#chat .chat-message");
    await expect(cards).toHaveCount(1);
    await expect(cards.getByTestId("pool-draw")).toHaveText("Duelling: 1");
  });

  test("the second one isn't fired if its point can't be taken", async ({
    page,
  }) => {
    const { pcId, weaponId } = await setUp(page);
    const sheet = await openWeapon(page, pcId, weaponId);
    await sheet.getByLabel("Second pistol").selectOption({ index: 1 });
    await page.evaluate(() => {
      const hook = Hooks.on("preUpdateItem", (item) => {
        if (item.name !== "Firearms") return;
        Hooks.off("preUpdateItem", hook);
        document.body.dataset["blocked"] = "true";
        return false;
      });
    });
    // (the first one's free)
    await sheet.getByRole("button", { name: "Fire both pistols" }).click();
    await expect(page.locator('body[data-blocked="true"]')).toHaveCount(1);
    expect(await getPool(page, pcId)).toBe(6);
    await expect(page.locator("#chat .chat-message")).toHaveCount(1);
  });

  test("they can't be fired from both sheets at once", async ({ page }) => {
    const { pcId, weaponId, secondId } = await setUp(page);
    const sheets = [
      await openWeapon(page, pcId, weaponId),
      await openWeapon(page, pcId, secondId),
    ];
    for (const sheet of sheets) {
      await sheet.getByLabel("Second pistol").selectOption({ index: 1 });
    }
    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll("button")).filter(
        (button) => button.textContent === "Fire both pistols",
      );
      document.body.dataset["blocked"] = String(buttons.length);
      for (const button of buttons) button.click();
    });
    await expect(page.locator('body[data-blocked="2"]')).toHaveCount(1);
    await expect(page.locator("#chat .chat-message")).toHaveCount(2);
    expect(await getPool(page, pcId)).toBe(5);
    // and they can again, once that's done
    await sheets[1].getByRole("button", { name: "Fire both pistols" }).click();
    await expect(page.locator("#chat .chat-message")).toHaveCount(4);
    expect(await getPool(page, pcId)).toBe(4);
  });

  test("it takes a rating of 5, and pistols", async ({ page }) => {
    const { pcId, weaponId, secondId } = await setUp(page);
    const sheet = await openWeapon(page, pcId, weaponId);
    const second = sheet.getByLabel("Second pistol");
    await expect(second).toBeVisible();
    await updateAbility(page, pcId, "Firearms", { rating: 4, pool: 4 });
    await expect(second).toHaveCount(0);
    await updateAbility(page, pcId, "Firearms", { rating: 5, pool: 0 });
    await expect(second).toBeVisible();
    // and a point
    await second.selectOption({ index: 1 });
    await expect(sheet).toContainText("There aren't enough points");
    await page.evaluate(
      async ({ pcId, secondId }) => {
        const weapon = game.actors.get(pcId)!.items.get(secondId)!;
        await weapon.update({ system: { isPistol: false } });
      },
      { pcId, secondId },
    );
    await expect(second).toHaveCount(0);
  });
});

test("a world picks whether two pistols can be fired, and a weapon whether it's one", async ({
  page,
}) => {
  await setSettings(page, { useTwoPistols: false });
  const app = await openSystemSettings(page);
  await goTo(app, "Combat", "Combat options");
  await app.getByLabel("Can two pistols be fired at once?").click();
  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();
  const pcId = await createActor(page, { name: "Pistol owner", type: "pc" });
  const weaponId = await createOwnedItem(page, pcId, {
    name: "Unmarked pistol",
    type: "weapon",
    system: pistol,
  });
  const sheet = await openWeapon(page, pcId, weaponId);
  await sheet
    .locator('.window-header [data-action="toggleSheetSettings"]')
    .click();
  await sheet.getByLabel("Pistol?").click();
  await expect
    .poll(() =>
      page.evaluate(
        ({ pcId, weaponId }) =>
          (
            game.actors.get(pcId)!.items.get(weaponId)!.system as unknown as {
              isPistol: boolean;
            }
          ).isPistol,
        { pcId, weaponId },
      ),
    )
    .toBe(true);
});
