import {
  createActor,
  createOwnedItem,
  expect,
  openSheet,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";
import { goTo, openSystemSettings } from "./systemSettings.ts";

const icon = (name: string) =>
  `systems/investigator/assets/icons/ability/${name}.svg`;

test("investigative abilities can be one list, marked with their categories' icons", async ({
  page,
}) => {
  await setSettings(page, {
    investigativeAbilityLayout: "list",
    investigativeAbilityCategories: [
      { name: "Academic", iconPath: icon("open_book") },
      { name: "Interpersonal", iconPath: icon("speech-bubble") },
      { name: "Technical" },
    ],
  });
  const id = await createActor(page, { name: "Lister", type: "pc" });
  // (unrated, it would be hidden in play)
  await updateAbility(page, id, "Accounting", { rating: 1 });
  const sheet = await openSheet(page, `Actor.${id}`);

  for (const mode of ["play", "edit"]) {
    if (mode === "edit") await sheet.getByLabel("Edit mode").click();
    await expect(
      sheet.getByRole("heading", { name: "Investigative abilities" }),
      mode,
    ).toBeVisible();
    await expect(
      sheet.getByRole("heading", { name: "Academic" }),
      mode,
    ).toHaveCount(0);
    // a legend for the categories with icons
    await expect(
      sheet
        .getByRole("list", { name: "Ability categories" })
        .getByRole("listitem"),
      mode,
    ).toHaveText(["Academic", "Interpersonal"]);
    // general abilities are still grouped
    await expect(
      sheet.getByRole("heading", { name: "General", exact: true }),
      mode,
    ).toBeVisible();
  }
  // Accounting's row, in edit mode, has its category's icon
  await expect(
    sheet
      .locator("span", { has: page.getByText("Accounting", { exact: true }) })
      .getByRole("img", { name: "Academic" }),
  ).toBeVisible();

  await sheet.getByLabel("Edit mode").click();
  // and in play, the icon names the row's category
  await expect(
    sheet.getByRole("button", { name: /^Academic\s*Accounting/ }),
  ).toBeVisible();
});

test("in edit mode, each name in one list stays beside its own rating", async ({
  page,
}) => {
  await setSettings(page, { investigativeAbilityLayout: "list" });
  const id = await createActor(page, { name: "Aligner", type: "pc" });
  // a Quick Shock ability (no Occupational box) just before a regular one
  await createOwnedItem(page, id, {
    name: "Aardvark Lore",
    type: "investigativeAbility",
    system: { categoryId: "Academic", isQuickShock: true },
  });
  const sheet = await openSheet(page, `Actor.${id}`);
  await sheet.getByLabel("Edit mode").click();
  const name = sheet.getByText("Accounting", { exact: true });
  const rating = sheet.getByLabel("Accounting rating");
  await expect(rating).toBeVisible();
  const [nameBox, ratingBox] = await Promise.all([
    name.boundingBox(),
    rating.boundingBox(),
  ]);
  // on the same line: the rating's box spans the name's middle
  const middle = nameBox!.y + nameBox!.height / 2;
  expect(middle).toBeGreaterThan(ratingBox!.y);
  expect(middle).toBeLessThan(ratingBox!.y + ratingBox!.height);
});

test("an NPC's general abilities can be one list too", async ({ page }) => {
  await setSettings(page, {
    generalAbilityLayout: "list",
    generalAbilityCategories: [{ name: "General", iconPath: icon("hex_nut") }],
  });
  const id = await createActor(page, { name: "NPC lister", type: "npc" });
  // rated, so it shows whatever the world's rules for zero ratings
  await updateAbility(page, id, "Athletics", { rating: 1, pool: 1 });
  const sheet = await openSheet(page, `Actor.${id}`);
  await expect(
    sheet.getByRole("heading", { name: "General abilities" }),
  ).toBeVisible();
  await expect(
    sheet.getByRole("heading", { name: "General", exact: true }),
  ).toHaveCount(0);
  await expect(
    sheet.getByRole("img", { name: "General" }).first(),
  ).toBeVisible();
});

test("one list with no icons leaves no space for them", async ({ page }) => {
  await setSettings(page, {
    generalAbilityLayout: "grouped",
    generalAbilityCategories: [{ name: "General" }],
  });
  const id = await createActor(page, { name: "Iconless", type: "pc" });
  await updateAbility(page, id, "Athletics", { rating: 1 });
  const sheet = await openSheet(page, `Actor.${id}`);
  const name = sheet.getByText("Athletics", { exact: true });
  // where the name's text itself starts (its element holds any icon too)
  const textX = () =>
    name.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el.lastChild!);
      return range.getBoundingClientRect().x;
    });
  await expect(name).toBeVisible();
  const grouped = await textX();

  await setSettings(page, { generalAbilityLayout: "list" });
  await expect(
    sheet.getByRole("heading", { name: "General abilities" }),
  ).toBeVisible();
  await expect(
    sheet.getByRole("list", { name: "Ability categories" }),
  ).toHaveCount(0);
  // the name starts where it did under a category's heading
  expect(await textX()).toBe(grouped);
});

test("the layout is chosen with the categories, and one list has no empty categories to show", async ({
  page,
}) => {
  await setSettings(page, {
    investigativeAbilityLayout: "grouped",
  });
  const app = await openSystemSettings(page);
  await goTo(app, "Abilities", "Ability options");
  const showEmpty = app.getByLabel("Show empty Investigative categories?");
  await expect(showEmpty).toBeVisible();
  await app.getByRole("link", { name: "Back", exact: true }).click();

  await goTo(app, "Investigative ability categories");
  await app
    .getByLabel("Show investigative abilities as")
    .selectOption({ label: "All in one list" });
  await app.getByRole("link", { name: "Back", exact: true }).click();
  await goTo(app, "Ability options");
  await expect(showEmpty).toHaveCount(0);

  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();
  expect(
    await page.evaluate(
      () =>
        game.settings.get(
          "investigator",
          "investigativeAbilityLayout" as never,
        ) as unknown,
    ),
  ).toBe("list");
});
