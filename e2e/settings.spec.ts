import {
  createActor,
  expect,
  openSheet,
  setSettings,
  test,
} from "./foundry.ts";
import { goTo, markMenuLinks, openSystemSettings } from "./systemSettings.ts";

test("every settings page renders", async ({ page }) => {
  const app = await openSystemSettings(page);
  const crumbs = app.locator('nav[aria-label="Breadcrumbs"]');
  const visited: string[] = [];

  async function visitMenu(depth: number) {
    const count = await markMenuLinks(app);
    for (let index = 0; index < count; index++) {
      if (index > 0) await markMenuLinks(app);
      const link = app.locator(`[data-e2e-link="${index}"]`);
      const label = (await link.innerText()).split("\n")[0];
      await link.click();
      await expect(crumbs.locator('[aria-current="page"]')).toHaveText(label, {
        ignoreCase: true,
      });
      visited.push(`${"  ".repeat(depth)}${label}`);
      if (depth < 4) await visitMenu(depth + 1);
      // back up a level
      await app.getByRole("link", { name: "Back", exact: true }).click();
    }
  }

  await visitMenu(0);
  expect(visited.length).toBeGreaterThan(7);
});

test("changing a setting and saving it", async ({ page }) => {
  // make sure it starts off, and goes back to how it was afterwards
  await setSettings(page, { useDamageApplication: false });
  const app = await openSystemSettings(page);
  await goTo(app, "Combat", "Combat options");
  await app.getByLabel("Use damage application?").click();
  // more options appear
  await expect(app.getByLabel("Use critical hits?")).toBeVisible();
  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();
  expect(
    await page.evaluate(
      () =>
        game.settings.get(
          "investigator",
          "useDamageApplication" as never,
        ) as unknown,
    ),
  ).toBe(true);
});

test("choosing what initiative is calculated by, for classic initiative only", async ({
  page,
}) => {
  await setSettings(page, {
    useTurnPassingInitiative: false,
    initiativeOrder: "ratingThenPool",
  });
  const app = await openSystemSettings(page);
  await goTo(app, "Combat", "Combat options");
  const order = app.getByLabel("Calculate initiative by");
  await expect(order).toHaveValue("ratingThenPool");
  await order.selectOption({ label: "Pool, then rating" });
  await app.getByLabel("Use turn-passing initiative?").click();
  await expect(order).toHaveCount(0);
  await app.getByLabel("Use turn-passing initiative?").click();
  await expect(order).toHaveValue("poolThenRating");
  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();
  expect(
    await page.evaluate(
      () =>
        game.settings.get(
          "investigator",
          "initiativeOrder" as never,
        ) as unknown,
    ),
  ).toBe("poolThenRating");
});

test("applying a setting keeps the window open", async ({ page }) => {
  await setSettings(page, { useDamageApplication: false });
  const app = await openSystemSettings(page);
  await goTo(app, "Combat", "Combat options");
  await app.getByLabel("Use damage application?").click();
  await expect(app.getByRole("status")).toHaveText("1 unsaved change");
  await app.getByRole("button", { name: "Apply changes" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          game.settings.get(
            "investigator",
            "useDamageApplication" as never,
          ) as unknown,
      ),
    )
    .toBe(true);
  await expect(app).toBeVisible();
  await expect(app.getByRole("status")).not.toContainText("unsaved");
  // nothing left to save, so cancelling closes without asking
  await app.getByRole("button", { name: "Cancel" }).click();
  await expect(app).toBeHidden();
});

test("an equipment category's fields show up on equipment", async ({
  page,
}) => {
  await setSettings(page, {
    equipmentCategories: await page.evaluate(() =>
      game.settings.get("investigator", "equipmentCategories" as never),
    ),
  });
  const app = await openSystemSettings(page);
  await goTo(app, "Equipment categories");
  // adding a category or field takes you to its page
  await app
    .getByRole("button", { name: "Add a new equipment category" })
    .click();
  await app.getByLabel("Category name").fill("Gadgets");
  await app
    .getByRole("button", { name: "Add a new field to this category" })
    .click();
  await app.getByLabel("Name", { exact: true }).fill("Charge");
  await app.getByLabel("Type").selectOption("number");
  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();

  const itemId = await page.evaluate(async () => {
    const item = await Item.create({ name: "Ray gun", type: "equipment" });
    return item!.id;
  });
  const sheet = await openSheet(page, `Item.${itemId}`);
  await sheet.getByLabel("Category").selectOption({ label: "Gadgets" });
  const charge = sheet.getByLabel("Charge");
  await charge.fill("3");
  await charge.blur();
  await expect
    .poll(() =>
      page.evaluate(
        (itemId) => Object.values(game.items.get(itemId)!.system.fields ?? {}),
        itemId,
      ),
    )
    .toEqual([3]);
});

test("exported settings import again", async ({ page }) => {
  await setSettings(page, { useDamageApplication: true });
  let app = await openSystemSettings(page);
  await goTo(app, "Miscellaneous", "Import/export");
  const downloadPromise = page.waitForEvent("download");
  await app.getByRole("button", { name: "Export" }).click();
  const download = await downloadPromise;
  const exportPath = test.info().outputPath("settings.json");
  await download.saveAs(exportPath);
  await app.getByRole("button", { name: "Cancel" }).click();
  await expect(app).toBeHidden();

  await setSettings(page, { useDamageApplication: false });
  app = await openSystemSettings(page);
  await goTo(app, "Miscellaneous", "Import/export");
  const fileChooserPromise = page.waitForEvent("filechooser");
  await app.getByRole("button", { name: "Import" }).click();
  await (await fileChooserPromise).setFiles(exportPath);
  await expect(page.locator("#notifications")).toContainText(
    "Successfully imported settings",
  );
  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();
  expect(
    await page.evaluate(
      () =>
        game.settings.get(
          "investigator",
          "useDamageApplication" as never,
        ) as unknown,
    ),
  ).toBe(true);
});

test("a selected pack which no longer exists can be unticked", async ({
  page,
}) => {
  await setSettings(page, {
    newPCPacks: ["world.deleted-abilities", "investigator.srdAbilities"],
  });
  const app = await openSystemSettings(page);
  await goTo(app, "Abilities", "PC ability compendiums");
  await expect(app.getByText("2 selected")).toBeVisible();
  await expect(app.getByText("World (missing)")).toBeVisible();
  await app.getByLabel("world.deleted-abilities").click();
  await expect(app.getByText("1 selected")).toBeVisible();
  await expect(app.getByText("World (missing)")).toBeHidden();
  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();
  expect(
    await page.evaluate(
      () => game.settings.get("investigator", "newPCPacks" as never) as unknown,
    ),
  ).toEqual(["investigator.srdAbilities"]);
});

test("ability categories a world saved as names still work", async ({
  page,
}) => {
  // as every world had them before categories had icons
  await setSettings(page, {
    investigativeAbilityCategories: ["Academic", "Lore"],
    showEmptyInvestigativeCategories: true,
  });
  const id = await createActor(page, { name: "Old world PC", type: "pc" });
  const sheet = await openSheet(page, `Actor.${id}`);
  await expect(sheet.getByRole("heading", { name: "Lore" })).toBeVisible();

  const app = await openSystemSettings(page);
  await goTo(app, "Abilities", "Investigative ability categories");
  await expect(app.getByLabel("Item 2")).toHaveValue("Lore");
  await app.getByRole("button", { name: "Cancel" }).click();
  await expect(app).toBeHidden();
});

test("an ability category's icon can be chosen and removed", async ({
  page,
}) => {
  await setSettings(page, {
    investigativeAbilityCategories: [
      { name: "Academic", iconPath: "icons/svg/book.svg" },
      { name: "Technical" },
    ],
  });
  const app = await openSystemSettings(page);
  await goTo(app, "Abilities", "Investigative ability categories");
  await expect(app.getByRole("img", { name: "Academic" })).toBeVisible();
  await app.getByRole("button", { name: "Remove icon" }).click();
  await expect(app.getByRole("img", { name: "Academic" })).toBeHidden();

  // choose one for Technical, through Foundry's file picker
  await app.getByRole("button", { name: "Choose icon" }).nth(1).click();
  const picker = page.locator("form#file-picker");
  await expect(picker).toBeVisible();
  // the picker isn't modal: an edit made while it's open must survive it
  await app.getByLabel("Item 1").fill("Lore");
  await picker.getByLabel("Selected").fill("icons/svg/d20.svg");
  await picker.getByRole("button", { name: "Select File" }).click();
  await expect(app.getByRole("img", { name: "Technical" })).toBeVisible();

  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();
  expect(
    await page.evaluate(
      () =>
        game.settings.get(
          "investigator",
          "investigativeAbilityCategories" as never,
        ) as unknown,
    ),
  ).toEqual([
    { name: "Lore" },
    { name: "Technical", iconPath: "icons/svg/d20.svg" },
  ]);
});
