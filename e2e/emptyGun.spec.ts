import type { Page } from "@playwright/test";

import { getTokenHealth, rifle, setUpFight } from "./fight.ts";
import {
  expect,
  forceDice,
  lastChatMessage,
  openSheet,
  setSettings,
  targetTokens,
  test,
} from "./foundry.ts";
import { goTo, openSystemSettings } from "./systemSettings.ts";

const revolver = {
  ...rifle,
  fireModes: "single",
  ammo: { min: 0, max: 6, value: 2 },
};

const getLoad = (page: Page, pcId: string, weaponId: string) =>
  page.evaluate(
    ({ pcId, weaponId }) => {
      const { ammo, loadState } = game.actors.get(pcId)!.items.get(weaponId)!
        .system as unknown as { ammo: { value: number }; loadState: string };
      return [ammo.value, loadState];
    },
    { pcId, weaponId },
  );

test.describe("guns which run out on a 1", () => {
  test.use({ canvas: true });

  test.afterEach(async ({ page }) => {
    // (the page is shared)
    await page.evaluate(() => {
      delete document.body.dataset["blocked"];
    });
  });

  test.beforeEach(async ({ page }) => {
    await setSettings(page, { useEmptyGuns: true });
  });

  test("a 1 finds the gun empty, after the first shot", async ({ page }) => {
    const {
      pcId,
      weaponId,
      npcTokenIds: [cultist],
    } = await setUpFight(page, { weapon: revolver });
    await targetTokens(page, [cultist]);
    await forceDice(page, 1);
    const sheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);
    const ammo = sheet.getByLabel("Ammo", { exact: true });
    await expect(ammo).toHaveValue("full");
    const spend = async (n: number) =>
      sheet
        .locator("label", { hasText: new RegExp(`^${n}$`) })
        .first()
        .click();
    const fire = sheet.getByRole("button", {
      name: "Fire Weapon at Cultist 1",
    });

    // the first shot can't find it empty
    await spend(3);
    await fire.click();
    const card = lastChatMessage(page);
    await expect(card.getByTestId("target-damage")).toHaveText("1");
    await expect(card.getByTestId("gun-found-empty")).toHaveCount(0);
    await expect(ammo).toHaveValue("used");

    // the second does, whatever they spend
    await spend(3);
    await fire.click();
    await expect(card.getByTestId("gun-found-empty")).toContainText("Empty!");
    await expect(card).toContainText("Miss");
    await expect(card.getByTestId("target-damage")).toHaveCount(0);
    await expect(ammo).toHaveValue("empty");
    await expect(sheet).toContainText("Out of ammo");
    await expect(fire).toBeDisabled();
    // the count's left alone, in case the rule is turned off
    expect(await getLoad(page, pcId, weaponId)).toEqual([2, "empty"]);

    await sheet.getByRole("button", { name: "Reload" }).click();
    await expect(ammo).toHaveValue("full");
    await expect(fire).toBeEnabled();
    expect(await getTokenHealth(page, cultist)).toBe(10);

    // anything but a 1 is an ordinary shot
    await ammo.selectOption("used");
    await forceDice(page, 4);
    await fire.click();
    await expect(card.getByTestId("target-damage")).toHaveText("4");
    await expect(ammo).toHaveValue("used");
  });

  test("full-auto empties it, and a 1 still jams it", async ({ page }) => {
    await setSettings(page, { useMarginAutofire: true });
    const {
      pcId,
      weaponId,
      npcTokenIds: [cultist],
    } = await setUpFight(page, {
      weapon: { ...rifle, loadState: "used", fullAutoPool: 2 },
    });
    await targetTokens(page, [cultist]);
    await forceDice(page, 1);
    const sheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);
    await sheet.locator("label", { hasText: /^Full-auto$/ }).click();
    await sheet.locator("label", { hasText: /^3$/ }).first().click();
    await sheet
      .getByRole("button", { name: "Fire Weapon at Cultist 1" })
      .click();
    const card = lastChatMessage(page);
    await expect(card).toContainText("The weapon has jammed on a 1.");
    await expect(card.getByTestId("target-damage")).toHaveText("1");
    await expect(card.getByTestId("gun-found-empty")).toHaveCount(0);
    await expect(sheet.getByLabel("Ammo", { exact: true })).toHaveValue(
      "empty",
    );
    expect(await getLoad(page, pcId, weaponId)).toEqual([30, "empty"]);
  });

  test("an attack which isn't made leaves it as it was", async ({ page }) => {
    const { pcId, weaponId } = await setUpFight(page, {
      weapon: { ...revolver, loadState: "used" },
    });
    await forceDice(page, 1);
    await page.evaluate(() => {
      Hooks.once("preCreateChatMessage", () => {
        document.body.dataset["blocked"] = "true";
        return false;
      });
    });
    const sheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);
    await sheet.getByRole("button", { name: "Fire Weapon" }).click();
    await expect(page.locator('body[data-blocked="true"]')).toHaveCount(1);
    await expect.poll(() => getLoad(page, pcId, weaponId)).toEqual([2, "used"]);
  });
});

test.describe("when something gets in the way of an attack", () => {
  test.use({ canvas: true });

  test.afterEach(async ({ page }) => {
    // (the page is shared)
    await page.evaluate(() => {
      delete document.body.dataset["blocked"];
    });
  });

  const setUp = async (page: Page) => {
    await setSettings(page, { useEmptyGuns: true });
    const { pcId, weaponId } = await setUpFight(page, {
      weapon: { ...revolver, loadState: "used" },
    });
    const sheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);
    await sheet.locator("label", { hasText: /^2$/ }).first().click();
    return {
      pcId,
      weaponId,
      fire: () => sheet.getByRole("button", { name: "Fire Weapon" }).click(),
      /** the points are given back, and there's no card */
      expectNoAttack: async () => {
        await expect(page.locator('body[data-blocked="true"]')).toHaveCount(1);
        await expect
          .poll(() =>
            page.evaluate(
              (pcId) => [
                game.actors.get(pcId)!.items.getName("Firearms")!.system
                  .pool as number,
                game.messages.size,
              ],
              pcId,
            ),
          )
          .toEqual([6, 0]);
      },
    };
  };

  test("the gun can't be changed", async ({ page }) => {
    const { pcId, weaponId, fire, expectNoAttack } = await setUp(page);
    await forceDice(page, 1);
    await page.evaluate((weaponId) => {
      const hook = Hooks.on("preUpdateItem", (item) => {
        if (item.id !== weaponId) return;
        Hooks.off("preUpdateItem", hook);
        document.body.dataset["blocked"] = "true";
        return false;
      });
    }, weaponId);
    await fire();
    await expectNoAttack();
    expect(await getLoad(page, pcId, weaponId)).toEqual([2, "used"]);
  });

  test("somebody else empties the gun first", async ({ page }) => {
    const { pcId, weaponId, fire, expectNoAttack } = await setUp(page);
    await forceDice(page, 4);
    await page.evaluate(
      ({ pcId, weaponId }) => {
        const weapon = game.actors.get(pcId)!.items.get(weaponId)!;
        // eslint-disable-next-line typescript/unbound-method
        const evaluate = Roll.prototype.evaluate;
        Roll.prototype.evaluate = async function (this: Roll, ...args) {
          Roll.prototype.evaluate = evaluate;
          await weapon.update({ system: { loadState: "empty" } } as never);
          document.body.dataset["blocked"] = "true";
          return evaluate.apply(this, args);
        } as typeof evaluate;
      },
      { pcId, weaponId },
    );
    await fire();
    await expectNoAttack();
    expect(await getLoad(page, pcId, weaponId)).toEqual([2, "empty"]);
  });

  test("the gun's reloaded before the attack fails", async ({ page }) => {
    const { pcId, weaponId, fire, expectNoAttack } = await setUp(page);
    await forceDice(page, 1);
    await page.evaluate(
      ({ pcId, weaponId }) => {
        const weapon = game.actors.get(pcId)!.items.get(weaponId)!;
        // eslint-disable-next-line typescript/unbound-method
        const toMessage = Roll.prototype.toMessage;
        Roll.prototype.toMessage = async function () {
          Roll.prototype.toMessage = toMessage;
          await weapon.update({ system: { loadState: "full" } } as never);
          document.body.dataset["blocked"] = "true";
          return undefined;
        } as unknown as typeof toMessage;
      },
      { pcId, weaponId },
    );
    await fire();
    await expectNoAttack();
    expect(await getLoad(page, pcId, weaponId)).toEqual([2, "full"]);
  });
});

test("a world picks whether guns run out on a 1", async ({ page }) => {
  await setSettings(page, { useEmptyGuns: false });
  const app = await openSystemSettings(page);
  await goTo(app, "Combat", "Combat options");
  await app.getByLabel("Do guns run out on a roll of 1").click();
  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();
  expect(
    await page.evaluate(
      () =>
        game.settings.get("investigator", "useEmptyGuns" as never) as unknown,
    ),
  ).toBe(true);
});
