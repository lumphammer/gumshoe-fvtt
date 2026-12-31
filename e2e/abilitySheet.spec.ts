import type { Page } from "@playwright/test";

import {
  createActor,
  createOwnedItem,
  createPlayer,
  expect,
  forceDice,
  giveOwnership,
  openSheet,
  pointsButton,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";
import { fodgTraumaTypes, stabilityRulesOn } from "./stabilitySettings.ts";

// The ability sheet reads the ability, its actor and the settings through
// snapshots, and its parts are memoised: these check that changes made
// elsewhere still reach it.

async function getAbilityId(page: Page, actorId: string, name: string) {
  return page.evaluate(
    ({ actorId, name }) => game.actors.get(actorId)!.items.getName(name)!.id,
    { actorId, name },
  );
}

test("an open ability sheet follows its pool and rating, changed elsewhere", async ({
  page,
}) => {
  const actorId = await createActor(page, { name: "Runner", type: "pc" });
  await updateAbility(page, actorId, "Athletics", { rating: 4, pool: 4 });
  const id = await getAbilityId(page, actorId, "Athletics");
  const sheet = await openSheet(page, `Actor.${actorId}.Item.${id}`);
  await expect(sheet.getByTestId("pool-value")).toHaveText("4");

  await updateAbility(page, actorId, "Athletics", { rating: 5, pool: 2 });
  await expect(sheet.getByTestId("pool-value")).toHaveText("2");
  await expect(sheet.getByTestId("rating-value")).toHaveText("5");
});

test("a pool and rating are set from a popover", async ({ page }) => {
  const actorId = await createActor(page, { name: "Setter", type: "pc" });
  await updateAbility(page, actorId, "Athletics", { rating: 4, pool: 4 });
  const id = await getAbilityId(page, actorId, "Athletics");
  const points = () =>
    page.evaluate(
      ({ actorId, id }) => {
        const { pool, rating } = game.actors.get(actorId)!.items.get(id)!
          .system as { pool: number; rating: number };
        return { pool, rating };
      },
      { actorId, id },
    );
  const sheet = await openSheet(page, `Actor.${actorId}.Item.${id}`);
  const panel = sheet.getByTestId("points-panel");
  const input = panel.getByRole("spinbutton", { name: "Pool" });
  const rating = panel.getByRole("spinbutton", { name: "Rating" });
  const done = panel.getByRole("button", { name: "Done" });

  // the pool's ready to type over, and Enter sets them: the pool can go up to
  // the new rating
  await pointsButton(sheet).click();
  await expect(input).toBeFocused();
  await page.keyboard.type("5");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await rating.fill("6");
  await expect(input).not.toHaveAttribute("aria-invalid", "true");
  expect(await points()).toEqual({ pool: 4, rating: 4 });
  await page.keyboard.press("Enter");
  await expect(panel).toHaveCount(0);
  await expect(sheet.getByTestId("rating-value")).toHaveText("6");
  await expect(sheet.getByTestId("pool-value")).toHaveText("5");
  await expect(pointsButton(sheet)).toBeFocused();
  expect(await points()).toEqual({ pool: 5, rating: 6 });

  // not past the rating, or blank
  await pointsButton(sheet).click();
  await input.fill("7");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(done).toBeDisabled();
  await input.fill("");
  await expect(done).toBeDisabled();
  await input.fill("4");
  await done.click();
  await expect(panel).toHaveCount(0);
  await expect(sheet.getByTestId("pool-value")).toHaveText("4");

  // Escape leaves it alone
  await pointsButton(sheet).click();
  await input.fill("1");
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(sheet).toBeVisible();
  expect(await points()).toEqual({ pool: 4, rating: 6 });

  // and so does Cancel
  await pointsButton(sheet).click();
  await input.fill("1");
  await panel.getByRole("button", { name: "Cancel" }).click();
  await expect(panel).toHaveCount(0);
  expect(await points()).toEqual({ pool: 4, rating: 6 });

  // clicking away sets it
  await pointsButton(sheet).click();
  await input.fill("3");
  await sheet.getByText("General Ability").click();
  await expect(panel).toHaveCount(0);
  await expect(sheet.getByTestId("pool-value")).toHaveText("3");

  // but not to something it can't be
  await pointsButton(sheet).click();
  await input.fill("9");
  await sheet.getByText("General Ability").click();
  await expect(panel).toHaveCount(0);
  await expect(page.getByText("“9” isn’t allowed")).toBeVisible();
  expect(await points()).toEqual({ pool: 3, rating: 6 });

  // closing the sheet sets it too
  await pointsButton(sheet).click();
  await input.fill("2");
  await page.evaluate(
    ({ actorId, id }) =>
      game.actors.get(actorId)!.items.get(id)!.sheet!.close(),
    { actorId, id },
  );
  await expect.poll(points).toEqual({ pool: 2, rating: 6 });
});

test("setting a pool or rating by hand says so in chat", async ({ page }) => {
  const messages = () =>
    page.evaluate(() =>
      game.messages.contents.map((message) => ({
        content: message.content,
        // who can see it, if it isn't everyone
        to:
          message.whisper.length === 0
            ? "all"
            : message.whisper.every(
                  (id) => game.users.get(String(id))?.isGM ?? false,
                )
              ? "GMs"
              : "players",
      })),
    );
  const before = (await messages()).length;
  const set = async (type: "pc" | "npc", name: string) => {
    const actorId = await createActor(page, { name, type });
    const id = await createOwnedItem(page, actorId, {
      name: "Boating",
      type: "generalAbility",
      system: { rating: 8, pool: 7 },
    });
    const sheet = await openSheet(page, `Actor.${actorId}.Item.${id}`);
    const panel = sheet.getByTestId("points-panel");
    const input = panel.getByRole("spinbutton", { name: "Pool" });
    const rating = panel.getByRole("spinbutton", { name: "Rating" });
    await pointsButton(sheet).click();
    await input.fill("4");
    await input.press("Enter");
    await expect(sheet.getByTestId("pool-value")).toHaveText("4");
    return { sheet, input, rating };
  };

  const { sheet, input, rating } = await set("pc", "Fred <b>Bloggs</b>");
  // the same again is nothing new
  await pointsButton(sheet).click();
  await input.press("Enter");
  await pointsButton(sheet).click();
  await rating.fill("9");
  await rating.press("Enter");
  await expect(sheet.getByTestId("rating-value")).toHaveText("9");
  // both at once are one line
  await pointsButton(sheet).click();
  await input.fill("10");
  await rating.fill("10");
  await rating.press("Enter");
  await expect(sheet.getByTestId("rating-value")).toHaveText("10");
  // only the GMs hear about an NPC's
  await set("npc", "Ghoul");
  // or about anyone's, in a mode that hides things
  await page.evaluate(() => game.settings.set("core", "messageMode", "blind"));
  try {
    await set("pc", "Hidden");
  } finally {
    await page.evaluate(() =>
      game.settings.set("core", "messageMode", "public"),
    );
  }

  expect((await messages()).slice(before)).toEqual([
    {
      content: "Fred &lt;b&gt;Bloggs&lt;/b&gt;: Boating pool set to 4 (was 7)",
      to: "all",
    },
    {
      content:
        "Fred &lt;b&gt;Bloggs&lt;/b&gt;: Boating rating set to 9 (was 8)",
      to: "all",
    },
    {
      content:
        "Fred &lt;b&gt;Bloggs&lt;/b&gt;: Boating pool/rating set to 10/10 (was 4/9)",
      to: "all",
    },
    { content: "Ghoul: Boating pool set to 4 (was 7)", to: "GMs" },
    { content: "Hidden: Boating pool set to 4 (was 7)", to: "GMs" },
  ]);
});

test("a spend clicked straight after typing a pool comes out of the new one", async ({
  page,
}) => {
  const actorId = await createActor(page, { name: "Hasty", type: "pc" });
  await updateAbility(page, actorId, "Athletics", { rating: 8, pool: 4 });
  const id = await getAbilityId(page, actorId, "Athletics");
  const sheet = await openSheet(page, `Actor.${actorId}.Item.${id}`);
  await sheet
    .getByRole("radiogroup", { name: "Spend" })
    .getByText("2", { exact: true })
    .click();
  await pointsButton(sheet).click();
  await sheet
    .getByTestId("points-panel")
    .getByRole("spinbutton", { name: "Pool" })
    .fill("8");
  await sheet.getByRole("button", { name: "Simple spend" }).click();
  await expect(sheet.getByTestId("pool-value")).toHaveText("6");
});

test("so do Moribund World's Negate, and a refresh", async ({ page }) => {
  await setSettings(page, { useMwStyleAbilities: true });
  const actorId = await createActor(page, { name: "Rialto", type: "pc" });
  await updateAbility(page, actorId, "Athletics", { rating: 9, pool: 3 });
  const id = await getAbilityId(page, actorId, "Athletics");
  const sheet = await openSheet(page, `Actor.${actorId}.Item.${id}`);
  const typePool = async (pool: string) => {
    await pointsButton(sheet).click();
    await sheet
      .getByTestId("points-panel")
      .getByRole("spinbutton", { name: "Pool" })
      .fill(pool);
  };
  await typePool("8");
  await sheet.getByRole("button", { name: "Negate" }).click();
  await expect(sheet.getByTestId("pool-value")).toHaveText("5");

  await typePool("6");
  await sheet.getByRole("button", { name: "Refresh…" }).click();
  const refresh = sheet.getByTestId("refresh-panel");
  await expect(
    refresh.getByRole("radiogroup", { name: "Points" }),
  ).toBeVisible();
  await refresh.getByRole("button", { name: /^Regain/ }).click();
  await expect(sheet.getByTestId("pool-value")).toHaveText("7");
});

test("a Stability sheet lists Bonds added and changed elsewhere", async ({
  page,
}) => {
  await setSettings(page, { ...stabilityRulesOn, useBonds: true });
  const actorId = await createActor(page, { name: "Bonded", type: "pc" });
  await updateAbility(page, actorId, "Stability", { rating: 6, pool: 6 });
  const id = await getAbilityId(page, actorId, "Stability");
  const sheet = await openSheet(page, `Actor.${actorId}.Item.${id}`);
  await expect(
    sheet.getByRole("button", { name: "Test", exact: true }),
  ).toBeVisible();
  await expect(sheet.getByText("Mom", { exact: true })).toHaveCount(0);

  const momId = await createOwnedItem(page, actorId, {
    name: "Mom",
    type: "bond",
    system: { points: 2 },
  });
  await expect(sheet.getByText("Mom", { exact: true })).toBeVisible();
  const broken = sheet
    .locator("label", { hasText: "Mom" })
    .locator("svg title", { hasText: "Broken" });
  await expect(broken).toHaveCount(0);

  await page.evaluate(
    async ({ actorId, momId }) => {
      await game.actors
        .get(actorId)!
        .items.get(momId)!
        .update({ system: { points: -1 } });
    },
    { actorId, momId },
  );
  await expect(broken).toHaveCount(1);
});

test("an open ability sheet's rating cap follows adaptation", async ({
  page,
}) => {
  await setSettings(page, {
    ...stabilityRulesOn,
    traumaTypes: fodgTraumaTypes(["Reassurance"]),
  });
  const actorId = await createActor(page, { name: "Hardening", type: "pc" });
  await updateAbility(page, actorId, "Reassurance", { rating: 1, pool: 1 });
  const id = await getAbilityId(page, actorId, "Reassurance");
  const sheet = await openSheet(page, `Actor.${actorId}.Item.${id}`);
  const capBadge = sheet.getByTestId("rating-cap-badge");
  await expect(capBadge).toHaveCount(0);

  await page.evaluate(async (actorId) => {
    await game.actors.get(actorId)!.update({
      system: { adaptations: { violence: 3 } },
    });
  }, actorId);
  await expect(capBadge).toBeVisible();
});

test("situational modifiers switched on show everywhere, until the test", async ({
  page,
}) => {
  const actorId = await createActor(page, { name: "Sneak", type: "pc" });
  await updateAbility(page, actorId, "Stealth", {
    rating: 4,
    pool: 4,
    situationalModifiers: [
      { id: "dark", situation: "In the dark", modifier: 1 },
    ],
  });
  const id = await getAbilityId(page, actorId, "Stealth");
  const actorSheet = await openSheet(page, `Actor.${actorId}`);
  const sheet = await openSheet(page, `Actor.${actorId}.Item.${id}`);
  const badge = (on: typeof sheet) =>
    on.locator("a", { hasText: "In the dark: +1" });
  await expect(badge(sheet)).toContainText("✗");
  await expect(badge(actorSheet)).toContainText("✗");

  await badge(sheet).click();
  await expect(badge(sheet)).toContainText("✓");
  await expect(badge(actorSheet)).toContainText("✓");

  await forceDice(page, 3);
  await sheet.getByRole("button", { name: "Test", exact: true }).click();
  await expect(page.locator("#chat .chat-message").last()).toContainText("4");
  await expect(badge(sheet)).toContainText("✗");
  await expect(badge(actorSheet)).toContainText("✗");
});

test("an open ability sheet follows the Boost setting", async ({ page }) => {
  await setSettings(page, { useBoost: false });
  const actorId = await createActor(page, { name: "Booster", type: "pc" });
  const id = await getAbilityId(page, actorId, "Athletics");
  const sheet = await openSheet(page, `Actor.${actorId}.Item.${id}`);
  await expect(sheet.getByText("Boost?")).toHaveCount(0);

  await setSettings(page, { useBoost: true });
  await expect(sheet.getByText("Boost?")).toBeVisible();
});

test("a combat ability's badge makes it the initiative ability", async ({
  page,
}) => {
  await setSettings(page, { combatAbilities: ["Scuffling", "Firearms"] });
  const actorId = await createActor(page, {
    name: "Swift",
    type: "pc",
    system: { initiativeAbility: "Firearms" },
  });
  const open = async (name: string) =>
    openSheet(
      page,
      `Actor.${actorId}.Item.${await getAbilityId(page, actorId, name)}`,
    );
  const badgeOf = (sheet: Awaited<ReturnType<typeof open>>) =>
    sheet.getByRole("button", { name: "Initiative" });
  const firearms = await open("Firearms");
  await expect(badgeOf(firearms)).toHaveAttribute("aria-pressed", "true");
  const scuffling = await open("Scuffling");
  await expect(badgeOf(scuffling)).toHaveAttribute("aria-pressed", "false");
  await badgeOf(scuffling).click();
  await expect(badgeOf(scuffling)).toHaveAttribute("aria-pressed", "true");
  await expect(badgeOf(firearms)).toHaveAttribute("aria-pressed", "false");
  // not one for fighting with
  await expect(badgeOf(await open("Athletics"))).toHaveCount(0);
});

test("an ability sheet makes room for its badges", async ({ page }) => {
  await setSettings(page, { useBoost: true });
  const actorId = await createActor(page, { name: "Booster", type: "pc" });
  await updateAbility(page, actorId, "Athletics", { boost: true });
  const id = await getAbilityId(page, actorId, "Athletics");
  const sheet = await openSheet(page, `Actor.${actorId}.Item.${id}`);
  const badge = sheet.getByText("Boosted", { exact: true });
  await expect(badge).toBeVisible();

  // top to bottom, without overlapping: the pool and rating, the test
  // panel, the badges, the notes
  const box = async (locator: ReturnType<Page["locator"]>) =>
    (await locator.boundingBox())!;
  const points = await box(pointsButton(sheet));
  const testBox = await box(
    sheet.getByRole("button", { name: "Test", exact: true }),
  );
  const badgeBox = await box(badge);
  const notes = await box(sheet.locator("prose-mirror").first());
  expect(testBox.y).toBeGreaterThanOrEqual(points.y + points.height);
  expect(badgeBox.y).toBeGreaterThanOrEqual(testBox.y + testBox.height);
  expect(notes.y).toBeGreaterThanOrEqual(badgeBox.y + badgeBox.height);
});

test.describe("with the canvas", () => {
  // an actor's ownership changing makes Foundry cycle the player's tokens,
  // which throws (before any hooks) when there's no canvas
  test.use({ canvas: true });

  test("a player's open ability sheet becomes editable when they're made the actor's owner", async ({
    page,
    joinAs,
  }) => {
    const playerId = await createPlayer(page, "Heir");
    const actorId = await createActor(page, { name: "Inherited", type: "pc" });
    await giveOwnership(page, actorId, playerId, "OBSERVER");
    const id = await getAbilityId(page, actorId, "Athletics");

    const player = await joinAs("Heir");
    const sheet = await openSheet(player, `Actor.${actorId}.Item.${id}`);
    await expect(sheet.getByTestId("pool-value")).toBeVisible();
    await expect(pointsButton(sheet)).toHaveCount(0);
    await expect(sheet.getByRole("button", { name: "Refresh…" })).toHaveCount(
      0,
    );

    // the item's own ownership doesn't change: it has its actor's
    await giveOwnership(page, actorId, playerId, "OWNER");
    await expect(pointsButton(sheet)).toBeEnabled();
  });
});
