import type { Locator, Page } from "@playwright/test";

import { openAbilitySheet, setUpPlayerTest } from "./abilityTests.ts";
import {
  createActor,
  createSceneWithTokens,
  expect,
  giveOwnership,
  lastChatMessage,
  openSheet,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";

// refreshing a few abilities in a safe haven, and regaining a few points
// (src/module/refreshes)

const poolOf = (page: Page, actorId: string, name: string) =>
  page.evaluate(
    ({ actorId, name }) =>
      (
        game.actors.get(actorId)!.items.getName(name)!.system as unknown as {
          pool: number;
        }
      ).pool,
    { actorId, name },
  );

const spent = { rating: 8, pool: 2 };

async function createTiredPC(page: Page, name: string) {
  const actorId = await createActor(page, { name, type: "pc" });
  for (const ability of ["Athletics", "Firearms", "Scuffling", "Health"]) {
    await updateAbility(page, actorId, ability, spent);
  }
  return actorId;
}

const tick = (panel: Locator, name: string) =>
  panel.getByLabel(name, { exact: true }).locator("..").click();

test("a PC can refresh a few abilities in a safe haven, and lose them again", async ({
  page,
}) => {
  await setSettings(page, {
    havenRefreshCount: 2,
    havenExcludedAbilities: ["Health"],
  });
  const actorId = await createTiredPC(page, "Hider");
  const sheet = await openSheet(page, `Actor.${actorId}`);
  const open = sheet.getByRole("button", { name: "Safe Haven" });
  const panel = sheet.getByTestId("safe-haven-panel");
  await open.click();
  await expect(panel.getByLabel("Athletics")).toHaveCount(1);
  await expect(panel.getByLabel("Health")).toHaveCount(0);
  await expect(panel.getByText("Last used")).toHaveCount(0);
  await expect(
    panel.getByRole("button", { name: "Refresh 0 of 2" }),
  ).toBeDisabled();

  await tick(panel, "Athletics");
  await tick(panel, "Firearms");
  // no more than 2
  await tick(panel, "Scuffling");
  await expect(panel.getByLabel("Scuffling")).not.toBeChecked();
  await panel.getByRole("button", { name: "Refresh 2 of 2" }).click();
  await expect(panel).toHaveCount(0);

  const pools = lastChatMessage(page).getByTestId("refreshed-pools");
  await expect(pools).toContainText("Athletics +6 (2 → 8)");
  await expect(pools).toContainText("Firearms +6 (2 → 8)");
  expect(await poolOf(page, actorId, "Athletics")).toBe(8);
  expect(await poolOf(page, actorId, "Firearms")).toBe(8);
  expect(await poolOf(page, actorId, "Scuffling")).toBe(2);

  await open.click();
  await expect(panel.getByText("Last used")).toBeVisible();

  // it wasn't safe, and they've spent most of one already
  await updateAbility(page, actorId, "Firearms", { pool: 3 });
  const undo = lastChatMessage(page).getByRole("button", { name: "Undo" });
  await undo.click();
  await expect(undo).toHaveCount(0);
  expect(await poolOf(page, actorId, "Athletics")).toBe(2);
  expect(await poolOf(page, actorId, "Firearms")).toBe(0);
  // so it doesn't count
  await expect(panel.getByText("Last used")).toHaveCount(0);
});

test("there's no safe haven button when it's off", async ({ page }) => {
  await setSettings(page, { havenRefreshCount: 0 });
  const actorId = await createTiredPC(page, "Exposed");
  const sheet = await openSheet(page, `Actor.${actorId}`);
  await expect(
    sheet.getByRole("button", { name: "Full Refresh" }),
  ).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Safe Haven" })).toHaveCount(
    0,
  );
});

test("someone can regain a few points, up to their rating", async ({
  page,
  joinAs,
}) => {
  const { actorId, player, sheet } = await setUpPlayerTest(
    page,
    joinAs,
    "Driven",
  );
  await updateAbility(page, actorId, "Athletics", { rating: 4, pool: 1 });
  await sheet.getByRole("button", { name: "Refresh…" }).click();
  const regain = sheet.getByTestId("refresh-panel");
  await regain.getByText("2", { exact: true }).click();
  await regain.getByRole("textbox").fill("Followed my Drive");
  await regain.getByRole("button", { name: /^Regain/ }).click();
  await expect(regain).toHaveCount(0);
  const card = lastChatMessage(player);
  await expect(card).toContainText("Followed my Drive");
  await expect(card.getByTestId("refreshed-pools")).toHaveText(
    "Athletics +2 (1 → 3)",
  );
  expect(await poolOf(page, actorId, "Athletics")).toBe(3);

  // only as many as are missing
  await sheet.getByRole("button", { name: "Refresh…" }).click();
  await expect(
    regain.getByRole("radio", { name: "2", exact: true }),
  ).toBeDisabled();
  await regain.getByRole("button", { name: /^Regain/ }).click();
  await expect.poll(() => poolOf(page, actorId, "Athletics")).toBe(4);
  await expect(sheet.getByRole("button", { name: "Refresh…" })).toBeDisabled();

  // the player can take it back themselves
  await card.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => poolOf(page, actorId, "Athletics")).toBe(3);
});

test.describe("with the canvas", () => {
  // (Foundry also needs one for a logged-in player's ownership to change)
  test.use({ canvas: true });

  test("a card about someone else's character doesn't count, and can't be undone", async ({
    page,
    joinAs,
  }) => {
    const victimId = await createTiredPC(page, "Mark");
    const { player } = await setUpPlayerTest(page, joinAs, "Haven forger");
    await setSettings(page, { havenRefreshCount: 3 });
    await player.evaluate(async (victimId) => {
      const actor = game.actors.get(victimId)!;
      await ChatMessage.create({
        type: "refresh",
        content: '<div class="investigator-ability-test"></div>',
        system: {
          kind: "haven",
          actorUuid: actor.uuid,
          actorName: "Mark",
          img: "",
          abilities: [
            {
              id: actor.items.getName("Athletics")!.id,
              name: "Athletics",
              before: 0,
              after: 99,
            },
          ],
        },
      } as never);
    }, victimId);
    const card = lastChatMessage(page);
    await expect(card.getByTestId("refreshed-pools")).toBeVisible();
    const undo = card.getByRole("button", { name: "Undo" });
    await expect(undo).toHaveCount(0);
    const sheet = await openSheet(page, `Actor.${victimId}`);
    await sheet.getByRole("button", { name: "Safe Haven" }).click();
    const panel = sheet.getByTestId("safe-haven-panel");
    await expect(panel).toBeVisible();
    await expect(panel.getByText("Last used")).toHaveCount(0);

    // it follows who owns them
    const playerId = await player.evaluate(() => game.user.id);
    await giveOwnership(page, victimId, playerId);
    await expect(undo).toBeVisible();
    await expect(panel.getByText("Last used")).toBeVisible();
    await giveOwnership(page, victimId, playerId, "NONE");
    await expect(undo).toHaveCount(0);
    await expect(panel.getByText("Last used")).toHaveCount(0);
  });

  test("undoing doesn't touch the base actor of a token that's since been linked", async ({
    page,
  }) => {
    const actorId = await createActor(page, { name: "Guard", type: "npc" });
    await updateAbility(page, actorId, "Health", { rating: 6, pool: 1 });
    const [tokenId] = await createSceneWithTokens(page, [actorId]);
    const uuid = await page.evaluate(
      (tokenId) =>
        canvas!.scene!.tokens.get(tokenId)!.actor!.items.getName("Health")!
          .uuid,
      tokenId,
    );
    const sheet = await openSheet(page, uuid);
    await sheet.getByRole("button", { name: "Refresh…" }).click();
    await sheet.getByRole("button", { name: /^Regain/ }).click();
    const undo = lastChatMessage(page).getByRole("button", { name: "Undo" });
    await expect(undo).toBeVisible();
    expect(await poolOf(page, actorId, "Health")).toBe(1);

    await updateAbility(page, actorId, "Health", { pool: 5 });
    await page.evaluate(async (tokenId) => {
      await canvas!.scene!.tokens.get(tokenId)!.update({ actorLink: true });
    }, tokenId);
    // the card may not have noticed
    if (await undo.isVisible()) await undo.click();
    await page.waitForTimeout(250);
    expect(await poolOf(page, actorId, "Health")).toBe(5);
  });
});

test("a full refresh says what it'll do first", async ({ page }) => {
  const actorId = await createTiredPC(page, "Weary");
  await updateAbility(page, actorId, "Athletics", { rating: 8, pool: 3 });
  const sheet = await openAbilitySheet(page, actorId, "Athletics");
  await sheet.getByRole("button", { name: "Refresh…" }).click();
  await sheet.getByRole("textbox", { name: "Reason" }).fill("A long rest");
  await sheet.getByRole("button", { name: "Full Refresh (3 → 8)" }).click();
  await expect(sheet.getByTestId("refresh-panel")).toHaveCount(0);
  await expect.poll(() => poolOf(page, actorId, "Athletics")).toBe(8);
  // and says so in chat
  const card = lastChatMessage(page).getByTestId("refresh-card");
  await expect(card).toContainText("A long rest");
  await expect(card.getByTestId("refreshed-pools")).toHaveText(
    "Athletics +5 (3 → 8)",
  );
  await expect(sheet.getByRole("button", { name: "Refresh…" })).toBeDisabled();
});

test("regaining points on an ability with few of them", async ({ page }) => {
  const actorId = await createTiredPC(page, "Shy");
  await updateAbility(page, actorId, "Firearms", { rating: 12, pool: 2 });
  const sheet = await openAbilitySheet(page, actorId, "Firearms");
  await sheet.getByRole("button", { name: "Refresh…" }).click();
  const regain = sheet.getByTestId("refresh-panel");
  await regain.getByRole("combobox").selectOption("9");
  await regain.getByRole("button", { name: /^Regain/ }).click();
  await expect.poll(() => poolOf(page, actorId, "Firearms")).toBe(11);
  await expect(lastChatMessage(page)).toContainText("Points regained");
});

test("only the GMs hear about an NPC's refresh, and nobody about one in a compendium", async ({
  page,
}) => {
  const actorId = await createActor(page, { name: "Lurker", type: "npc" });
  await updateAbility(page, actorId, "Health", { rating: 6, pool: 1 });
  const sheet = await openAbilitySheet(page, actorId, "Health");
  await sheet.getByRole("button", { name: "Refresh…" }).click();
  await sheet.getByRole("button", { name: /^Full Refresh/ }).click();
  await expect.poll(() => poolOf(page, actorId, "Health")).toBe(6);
  const state = await page.evaluate(() => {
    const message = game.messages.contents.at(-1)!;
    return {
      count: game.messages.size,
      toGMs:
        message.whisper.length > 0 &&
        message.whisper.every((id) => game.users.get(String(id))?.isGM),
    };
  });
  expect(state.toGMs).toBe(true);

  const uuid = await page.evaluate(async (actorId) => {
    const pack =
      await foundry.documents.collections.CompendiumCollection.createCompendium(
        { type: "Actor", label: "Lurkers" },
      );
    const source = game.actors.get(actorId)!.toObject();
    const actor = await Actor.create(source, {
      pack: pack.collection,
    });
    const health = (actor as unknown as Actor).items.getName("Health")!;
    await health.update({ system: { pool: 2 } });
    return health.uuid;
  }, actorId);
  const packed = await openSheet(page, uuid);
  await packed.getByRole("button", { name: "Refresh…" }).click();
  await packed.getByRole("button", { name: /^Full Refresh/ }).click();
  await expect(packed.getByTestId("pool-value")).toHaveText("6");
  expect(await page.evaluate(() => game.messages.size)).toBe(state.count);
});
