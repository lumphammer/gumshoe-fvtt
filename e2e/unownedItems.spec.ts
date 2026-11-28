import type { Page } from "@playwright/test";

import { knife, rifle } from "./fight.ts";
import { expect, openSheet, test } from "./foundry.ts";

// Abilities and weapons only do anything on a character: in the sidebar (or a
// compendium) their sheets don't offer to test, spend, fire or take initiative.
// A weapon can still be loaded.

async function createWorldItem(
  page: Page,
  data: { name: string; type: string; system?: object },
) {
  return page.evaluate(async (data) => {
    const item = await Item.create(data as Item.CreateData);
    return item!.id;
  }, data);
}

test("a world ability's sheet offers no test, spend or initiative", async ({
  page,
}) => {
  const id = await createWorldItem(page, {
    name: "Scuffling",
    type: "generalAbility",
  });
  const sheet = await openSheet(page, `Item.${id}`);
  await expect(sheet.getByLabel("Rating")).toBeVisible();
  await expect(sheet.getByRole("button", { name: /Test/ })).toHaveCount(0);
  await expect(sheet.getByRole("button", { name: /Spend/ })).toHaveCount(0);
  await expect(sheet.getByText("Initiative")).toHaveCount(0);
});

test("a world weapon's sheet has no attack panel", async ({ page }) => {
  const id = await createWorldItem(page, {
    name: "Knife",
    type: "weapon",
    system: { ...knife, notes: "<p>Sharp</p>" },
  });
  const sheet = await openSheet(page, `Item.${id}`);
  await expect(sheet.getByText("Sharp")).toBeVisible();
  await expect(sheet.getByRole("button", { name: /Knife/ })).toHaveCount(0);
  await expect(sheet.getByText("Bonus pool")).toHaveCount(0);
});

test("a world weapon's sheet can still be loaded", async ({ page }) => {
  const id = await createWorldItem(page, {
    name: "Rifle",
    type: "weapon",
    system: { ...rifle, ammo: { ...rifle.ammo, value: 3 } },
  });
  const sheet = await openSheet(page, `Item.${id}`);
  const ammo = sheet.getByLabel(`Ammo/${rifle.ammo.max}`);
  await expect(ammo).toHaveValue("3");
  await expect(sheet.getByRole("button", { name: /Rifle/ })).toHaveCount(0);

  await sheet.getByRole("button", { name: "Reload" }).click();
  await expect(ammo).toHaveValue(String(rifle.ammo.max));
});
