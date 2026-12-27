import type { Locator, Page } from "@playwright/test";

import {
  expectToStandOut,
  getPool,
  openAbilitySheet,
  setUpPlayerTest,
} from "./abilityTests.ts";
import {
  createActor,
  expect,
  forceDice,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";

// Tests made together: piggybacking and cooperation (Trail of Cthulhu 2e, PG
// p. 85)

const groupCard = (page: Page) => page.getByTestId("group-test-card").last();

const testCard = (page: Page) =>
  page
    .locator(".chat-message:has([data-testid='test-spend'], .dice-total)")
    .last();

async function makeHelper(page: Page, name: string, pool: number) {
  const actorId = await createActor(page, { name, type: "pc" });
  await updateAbility(page, actorId, "Athletics", { rating: 4, pool });
  return actorId;
}

/** Join, as the GM, who plays everyone (so each test has its own names) */
async function join(card: Locator, name: string, button: string | RegExp) {
  const who = card.getByRole("combobox", { name: "Who's joining?" });
  // with only one left, there's nothing to pick
  if ((await who.count()) > 0) await who.selectOption({ label: name });
  await card.getByRole("button", { name: button }).click();
  await expect(card.getByTestId("group-test-helper").last()).toContainText(
    name,
  );
}

test.beforeEach(async ({ page }) => {
  await setSettings(page, {
    hideTestDifficulty: false,
    defaultTestDifficulty: 4,
  });
});

test("piggybacking: the others pay 1 each, or make it harder", async ({
  page,
}) => {
  const hector = await makeHelper(page, "Hector", 4);
  const silas = await makeHelper(page, "Silas", 4);
  const beatrix = await makeHelper(page, "Beatrix", 0);
  const sheet = await openAbilitySheet(page, hector, "Athletics");
  await sheet.getByRole("button", { name: "Test together" }).click();
  const card = groupCard(page);
  await expect(card).toContainText("Hector is taking the lead");
  await expectToStandOut(card, true);
  // nothing's spent yet
  expect(await getPool(page, hector)).toBe(4);

  await join(card, "Silas", "Piggyback for 1 point");
  await expect.poll(() => getPool(page, silas)).toBe(3);
  await join(card, "Beatrix", "Piggyback (Difficulty +2)");
  expect(await getPool(page, beatrix)).toBe(0);

  await card.getByRole("button", { name: "Make the test" }).click();
  const panel = page.getByRole("dialog", { name: "Make the test" });
  await expect(panel.getByTestId("conditions-warning")).toContainText(
    "Piggybacking",
  );
  await expect(panel.getByRole("button", { name: "Simple Spend" })).toHaveCount(
    0,
  );
  await panel.locator("label", { hasText: /^3$/ }).click();
  await forceDice(page, 1);
  await panel.getByRole("button", { name: "Test", exact: true }).click();

  // 4 would have beaten a Difficulty of 4, if it weren't for Beatrix
  const result = testCard(page);
  await expect(result.locator(".dice-total")).toHaveText("4");
  await expect(result.getByTestId("difficulty-modifier")).toHaveText(
    "Piggybacking +2",
  );
  await expect(result.getByTestId("test-outcome")).toHaveText("Failed 1");
  expect(await getPool(page, hector)).toBe(1);
  // it's over
  await expectToStandOut(card, false);
  await expect(card.getByRole("button", { name: "Make the test" })).toHaveCount(
    0,
  );
  await expect(card.getByTestId("group-test-helper")).toHaveCount(2);
});

test("cooperation: all but 1 of a player's points help the leader", async ({
  page,
  joinAs,
}) => {
  const { actorId: lionel, player } = await setUpPlayerTest(
    page,
    joinAs,
    "Lionel",
  );
  await updateAbility(page, lionel, "Athletics", { pool: 3 });
  const morgan = await makeHelper(page, "Morgan", 4);
  const sheet = await openAbilitySheet(page, morgan, "Athletics");
  await sheet.getByRole("button", { name: "Test together" }).click();

  // the player only has Lionel to pick, and can't lead
  const card = groupCard(player);
  await expect(
    card.getByRole("combobox", { name: "Who's joining?" }),
  ).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Make the test" })).toHaveCount(
    0,
  );
  await card
    .getByRole("combobox", { name: "Points to assist with" })
    .selectOption("3");
  await card.getByRole("button", { name: "Assist (+2)" }).click();
  await expect(card.getByTestId("group-test-helper")).toContainText(
    "Lionel assists with 3, +2",
  );
  await expect.poll(() => getPool(page, lionel)).toBe(0);

  const gmCard = groupCard(page);
  await gmCard.getByRole("button", { name: "Make the test" }).click();
  const panel = page.getByRole("dialog", { name: "Make the test" });
  await panel.getByTestId("test-difficulty-picker").selectOption("6");
  await panel.locator("label", { hasText: /^4$/ }).click();
  await forceDice(page, 2);
  await panel.getByRole("button", { name: "Test", exact: true }).click();
  const result = testCard(page);
  await expect(result.locator(".dice-total")).toHaveText("8");
  await expect(result.getByTestId("test-assists")).toHaveText(
    "Assisted by Lionel +2",
  );
  await expect(result.getByTestId("test-outcome")).toHaveText("Success");
});

test("a player leads: withdrawing the test keeps the group, cancelling pays them back", async ({
  page,
  joinAs,
}) => {
  await setSettings(page, { defaultTestDifficulty: null });
  const {
    actorId: harriet,
    player,
    sheet,
  } = await setUpPlayerTest(page, joinAs, "Harriet");
  const casper = await makeHelper(page, "Casper", 4);
  await sheet.getByRole("button", { name: "Test together" }).click();
  await join(groupCard(page), "Casper", "Piggyback for 1 point");
  await expect.poll(() => getPool(page, casper)).toBe(3);

  const card = groupCard(player);
  // the player owns only the leader
  await expect(card.getByTestId("group-test-join")).toHaveCount(0);
  await card.getByRole("button", { name: "Make the test" }).click();
  const panel = player.getByRole("dialog", { name: "Make the test" });
  await panel.locator("label", { hasText: /^2$/ }).click();
  await panel.getByRole("button", { name: "Test", exact: true }).click();
  await expect.poll(() => getPool(page, harriet)).toBe(2);
  await expect(card.getByRole("button", { name: "Make the test" })).toHaveCount(
    0,
  );

  // withdrawn: only the leader's points come back
  await player
    .getByTestId("test-requested")
    .locator("..")
    .getByRole("button", { name: "Cancel test" })
    .click();
  await expect.poll(() => getPool(page, harriet)).toBe(4);
  await expect(
    card.getByRole("button", { name: "Make the test" }),
  ).toBeVisible();
  expect(await getPool(page, casper)).toBe(3);

  await card.getByRole("button", { name: "Cancel test" }).click();
  await expect(card.getByTestId("group-test-cancelled")).toBeVisible();
  await expect.poll(() => getPool(page, casper)).toBe(4);
});

test("someone can be taken out again, and gets their point back", async ({
  page,
}) => {
  const maude = await makeHelper(page, "Maude", 4);
  const barnaby = await makeHelper(page, "Barnaby", 4);
  const sheet = await openAbilitySheet(page, maude, "Athletics");
  await sheet.getByRole("button", { name: "Test together" }).click();
  const card = groupCard(page);
  await join(card, "Barnaby", "Piggyback for 1 point");
  await expect.poll(() => getPool(page, barnaby)).toBe(3);
  await card.getByRole("button", { name: "Take Barnaby out" }).click();
  await expect(card.getByTestId("group-test-helper")).toHaveCount(0);
  await expect.poll(() => getPool(page, barnaby)).toBe(4);
});

/** Send the GM's client a request the card wouldn't have offered */
async function forgeRequest(player: Page, request: object) {
  await player.evaluate((request) => {
    const card = game.messages.contents.findLast(
      ({ type }) => (type as string) === "groupTest",
    )!;
    game.socket.emit("system.investigator", {
      type: "requestGroupTest",
      request: { ...request, messageId: card.id },
    });
  }, request);
}

test("the GM's client holds players to what they may do", async ({
  page,
  joinAs,
}) => {
  const { actorId: ottilie, player } = await setUpPlayerTest(
    page,
    joinAs,
    "Ottilie",
  );
  const viola = await makeHelper(page, "Viola", 4);
  const edmund = await makeHelper(page, "Edmund", 4);
  // Ottilie's token leads to Ottilie
  const ottiliesToken = await page.evaluate(async (actorId) => {
    const scene = (await Scene.create({ name: "Together" }))!;
    const token = await game.actors.get(actorId)!.getTokenDocument();
    const [created] = await scene.createEmbeddedDocuments("Token", [
      token.toObject(),
    ]);
    return `${created.uuid}.Actor.${actorId}`;
  }, ottilie);
  const sheet = await openAbilitySheet(page, viola, "Athletics");
  await sheet.getByRole("button", { name: "Test together" }).click();
  await expect(groupCard(player)).toContainText("Viola is taking the lead");

  // not theirs to enter, to call off, or to test with
  await forgeRequest(player, {
    kind: "join",
    actorUuid: `Actor.${edmund}`,
    assist: null,
  });
  await forgeRequest(player, { kind: "cancel" });
  await forgeRequest(player, { kind: "claim", claimId: "forged" });
  // and nobody can join twice
  await forgeRequest(player, {
    kind: "join",
    actorUuid: `Actor.${ottilie}`,
    assist: null,
  });
  await forgeRequest(player, {
    kind: "join",
    actorUuid: ottiliesToken,
    assist: null,
  });
  // (they're done in order, so once this is, so are those)
  await forgeRequest(player, { kind: "leave", actorUuid: `Actor.${ottilie}` });
  await expect.poll(() => getPool(page, ottilie)).toBe(4);
  await forgeRequest(player, {
    kind: "join",
    actorUuid: ottiliesToken,
    assist: 2,
  });

  const card = groupCard(page);
  await expect(card.getByTestId("group-test-helper")).toHaveText([
    /Ottilie assists with 2, \+1/,
  ]);
  await expect.poll(() => getPool(page, ottilie)).toBe(2);
  expect(await getPool(page, edmund)).toBe(4);
  await expect(
    card.getByRole("button", { name: "Make the test" }),
  ).toBeVisible();
});

test("a test that isn't made after all gives everything back to the group", async ({
  page,
  joinAs,
}) => {
  const { actorId: ivy, player } = await setUpPlayerTest(page, joinAs, "Ivy");
  await makeHelper(page, "Clement", 4);
  const sheet = await openAbilitySheet(player, ivy, "Athletics");
  await sheet.getByRole("button", { name: "Test together" }).click();
  const card = groupCard(page);
  await join(card, "Clement", "Piggyback for 1 point");

  // a module stops the test's message
  await player.evaluate(() => {
    Hooks.once("preCreateChatMessage", () => false);
  });
  await groupCard(player)
    .getByRole("button", { name: "Make the test" })
    .click();
  const panel = player.getByRole("dialog", { name: "Make the test" });
  await panel.locator("label", { hasText: /^3$/ }).click();
  const makeButton = card.getByRole("button", { name: "Make the test" });
  await panel.getByRole("button", { name: "Test", exact: true }).click();
  await expect.poll(() => getPool(page, ivy)).toBe(4);
  await expect(makeButton).toBeVisible();

  // they're held to it while it's made, unless whoever's making it goes
  await forgeRequest(player, { kind: "claim", claimId: "mine" });
  await expect(makeButton).toHaveCount(0);
  await expect(
    card.getByRole("button", { name: "Take Clement out" }),
  ).toHaveCount(0);
  await player.close();
  await expect(makeButton).toBeVisible();
  await expect(card.getByTestId("group-test-helper")).toHaveCount(1);
});
