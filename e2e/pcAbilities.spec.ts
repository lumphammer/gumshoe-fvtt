import type { Locator, Page } from "@playwright/test";

import {
  abilityRow,
  createActor,
  createOwnedItem,
  createPlayer,
  expect,
  giveOwnership,
  openSheet,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";

// The PC sheet's Abilities tab reads the actor and each ability through
// snapshots, and its areas and rows are memoised: these check that changes
// made elsewhere still reach it.

/**
 * The pool and rating, as screen readers get them ("pool 2, rating 4"): the
 * row shows them as pips
 */
const poolAndRating = (sheet: Locator, name: string) =>
  abilityRow(sheet, name).getByText(/^pool -?\d+, rating -?\d+$/);

/** How many of an ability's pips are filled: one per point left */
const filledPips = (sheet: Locator, name: string) =>
  abilityRow(sheet, name).locator(".inv-pool-pips__pip--point_left");

async function renameItem(
  page: Page,
  actorId: string,
  itemId: string,
  name: string,
) {
  await page.evaluate(
    async ({ actorId, itemId, name }) => {
      await game.actors.get(actorId)!.items.get(itemId)!.update({ name });
    },
    { actorId, itemId, name },
  );
}

test("the Abilities tab follows pools spent elsewhere", async ({ page }) => {
  const actorId = await createActor(page, { name: "Spender", type: "pc" });
  await updateAbility(page, actorId, "Athletics", { rating: 4, pool: 4 });
  const sheet = await openSheet(page, `Actor.${actorId}`);
  await expect(poolAndRating(sheet, "Athletics")).toHaveText(
    "pool 4, rating 4",
  );

  await expect(filledPips(sheet, "Athletics")).toHaveCount(4);

  await updateAbility(page, actorId, "Athletics", { pool: 1 });
  await expect(poolAndRating(sheet, "Athletics")).toHaveText(
    "pool 1, rating 4",
  );
  await expect(filledPips(sheet, "Athletics")).toHaveCount(1);
  await expect(
    abilityRow(sheet, "Athletics").locator(".inv-pool-pips__pip"),
  ).toHaveCount(4);
});

test("the Abilities tab follows abilities added, renamed and removed elsewhere", async ({
  page,
}) => {
  const actorId = await createActor(page, { name: "Learner", type: "pc" });
  const sheet = await openSheet(page, `Actor.${actorId}`);
  const link = (name: string) => abilityRow(sheet, name);

  const itemId = await createOwnedItem(page, actorId, {
    name: "Juggling",
    type: "generalAbility",
    system: { rating: 2, pool: 2 },
  });
  await expect(link("Juggling")).toBeVisible();

  await renameItem(page, actorId, itemId, "Fire Eating");
  await expect(link("Fire Eating")).toBeVisible();
  await expect(link("Juggling")).toHaveCount(0);

  await page.evaluate(
    async ({ actorId, itemId }) => {
      await game.actors.get(actorId)!.items.get(itemId)!.delete();
    },
    { actorId, itemId },
  );
  await expect(link("Fire Eating")).toHaveCount(0);
});

test("a zero-rated ability that needs a rating shows once it has one", async ({
  page,
}) => {
  const actorId = await createActor(page, { name: "Late Bloomer", type: "pc" });
  await createOwnedItem(page, actorId, {
    name: "Juggling",
    type: "generalAbility",
    system: {
      rating: 0,
      pool: 0,
      zeroRated: { useWorldRules: false, needsRating: true },
    },
  });
  // rated, so it shows whatever the world's rules for zero ratings
  await updateAbility(page, actorId, "Athletics", { rating: 1, pool: 1 });
  const sheet = await openSheet(page, `Actor.${actorId}`);
  const link = abilityRow(sheet, "Juggling");
  await expect(abilityRow(sheet, "Athletics")).toBeVisible();
  await expect(link).toHaveCount(0);

  await updateAbility(page, actorId, "Juggling", { rating: 1, pool: 1 });
  await expect(link).toBeVisible();
});

test("edit mode follows ratings changed elsewhere, and their build points", async ({
  page,
}) => {
  const actorId = await createActor(page, { name: "Builder", type: "pc" });
  const sheet = await openSheet(page, `Actor.${actorId}`);
  await sheet.getByLabel("Edit mode").click();
  const generalPoints = sheet
    .locator("i", { hasText: "General build points" })
    .locator("xpath=following-sibling::span[1]");
  const before = Number(await generalPoints.innerText());
  const rating = sheet
    .locator("a", { hasText: /^Athletics$/ })
    .locator("xpath=following-sibling::div[1]")
    .locator("input");
  await expect(rating).toHaveValue("0");

  await updateAbility(page, actorId, "Athletics", { rating: 3, pool: 3 });
  await expect(rating).toHaveValue("3");
  await expect(generalPoints).toHaveText(String(before + 3));
});

test.describe("with the canvas", () => {
  // an actor's ownership changing makes Foundry cycle the player's tokens,
  // which throws (before any hooks) when there's no canvas
  test.use({ canvas: true });

  test("a player's Abilities tab becomes editable when they're made the PC's owner", async ({
    page,
    joinAs,
  }) => {
    const playerId = await createPlayer(page, "Successor");
    const actorId = await createActor(page, { name: "Handed On", type: "pc" });
    await giveOwnership(page, actorId, playerId, "OBSERVER");

    const player = await joinAs("Successor");
    const sheet = await openSheet(player, `Actor.${actorId}`);
    await sheet.getByLabel("Edit mode").click();
    const occupational = sheet
      .getByRole("switch", { name: /is occupational$/ })
      .first();
    await expect(occupational).toBeDisabled();

    await giveOwnership(page, actorId, playerId, "OWNER");
    await expect(occupational).toBeEnabled();
  });
});

test.describe("Moribund World abilities", () => {
  test.afterEach(async ({ page }) => {
    await setSettings(page, { useMwStyleAbilities: false });
  });

  test("the Abilities tab follows pools spent and abilities added elsewhere", async ({
    page,
  }) => {
    await setSettings(page, { useMwStyleAbilities: true });
    const actorId = await createActor(page, { name: "Wanderer", type: "pc" });
    await updateAbility(page, actorId, "Athletics", { rating: 4, pool: 4 });
    const sheet = await openSheet(page, `Actor.${actorId}`);
    await expect(poolAndRating(sheet, "Athletics")).toHaveText(
      "pool 4, rating 4",
    );

    await updateAbility(page, actorId, "Athletics", { pool: 1 });
    await expect(poolAndRating(sheet, "Athletics")).toHaveText(
      "pool 1, rating 4",
    );

    await createOwnedItem(page, actorId, {
      name: "Juggling",
      type: "generalAbility",
      system: { rating: 2, pool: 2 },
    });
    await expect(poolAndRating(sheet, "Juggling")).toHaveText(
      "pool 2, rating 2",
    );
  });
});
