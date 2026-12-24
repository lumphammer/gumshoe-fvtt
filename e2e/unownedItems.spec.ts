import type { Page } from "@playwright/test";

import { knife, rifle } from "./fight.ts";
import { expect, openSheet, pointsButton, test } from "./foundry.ts";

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
  await expect(pointsButton(sheet, "Rating")).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Refresh…" })).toHaveCount(0);
  await expect(sheet.getByRole("button", { name: /Test/ })).toHaveCount(0);
  await expect(sheet.getByRole("button", { name: /Spend/ })).toHaveCount(0);
  await expect(sheet.getByText("Initiative")).toHaveCount(0);
});

test("a world ability's situational modifiers can't be switched on", async ({
  page,
}) => {
  const id = await createWorldItem(page, {
    name: "Stealth",
    type: "generalAbility",
    system: {
      rating: 2,
      situationalModifiers: [
        { id: "dark", situation: "In the dark", modifier: 1 },
      ],
    },
  });
  const sheet = await openSheet(page, `Item.${id}`);
  const badge = sheet.getByText("In the dark: +1");
  await expect(badge).toBeVisible();
  // a plain badge, not a toggle
  await expect(badge).not.toHaveAttribute("aria-pressed");
  await expect(badge).not.toContainText(/[✓✗]/);
});

test("a world push pool's sheet has no Push button", async ({ page }) => {
  const id = await createWorldItem(page, {
    name: "Push",
    type: "generalAbility",
    system: { isPushPool: true, rating: 2, pool: 2 },
  });
  const sheet = await openSheet(page, `Item.${id}`);
  await expect(pointsButton(sheet, "Pool")).toHaveText("2");
  await expect(sheet.getByRole("button", { name: /Push/ })).toHaveCount(0);
});

test("a compendium weapon's sheet has no attack panel", async ({ page }) => {
  const { uuid, name } = await page.evaluate(async () => {
    const pack = game.packs.get("investigator.srdWeapons")!;
    const index = await pack.getIndex();
    const { uuid, name } = index.contents[0];
    return { uuid, name: name ?? "" };
  });
  const sheet = await openSheet(page, uuid);
  await expect(sheet.getByRole("heading", { name })).toBeVisible();
  await expect(sheet.getByText("Bonus pool")).toHaveCount(0);
  await expect(
    sheet.getByRole("button", { name: /^(Fire|Attack) / }),
  ).toHaveCount(0);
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
