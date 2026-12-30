import type { Locator, Page } from "@playwright/test";

import { pistol, setUpFight } from "./fight.ts";
import {
  abilityRow,
  createActor,
  createOwnedItem,
  createPlayer,
  expect,
  forceDice,
  giveOwnership,
  lastChatMessage,
  openSheet,
  setSettings,
  targetTokens,
  test,
  updateAbility,
} from "./foundry.ts";
import { stabilityRulesOn } from "./stabilitySettings.ts";

// Dedicated pools: extra points for some abilities, on some subject, which
// don't refresh (Trail of Cthulhu 2e, PG p. 81)

const investigative = "Accounting";

async function createScholar(page: Page, name: string) {
  const actorId = await createActor(page, { name, type: "pc" });
  await updateAbility(page, actorId, "Athletics", { rating: 4, pool: 4 });
  await updateAbility(page, actorId, investigative, { rating: 2, pool: 2 });
  return actorId;
}

const createPool = (
  page: Page,
  actorId: string,
  name: string,
  system: Record<string, unknown>,
) =>
  createOwnedItem(page, actorId, {
    name,
    type: "dedicatedPool",
    system: { rating: 3, pool: 3, ...system },
  });

/** Each of these items' pools, by name; null for one that's gone */
const getPools = (page: Page, actorId: string, names: string[]) =>
  page.evaluate(
    ({ actorId, names }) =>
      Object.fromEntries(
        names.map((name) => [
          name,
          (
            game.actors.get(actorId)!.items.getName(name)?.system as unknown as
              | { pool: number }
              | undefined
          )?.pool ?? null,
        ]),
      ),
    { actorId, names },
  );

async function openOwnedSheet(page: Page, actorId: string, name: string) {
  const id = await page.evaluate(
    ({ actorId, name }) => game.actors.get(actorId)!.items.getName(name)!.id,
    { actorId, name },
  );
  return openSheet(page, `Actor.${actorId}.Item.${id}`);
}

/** The buttons in the row with this label, on an ability's sheet */
const spendRow = (sheet: Locator, name: string) =>
  sheet
    .locator("label", { hasText: new RegExp(`^${name}$`) })
    .locator("xpath=following-sibling::div[1]");

const pick = (sheet: Locator, name: string, points: number) =>
  spendRow(sheet, name).getByText(String(points), { exact: true }).click();

test("a test can mix an ability's points with a dedicated pool's", async ({
  page,
}) => {
  const actorId = await createScholar(page, "Pooled Runner");
  await createPool(page, actorId, "Kingsport", { abilities: ["Athletics"] });
  await createPool(page, actorId, "Arkham", { abilities: ["Driving"] });
  await updateAbility(page, actorId, "Athletics", { rollPerPoint: 2 });
  const sheet = await openOwnedSheet(page, actorId, "Athletics");
  await expect(sheet.getByTestId("extra-points-badge")).toHaveText(
    "+3 extra points",
  );
  await expect(sheet.locator("label", { hasText: "Arkham" })).toHaveCount(0);
  await expect(
    spendRow(sheet, "Kingsport").getByRole("radio", { name: "4" }),
  ).toBeDisabled();

  await sheet
    .locator("label", { hasText: /^Athletics/ })
    .locator("xpath=following-sibling::div[1]")
    .getByText("1", { exact: true })
    .click();
  await pick(sheet, "Kingsport", 2);
  await forceDice(page, 6);
  await sheet.getByRole("button", { name: "Test", exact: true }).click();
  const card = lastChatMessage(page);
  await expect(card.getByTestId("pool-draw")).toHaveText(
    "Kingsport: 2 (+2 per point)",
  );
  // 6, and 2 for each of 3 points
  await expect(card.locator(".dice-total")).toHaveText("12");
  await expect
    .poll(() => getPools(page, actorId, ["Athletics", "Kingsport", "Arkham"]))
    .toEqual({ Athletics: 3, Kingsport: 1, Arkham: 3 });
  await expect(sheet.getByTestId("extra-points-badge")).toHaveText(
    "+1 extra point",
  );
});

test("an Investigative spend can come from pools, its own points or both", async ({
  page,
}) => {
  const actorId = await createScholar(page, "Pooled Clerk");
  await createPool(page, actorId, "Ledgers", { abilities: [investigative] });
  await createPool(page, actorId, "Library", { anyInvestigative: true });
  const sheet = await openOwnedSheet(page, actorId, investigative);
  // only the ones which name it are worth marking
  await expect(sheet.getByTestId("extra-points-badge")).toHaveText(
    "+3 extra points",
  );
  const spend = sheet.getByRole("button", { name: "Spend", exact: true });
  await expect(spend).toBeDisabled();
  await pick(sheet, "Ledgers", 1);
  await spend.click();
  const card = lastChatMessage(page);
  await expect(card.getByTestId("pool-draw")).toHaveText("Ledgers: 1");
  await expect(card.locator(".dice-total")).toHaveText("1");
  await expect
    .poll(() => getPools(page, actorId, [investigative, "Ledgers", "Library"]))
    .toEqual({ [investigative]: 2, Ledgers: 2, Library: 3 });

  await pick(sheet, investigative, 1);
  await pick(sheet, "Ledgers", 2);
  await pick(sheet, "Library", 3);
  await spend.click();
  await expect(lastChatMessage(page).getByTestId("pool-draw")).toHaveText([
    "Ledgers: 2",
    "Library: 3",
  ]);
  await expect(lastChatMessage(page).locator(".dice-total")).toHaveText("6");
  await expect
    .poll(() => getPools(page, actorId, [investigative, "Ledgers", "Library"]))
    .toEqual({ [investigative]: 1, Ledgers: 0, Library: 0 });
  // used up, so no longer offered
  await expect(sheet.locator("label", { hasText: "Ledgers" })).toHaveCount(0);
  await expect(sheet.getByTestId("extra-points-badge")).toHaveCount(0);
});

test("two spends at once can't take the same points from a pool", async ({
  page,
}) => {
  const actorId = await createScholar(page, "Pooled Twice");
  const poolId = await createPool(page, actorId, "Ledgers", {
    abilities: [investigative],
  });
  const spent = await page.evaluate(
    async ({ actorId, poolId, investigative }) => {
      const { items } = game.actors.get(actorId)!;
      const ability = items.getName(investigative)!.system as unknown as {
        spendAbility: (spend: number, pools: object[]) => Promise<boolean>;
      };
      const pools = [{ id: poolId, name: "Ledgers", spend: 2 }];
      return Promise.all([
        ability.spendAbility(1, pools),
        ability.spendAbility(1, pools),
      ]);
    },
    { actorId, poolId, investigative },
  );
  expect(spent).toEqual([true, false]);
  expect(await getPools(page, actorId, [investigative, "Ledgers"])).toEqual({
    [investigative]: 1,
    Ledgers: 1,
  });
});

test("a withdrawn test gives a pool its points back", async ({
  page,
  joinAs,
}) => {
  await setSettings(page, { defaultTestDifficulty: null });
  const actorId = await createScholar(page, "Pooled Doubter");
  await createPool(page, actorId, "Kingsport", { abilities: ["Athletics"] });
  await giveOwnership(
    page,
    actorId,
    await createPlayer(page, "Pooled Doubter's Player"),
  );
  const player = await joinAs("Pooled Doubter's Player");
  const sheet = await openOwnedSheet(player, actorId, "Athletics");
  await pick(sheet, "Kingsport", 2);
  await sheet.getByRole("button", { name: "Test", exact: true }).click();
  const card = lastChatMessage(player);
  await expect(card.getByTestId("pool-draw")).toHaveText("Kingsport: 2");
  await expect
    .poll(() => getPools(page, actorId, ["Kingsport"]))
    .toEqual({ Kingsport: 1 });
  await card.getByRole("button", { name: "Cancel" }).click();
  await expect
    .poll(() => getPools(page, actorId, ["Kingsport"]))
    .toEqual({ Kingsport: 3 });
});

test("a pool can go on Cthulhu Mythos", async ({ page }) => {
  await setSettings(page, {
    ...stabilityRulesOn,
    useSanityRules: true,
    sanityAbility: "Sanity",
    sanityCapAbility: "Cthulhu Mythos",
    useRevelationLosses: true,
  });
  const actorId = await createScholar(page, "Pooled Cultist");
  await updateAbility(page, actorId, "Cthulhu Mythos", { rating: 1, pool: 1 });
  await createPool(page, actorId, "Old Books", {
    abilities: ["Cthulhu Mythos"],
  });
  const sheet = await openOwnedSheet(page, actorId, "Cthulhu Mythos");
  await pick(sheet, "Cthulhu Mythos", 1);
  await pick(sheet, "Old Books", 2);
  await sheet.getByRole("button", { name: "Spend", exact: true }).click();
  const card = lastChatMessage(page).getByTestId("revelation-card");
  await expect(card).toContainText("Cthulhu Mythos: spent 3");
  await expect(card.getByTestId("pool-draw")).toHaveText("Old Books: 2");
  await expect
    .poll(() => getPools(page, actorId, ["Cthulhu Mythos", "Old Books"]))
    .toEqual({ "Cthulhu Mythos": 0, "Old Books": 1 });
});

test("a pool is made in edit mode, and spent from its row in play", async ({
  page,
}) => {
  const actorId = await createScholar(page, "Pool Maker");
  const sheet = await openSheet(page, `Actor.${actorId}`);
  // nothing about them until there's one
  await expect(sheet).not.toContainText("Dedicated pools");
  await sheet.getByLabel("Edit mode").click();
  await sheet.getByRole("button", { name: "Add dedicated pool" }).click();
  const getId = () =>
    page.evaluate(
      (actorId) =>
        game.actors
          .get(actorId)!
          .items.find((item) => item.type === "dedicatedPool")?.id,
      actorId,
    );
  await expect.poll(getId).toBeTruthy();
  const poolSheet = await openSheet(
    page,
    `Actor.${actorId}.Item.${await getId()}`,
  );
  await expect(poolSheet).toContainText("Nothing yet");
  await poolSheet
    .locator('.window-header [data-action="toggleSheetSettings"]')
    .click();
  await poolSheet.getByRole("button", { name: "Add ability" }).click();
  await poolSheet
    .getByRole("combobox", { name: "Ability 1" })
    .selectOption(investigative);
  await poolSheet.getByRole("spinbutton", { name: "Rating" }).fill("2");
  await expect
    .poll(() =>
      page.evaluate((actorId) => {
        const { rating, pool, abilities } = game.actors
          .get(actorId)!
          .items.getName("New dedicated pool")!.system as unknown as Record<
          string,
          unknown
        >;
        return { rating, pool, abilities };
      }, actorId),
    )
    .toEqual({ rating: 2, pool: 2, abilities: [investigative] });
  await page.evaluate(
    (actorId) =>
      game.actors
        .get(actorId)!
        .items.getName("New dedicated pool")!
        .sheet!.close(),
    actorId,
  );

  await sheet.getByLabel("Edit mode").click();
  await expect(sheet).toContainText("Dedicated pools");
  const row = sheet.getByTestId("dedicated-pool-row");
  await expect(row).toContainText(investigative);
  await expect(row).toContainText("pool 2, rating 2");
  await expect(abilityRow(sheet, investigative)).toBeVisible();
  await expect(sheet.getByTestId("extra-points-badge")).toHaveText(
    "+2 extra points",
  );

  await row.click();
  const popover = sheet.getByRole("dialog", { name: "New dedicated pool" });
  await popover.getByText("1", { exact: true }).click();
  await popover.getByRole("button", { name: "Spend", exact: true }).click();
  await expect(popover).toBeHidden();
  await expect(row).toContainText("pool 1, rating 2");
  const card = lastChatMessage(page);
  await expect(card).toContainText("New dedicated pool");
  await expect(card).toContainText("Point spend");
  await expect(card.locator(".dice-total")).toHaveText("1");
});

test("Full Refresh deletes the pools, saying which; the 24h refresh keeps them", async ({
  page,
}) => {
  const actorId = await createScholar(page, "Pool Keeper");
  await updateAbility(page, actorId, "Athletics", { rating: 4, pool: 1 });
  const names = ["Athletics", "Kingsport", "Arkham"];
  await createPool(page, actorId, "Kingsport", { pool: 1 });
  await createPool(page, actorId, "Arkham", { pool: 0 });
  const sheet = await openSheet(page, `Actor.${actorId}`);
  const dialog = page.locator(".application.dialog");

  await sheet.getByRole("button", { name: "24h Refresh" }).click();
  await dialog.getByRole("button", { name: "Refresh" }).click();
  await expect(dialog).toHaveCount(0);
  await expect
    .poll(() => getPools(page, actorId, names))
    .toMatchObject({ Kingsport: 1, Arkham: 0 });

  await sheet.getByRole("button", { name: "Full Refresh" }).click();
  await expect(dialog).toContainText(
    "delete their dedicated pools: Arkham and Kingsport.",
  );
  await dialog.getByRole("button", { name: "Refresh" }).click();
  await expect
    .poll(() => getPools(page, actorId, names))
    .toEqual({ Athletics: 4, Kingsport: null, Arkham: null });
  await expect(sheet).not.toContainText("Dedicated pools");
});

/** Stop updates to an item, until the page's next test */
const withVeto = <T>(
  page: Page,
  itemName: string,
  actorId: string,
  body: () => Promise<T>,
) =>
  page
    .evaluate(
      ({ actorId, itemName }) => {
        const id = Hooks.on("preUpdateItem", (item) =>
          item.name === itemName && item.parent?.id === actorId
            ? false
            : undefined,
        );
        document.body.dataset["veto"] = String(id);
      },
      { actorId, itemName },
    )
    .then(body)
    .finally(() =>
      page.evaluate(() => {
        Hooks.off("preUpdateItem", Number(document.body.dataset["veto"]));
        delete document.body.dataset["veto"];
      }),
    );

/** Use an ability with points from two pools, straight from its model */
const useWithPools = (
  page: Page,
  actorId: string,
  abilityName: string,
  method: "spendAbility" | "testAbility",
) =>
  page.evaluate(
    async ({ actorId, abilityName, method }) => {
      const { items } = game.actors.get(actorId)!;
      const poolSpends = ["Ledgers", "Library"].map((name) => ({
        id: items.getName(name)!.id,
        name,
        spend: 1,
      }));
      const ability = items.getName(abilityName)!.system as unknown as Record<
        "spendAbility" | "testAbility",
        (spend: number, options: unknown) => Promise<unknown>
      >;
      const before = game.messages.size;
      const error = await ability[method](
        1,
        method === "spendAbility" ? poolSpends : { poolSpends },
      ).then(
        () => false,
        () => true,
      );
      return { error, posted: game.messages.size - before };
    },
    { actorId, abilityName, method },
  );

for (const { what, abilityName, method } of [
  { what: "spend", abilityName: investigative, method: "spendAbility" },
  { what: "test", abilityName: "Athletics", method: "testAbility" },
  {
    what: "revelation",
    abilityName: "Cthulhu Mythos",
    method: "spendAbility",
  },
] as const) {
  test(`if something stops one pool being spent, a ${what} takes nothing`, async ({
    page,
  }) => {
    await setSettings(page, {
      ...stabilityRulesOn,
      useSanityRules: true,
      sanityAbility: "Sanity",
      sanityCapAbility: "Cthulhu Mythos",
      useRevelationLosses: true,
    });
    const actorId = await createScholar(page, `Vetoed ${what}`);
    await updateAbility(page, actorId, abilityName, { rating: 2, pool: 2 });
    await createPool(page, actorId, "Ledgers", { abilities: [abilityName] });
    await createPool(page, actorId, "Library", { abilities: [abilityName] });
    await withVeto(page, "Library", actorId, async () => {
      expect(await useWithPools(page, actorId, abilityName, method)).toEqual({
        error: true,
        posted: 0,
      });
    });
    const names = [abilityName, "Ledgers", "Library"];
    expect(await getPools(page, actorId, names)).toEqual({
      [abilityName]: 2,
      Ledgers: 3,
      Library: 3,
    });
    expect(await useWithPools(page, actorId, abilityName, method)).toEqual({
      error: false,
      posted: 1,
    });
    expect(await getPools(page, actorId, names)).toEqual({
      [abilityName]: 1,
      Ledgers: 2,
      Library: 2,
    });
  });
}

test("two spends at once each pay the ability's own points", async ({
  page,
}) => {
  const actorId = await createScholar(page, "Pooled Hurry");
  await createPool(page, actorId, "Ledgers", { abilities: [investigative] });
  await createPool(page, actorId, "Library", { abilities: [investigative] });
  await Promise.all([
    useWithPools(page, actorId, investigative, "spendAbility"),
    useWithPools(page, actorId, investigative, "spendAbility"),
  ]);
  expect(
    await getPools(page, actorId, [investigative, "Ledgers", "Library"]),
  ).toEqual({ [investigative]: 0, Ledgers: 1, Library: 1 });
});

test("Full Refresh leaves a pool made after it asked", async ({ page }) => {
  const actorId = await createScholar(page, "Late Pool");
  await createPool(page, actorId, "Kingsport", {});
  const sheet = await openSheet(page, `Actor.${actorId}`);
  const dialog = page.locator(".application.dialog");
  await sheet.getByRole("button", { name: "Full Refresh" }).click();
  await expect(dialog).toContainText("dedicated pools: Kingsport.");
  await createPool(page, actorId, "Arkham", {});
  await dialog.getByRole("button", { name: "Refresh" }).click();
  await expect
    .poll(() => getPools(page, actorId, ["Kingsport", "Arkham"]))
    .toEqual({ Kingsport: null, Arkham: 3 });
});

test("spending while Shaken asks first, and closing that spends nothing", async ({
  page,
}) => {
  await setSettings(page, { ...stabilityRulesOn, useStabilityStates: true });
  const actorId = await createScholar(page, "Pooled Wreck");
  await updateAbility(page, actorId, "Stability", { rating: 8, pool: -2 });
  await createPool(page, actorId, "Ledgers", {});
  const sheet = await openOwnedSheet(page, actorId, "Ledgers");
  const dialog = page.locator(".application.dialog");
  const spend = sheet.getByRole("button", { name: "Spend", exact: true });
  await pick(sheet, "Spend", 1);
  await spend.click();
  await expect(dialog).toContainText("Spend from Ledgers anyway?");
  await expect(spend).toBeDisabled();
  await dialog.locator('[data-action="close"]').click();
  await expect(dialog).toHaveCount(0);
  await expect(spend).toBeEnabled();
  await spend.click();
  await dialog.getByRole("button", { name: "Spend" }).click();
  await expect
    .poll(() => getPools(page, actorId, ["Ledgers"]))
    .toEqual({ Ledgers: 2 });
});

test("removing an ability from a pool leaves the next one's own name showing", async ({
  page,
}) => {
  const actorId = await createScholar(page, "Pool Pruner");
  const poolId = await createPool(page, actorId, "Ledgers", {
    abilities: [investigative, "Basket Weaving"],
  });
  const sheet = await openSheet(page, `Actor.${actorId}.Item.${poolId}`);
  await sheet
    .locator('.window-header [data-action="toggleSheetSettings"]')
    .click();
  await sheet.getByRole("button", { name: "Remove" }).first().click();
  await expect(sheet.getByTestId("pool-ability")).toHaveCount(1);
  await expect(sheet.getByRole("textbox", { name: "Ability 1" })).toHaveValue(
    "Basket Weaving",
  );
});

test.describe("attacks", () => {
  test.use({ canvas: true });

  const openWeapon = async (page: Page, system: object = {}) => {
    const { pcId, weaponId, npcTokenIds } = await setUpFight(page, {
      weapon: { ...pistol, ...system },
    });
    await createPool(page, pcId, "Duelling", { abilities: ["Firearms"] });
    await createPool(page, pcId, "Climbing", { abilities: ["Athletics"] });
    await targetTokens(page, npcTokenIds);
    const sheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);
    return { pcId, sheet };
  };
  const names = ["Firearms", "Duelling"];
  const attack = (sheet: Locator) =>
    sheet.getByRole("button", { name: /^Fire .* Cultist/ });

  test("can mix the ability's points with a pool's", async ({ page }) => {
    const { pcId, sheet } = await openWeapon(page);
    await updateAbility(page, pcId, "Firearms", { rollPerPoint: 2 });
    await expect(sheet.locator("label", { hasText: "Climbing" })).toHaveCount(
      0,
    );
    await sheet
      .locator("label", { hasText: /^Firearms/ })
      .locator("xpath=following-sibling::div[1]")
      .getByText("1", { exact: true })
      .click();
    await pick(sheet, "Duelling", 2);
    await forceDice(page, 3);
    await attack(sheet).click();
    const card = lastChatMessage(page);
    await expect(card.getByTestId("pool-draw")).toHaveText("Duelling: 2");
    const { hitTotal, attackSpend } = await page.evaluate(
      () =>
        game.messages.contents.at(-1)!.system as unknown as Record<
          string,
          unknown
        >,
    );
    expect({ hitTotal, attackSpend }).toEqual({ hitTotal: 9, attackSpend: 3 });
    expect(await getPools(page, pcId, [...names, "Climbing"])).toEqual({
      Firearms: 5,
      Duelling: 1,
      Climbing: 3,
    });
    // ready for the next one
    await expect(
      spendRow(sheet, "Duelling").getByRole("radio", { name: "0" }),
    ).toBeChecked();
  });

  test("a pool's points count towards a burst's minimum", async ({ page }) => {
    await setSettings(page, { useLethalityAndAutofire: true });
    const { pcId, sheet } = await openWeapon(page, { fireModes: "selective" });
    await sheet.getByText("Burst", { exact: true }).click();
    await expect(attack(sheet)).toBeDisabled();
    await pick(sheet, "Duelling", 3);
    await expect(attack(sheet)).toBeEnabled();
    await attack(sheet).click();
    await expect
      .poll(() => getPools(page, pcId, names))
      .toEqual({ Firearms: 6, Duelling: 0 });
  });

  test("a pool's points come back if the attack isn't made", async ({
    page,
  }) => {
    const { pcId, sheet } = await openWeapon(page);
    await pick(sheet, "Duelling", 2);
    await page.evaluate(() => {
      const hook = Hooks.on("preCreateChatMessage", () => {
        Hooks.off("preCreateChatMessage", hook);
        document.body.dataset["blocked"] = "true";
        return false;
      });
    });
    await attack(sheet).click();
    await expect(page.locator('body[data-blocked="true"]')).toHaveCount(1);
    await page.evaluate(() => {
      delete document.body.dataset["blocked"];
    });
    await expect
      .poll(() => getPools(page, pcId, names))
      .toEqual({ Firearms: 6, Duelling: 3 });
    // still picked, to try again
    await expect(
      spendRow(sheet, "Duelling").getByRole("radio", { name: "2" }),
    ).toBeChecked();
    await expect(page.locator("#chat .chat-message")).toHaveCount(0);
  });

  test("if something stops the pool being spent, there's no attack", async ({
    page,
  }) => {
    const { pcId, sheet } = await openWeapon(page);
    await sheet.locator("label", { hasText: /^1$/ }).first().click();
    await pick(sheet, "Duelling", 2);
    await withVeto(page, "Duelling", pcId, async () => {
      const warned = page.waitForEvent("console", (message) =>
        message.text().includes("Couldn't take the points"),
      );
      await attack(sheet).click();
      await warned;
    });
    expect(await getPools(page, pcId, names)).toEqual({
      Firearms: 6,
      Duelling: 3,
    });
    await expect(page.locator("#chat .chat-message")).toHaveCount(0);
  });

  test("a cancelled full-auto attack gives back every ability's points", async ({
    page,
  }) => {
    await setSettings(page, {
      useLethalityAndAutofire: true,
      fullAutoSpendAbilities: ["Athletics"],
    });
    const { pcId, sheet } = await openWeapon(page, { fireModes: "selective" });
    await updateAbility(page, pcId, "Athletics", { rating: 4, pool: 4 });
    await sheet.getByText("Full-auto", { exact: true }).click();
    await pick(sheet, "Duelling", 3);
    await pick(sheet, "Athletics", 2);
    await expect(attack(sheet)).toBeEnabled();
    await page.evaluate(() => {
      const hook = Hooks.on("preCreateChatMessage", () => {
        Hooks.off("preCreateChatMessage", hook);
        document.body.dataset["blocked"] = "true";
        return false;
      });
    });
    await attack(sheet).click();
    await expect(page.locator('body[data-blocked="true"]')).toHaveCount(1);
    await page.evaluate(() => {
      delete document.body.dataset["blocked"];
    });
    const all = [...names, "Athletics"];
    await expect
      .poll(() => getPools(page, pcId, all))
      .toEqual({ Firearms: 6, Duelling: 3, Athletics: 4 });
    // they're all still picked, so it can be fired after all
    await expect(attack(sheet)).toBeEnabled();
    await attack(sheet).click();
    await expect(page.locator("#chat .chat-message")).toHaveCount(1);
    expect(await getPools(page, pcId, all)).toEqual({
      Firearms: 6,
      Duelling: 0,
      Athletics: 2,
    });
  });
});
