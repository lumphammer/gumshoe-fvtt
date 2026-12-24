import type { Page } from "@playwright/test";

import { expectToStandOut, getPool, setUpPlayerTest } from "./abilityTests.ts";
import {
  createActor,
  createOwnedItem,
  createSceneWithTokens,
  expect,
  forceDice,
  openSheet,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";

// Continuing challenges: a running total over several tests (Trail of Cthulhu
// 2e, PG p. 85)

const challengeCard = (page: Page) =>
  page.locator("#chat").getByTestId("challenge-card").last();

const testWindow = (page: Page, name: string) =>
  page.locator(".application", {
    has: page.locator(".window-title", { hasText: name }),
  });

/** Post a card, without the prompt */
async function startChallenge(page: Page, system: object) {
  await page.evaluate(async (system) => {
    await ChatMessage.create({
      type: "challenge",
      content: '<div class="investigator-ability-test"></div>',
      system,
    } as never);
  }, system);
}

/** Make a test in the window that's open */
async function makeTest(page: Page, name: string, spend: number, die: 1 | 3) {
  const panel = testWindow(page, name);
  await panel.locator("label", { hasText: new RegExp(`^${spend}$`) }).click();
  await forceDice(page, die);
  await panel.getByRole("button", { name: "Test", exact: true }).click();
  await expect(panel).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
  await setSettings(page, { hideTestDifficulty: false });
});

test("each success adds its margin plus 1, until it's overcome", async ({
  page,
  joinAs,
}) => {
  const { actorId: letitia, player } = await setUpPlayerTest(
    page,
    joinAs,
    "Letitia",
  );
  const martin = await createActor(page, { name: "Martin", type: "pc" });
  await updateAbility(page, martin, "Athletics", { rating: 4, pool: 4 });
  const name = "Push the sarcophagus";
  await startChallenge(page, {
    name,
    challengeDifficulty: 6,
    abilityNames: ["Athletics"],
  });
  const card = challengeCard(page);
  await expect(card.getByTestId("challenge-total")).toHaveText("0 of 6");
  await expectToStandOut(card, true);

  // Martin spends 2, and rolls a 1. (The GM can play anyone.)
  await card.getByRole("button", { name: "Make a test" }).click();
  await testWindow(page, name)
    .getByRole("combobox", { name: "Who's testing?" })
    .selectOption({ label: "Martin" });

  // meanwhile, Letitia spends 3, and rolls a 3
  const playersCard = challengeCard(player);
  await playersCard.getByRole("button", { name: "Make a test" }).click();
  const panel = testWindow(player, name);
  await expect(panel.getByTestId("set-difficulty")).toHaveText("4");
  await expect(panel.getByTestId("test-difficulty-picker")).toHaveCount(0);
  await expect(panel.getByRole("button", { name: "Simple Spend" })).toHaveCount(
    0,
  );
  await makeTest(player, name, 3, 3);
  await expect(card.getByTestId("challenge-total")).toHaveText("3 of 6");
  await expect(playersCard.getByTestId("challenge-contribution")).toHaveText([
    "Letitia+3",
  ]);
  expect(await getPool(page, letitia)).toBe(1);

  // which doesn't get in Martin's way
  await makeTest(page, name, 2, 1);
  await expect(card.getByTestId("challenge-contribution")).toHaveText([
    "Letitia+3",
    "MartinFailure",
  ]);
  await expect(card.getByTestId("challenge-total")).toHaveText("3 of 6");

  // the GM makes Martin's easier: 3 beats a 2, by 1
  await page
    .locator("#chat")
    .getByTestId("test-difficulty-input")
    .last()
    .selectOption("2");
  await expect(card.getByTestId("challenge-total")).toHaveText("5 of 6");

  // a setback, and some help
  const adjustment = card.getByRole("spinbutton", {
    name: "Adjust the total by",
  });
  await adjustment.fill("-2");
  await card.getByRole("button", { name: "Adjust" }).click();
  await expect(card.getByTestId("challenge-total")).toHaveText("3 of 6");
  await adjustment.fill("5");
  await card.getByRole("button", { name: "Adjust" }).click();
  await expect(playersCard.getByTestId("challenge-adjustment")).toHaveText(
    "Adjusted by the GM+3",
  );
  await expect(playersCard.getByTestId("challenge-outcome")).toHaveText(
    "Challenge overcome",
  );
  await expectToStandOut(card, false);
  await expect(
    playersCard.getByRole("button", { name: "Make a test" }),
  ).toHaveCount(0);
});

test("with the numbers hidden, players only see how the tests went", async ({
  page,
  joinAs,
}) => {
  const { player } = await setUpPlayerTest(page, joinAs, "Boothroyd");
  const name = "Climb the plateau";
  await startChallenge(page, {
    name,
    challengeDifficulty: 20,
    testDifficulty: 5,
    hidden: true,
  });
  const card = challengeCard(player);
  await expect(card).toContainText("Any General ability");
  await expect(card.getByTestId("challenge-total")).toHaveCount(0);
  await expect(card).not.toContainText("5");
  await card.getByRole("button", { name: "Make a test" }).click();
  const panel = testWindow(player, name);
  await panel
    .getByRole("combobox", { name: "Ability" })
    .selectOption("Athletics");
  await expect(panel.getByTestId("secret-difficulty")).toBeVisible();
  await makeTest(player, name, 2, 3);
  await expect(card.getByTestId("challenge-contribution")).toHaveText(
    "Boothroyd, AthleticsSuccess",
  );
  await expect(
    player.locator("#chat").getByTestId("test-difficulty"),
  ).toHaveCount(0);
  const gmCard = challengeCard(page);
  await expect(gmCard.getByTestId("challenge-total")).toHaveText("1 of 20");

  // the GM can stop it, or carry on
  await gmCard.getByRole("button", { name: "End challenge" }).click();
  await expect(card.getByTestId("challenge-outcome")).toHaveText(
    "Challenge ended",
  );
  await expect(card.getByRole("button", { name: "Make a test" })).toHaveCount(
    0,
  );
  await gmCard.getByRole("button", { name: "Carry on with it" }).click();
  await expect(card.getByRole("button", { name: "Make a test" })).toBeVisible();
});

test("the total doesn't give a blind roll away", async ({ page, joinAs }) => {
  const { player } = await setUpPlayerTest(page, joinAs, "Mabel");
  const name = "Hold the door";
  await startChallenge(page, {
    name,
    challengeDifficulty: 12,
    abilityNames: ["Athletics"],
  });
  await player.evaluate(() =>
    game.settings.set("core", "messageMode" as never, "blind" as never),
  );
  const card = challengeCard(player);
  await card.getByRole("button", { name: "Make a test" }).click();
  await makeTest(player, name, 3, 3);
  await expect(challengeCard(page).getByTestId("challenge-total")).toHaveText(
    "3 of 12",
  );
  const isSecret = async () => {
    await expect(card.getByTestId("challenge-contribution")).toHaveText(
      "MabelSecret",
    );
    await expect(card.getByTestId("challenge-total")).toHaveText("0 + ? of 12");
  };
  await isSecret();
  // nor does deleting it
  await page.evaluate(async () => {
    await game.messages.contents
      .findLast(({ type }) => (type as string) === "abilityTest")!
      .delete();
  });
  await page
    .locator("#chat")
    .getByRole("button", { name: "End challenge" })
    .last()
    .click();
  await expect(card.getByTestId("challenge-outcome")).toBeVisible();
  await isSecret();
});

test("a test still being made when the GM ends it doesn't win it", async ({
  page,
  joinAs,
}) => {
  const { player } = await setUpPlayerTest(page, joinAs, "Oscar");
  const name = "Break the wall";
  await startChallenge(page, {
    name,
    challengeDifficulty: 1,
    abilityNames: ["Athletics"],
  });
  const card = challengeCard(page);
  // hold up the test's message until it's ended
  await player.evaluate(() => {
    const create = ChatMessage.create.bind(ChatMessage);
    ChatMessage.create = (async (...args: Parameters<typeof create>) => {
      await new Promise((resolve) => {
        Hooks.once("updateChatMessage", resolve);
      });
      return create(...args);
    }) as typeof ChatMessage.create;
  });
  await challengeCard(player)
    .getByRole("button", { name: "Make a test" })
    .click();
  await makeTest(player, name, 3, 3);
  await card.getByRole("button", { name: "End challenge" }).click();
  await expect(card.getByTestId("challenge-total")).toHaveText("3 of 1");
  await expect(card.getByTestId("challenge-outcome")).toHaveText(
    "Challenge ended",
  );
});

test("the GM starts one from the party sheet", async ({ page }) => {
  const party = await createActor(page, { name: "The Party", type: "party" });
  const dowser = await createActor(page, { name: "Dowser", type: "pc" });
  await createOwnedItem(page, dowser, {
    name: "Dowsing",
    type: "generalAbility",
    system: { alwaysHideDifficulty: true },
  });
  const sheet = await openSheet(page, `Actor.${party}`);
  await sheet.getByRole("button", { name: "Challenge" }).click();
  const dialog = page.locator(".application.dialog");
  // its Difficulty is always a secret, so the challenge's numbers are too
  await expect(dialog.getByLabel("Hide the numbers")).not.toBeChecked();
  await dialog
    .getByRole("combobox", { name: "Abilities" })
    .selectOption("Dowsing");
  await dialog.getByRole("button", { name: "Start challenge" }).click();
  const card = challengeCard(page);
  await expect(card).toContainText("Continuing challenge");
  await expect(card).toContainText("Dowsing");
  // the GM sees them anyway
  await expect(card.getByTestId("challenge-total")).toHaveText("0 of 12");
  expect(
    await page.evaluate(() => {
      const { system } = game.messages.contents.at(-1)!;
      return (system as { hidden?: boolean }).hidden;
    }),
  ).toBe(true);
});

test.describe("with the canvas", () => {
  test.use({ canvas: true });

  test("the GM starts one from the token controls", async ({ page }) => {
    const bruno = await createActor(page, { name: "Bruno", type: "pc" });
    // (Foundry ignores the controls until a scene's drawn)
    await createSceneWithTokens(page, [bruno]);
    await page
      .getByRole("button", { name: "Start a continuing challenge" })
      .click();
    const dialog = page.locator(".application.dialog");
    await dialog.getByLabel("Name").fill("Cross the ice");
    await dialog.getByLabel("Challenge Difficulty").fill("15");
    await dialog.getByLabel("Difficulty of each test").selectOption("5");
    await dialog.locator("multi-select select").selectOption("Athletics");
    await dialog.locator("multi-select select").selectOption("Driving");
    await dialog.getByRole("button", { name: "Start challenge" }).click();
    const card = challengeCard(page);
    await expect(card).toContainText("Cross the ice");
    await expect(card).toContainText("Athletics or Driving");
    await expect(card).toContainText("Difficulty 5");
    await expect(card.getByTestId("challenge-total")).toHaveText("0 of 15");
  });
});
