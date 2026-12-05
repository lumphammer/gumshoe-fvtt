import { getPool, setUpPlayerTest } from "./abilityTests.ts";
import {
  createActor,
  expect,
  forceDice,
  lastChatMessage,
  setSettings,
  test,
  updateAbility,
  waitForGameReady,
} from "./foundry.ts";

// What becomes of a player's request for a Difficulty: cancelled, rolled
// blind, held up by Dice So Nice, or left rolling by someone who went away

test("cancelling a request only gives back points its author could have taken", async ({
  page,
  joinAs,
}) => {
  await setSettings(page, {
    hideTestDifficulty: false,
    defaultTestDifficulty: null,
  });
  const { player, sheet } = await setUpPlayerTest(page, joinAs, "Forger");
  const victimId = await createActor(page, { name: "Victim", type: "pc" });
  await updateAbility(page, victimId, "Athletics", { rating: 4, pool: 1 });

  await sheet.getByRole("button", { name: "Test", exact: true }).click();
  const playerCard = lastChatMessage(player);
  await expect(playerCard.getByTestId("test-requested")).toBeVisible();
  // the player wrote the card, so they can change what it says it took
  await player.evaluate(async (victimId) => {
    const message = game.messages.contents.at(-1)!;
    const ability = game.actors.get(victimId)!.items.getName("Athletics")!;
    await message.update({
      system: { abilityUuid: ability.uuid, spend: 3 },
    });
  }, victimId);
  await lastChatMessage(player)
    .getByRole("button", { name: "Cancel test" })
    .click();
  await expect(
    lastChatMessage(player).getByTestId("test-cancelled"),
  ).toBeVisible();
  // the refund would follow the cancellation: give it time to go wrong
  await page.waitForTimeout(1000);
  expect(await getPool(page, victimId)).toBe(1);
});

test("a blind request goes to the GM, who rolls it blind", async ({
  page,
  joinAs,
}) => {
  await setSettings(page, {
    hideTestDifficulty: false,
    defaultTestDifficulty: null,
  });
  const { player, sheet } = await setUpPlayerTest(page, joinAs, "Mole");
  await player.evaluate(() =>
    game.settings.set("core", "messageMode", "blind"),
  );
  const dialog = page.locator(".application.dialog", {
    hasText: "Mole is testing Athletics.",
  });

  await sheet.getByRole("button", { name: "Test", exact: true }).click();
  // whoever asked can still see it, so they could withdraw it
  await expect(
    lastChatMessage(player).getByRole("button", { name: "Cancel test" }),
  ).toBeVisible();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Roll", exact: true }).click();
  await expect(lastChatMessage(page).getByTestId("test-outcome")).toBeVisible();
  await expect
    .poll(() => player.evaluate(() => game.messages.contents.at(-1)!.blind))
    .toBe(true);
  await expect(lastChatMessage(player).getByTestId("test-outcome")).toHaveCount(
    0,
  );
  await player.evaluate(() =>
    game.settings.set("core", "messageMode", "public"),
  );
});

test("while Dice So Nice shows the dice, the request stays up with nothing to click", async ({
  page,
  joinAs,
}) => {
  await setSettings(page, {
    hideTestDifficulty: false,
    defaultTestDifficulty: null,
  });
  const { player, sheet } = await setUpPlayerTest(page, joinAs, "Patient");
  // a stand-in Dice So Nice on the GM's client, whose dice roll until we say
  await page.evaluate(() => {
    const w = window as unknown as { releaseDice?: () => void };
    (game as unknown as { dice3d: unknown }).dice3d = {
      showForRoll: () =>
        new Promise<boolean>((resolve) => {
          w.releaseDice = () => resolve(true);
        }),
    };
  });
  try {
    const dialog = page.locator(".application.dialog", {
      hasText: "Patient is testing Athletics.",
    });
    await sheet.getByRole("button", { name: "Test", exact: true }).click();
    await expect(dialog).toBeVisible();
    await forceDice(page, 5);
    await dialog.getByRole("button", { name: "Roll", exact: true }).click();

    const playerCard = lastChatMessage(player);
    await expect(playerCard.getByTestId("test-rolling")).toBeVisible();
    await expect(
      playerCard.getByRole("button", { name: "Cancel test" }),
    ).toBeDisabled();
    const gmCard = lastChatMessage(page);
    await expect(gmCard.getByTestId("test-request-difficulty")).toBeDisabled();
    await expect(
      gmCard.getByRole("button", { name: "Roll", exact: true }),
    ).toBeDisabled();

    await page.evaluate(() =>
      (window as unknown as { releaseDice: () => void }).releaseDice(),
    );
    await expect(playerCard.getByTestId("test-outcome")).toHaveText("Success");
    // Dice So Nice mustn't roll them again
    expect(
      await page.evaluate(
        () => game.messages.contents.at(-1)!.flags["dice-so-nice"]?.skip,
      ),
    ).toBe(true);
  } finally {
    await page.evaluate(() => {
      delete (game as unknown as { dice3d?: unknown }).dice3d;
    });
  }
});

test("a test left rolling by a GM who went away goes back to waiting", async ({
  page,
  joinAs,
}) => {
  await setSettings(page, {
    hideTestDifficulty: false,
    defaultTestDifficulty: null,
  });
  const { player, sheet } = await setUpPlayerTest(page, joinAs, "Stranded");
  const dialog = page.locator(".application.dialog", {
    hasText: "Stranded is testing Athletics.",
  });
  await sheet.getByRole("button", { name: "Test", exact: true }).click();
  await expect(dialog).toBeVisible();
  const playerId = await player.evaluate(() => game.user.id);
  const setRolling = (rollingUserId: string) =>
    page.evaluate(async (rollingUserId) => {
      await game.messages.contents.at(-1)!.update({
        system: { status: "rolling", rollingUserId },
      });
    }, rollingUserId);
  const someoneLeaves = () =>
    page.evaluate(() => {
      Hooks.callAll("userConnected", game.users.contents[0], false);
    });
  const playerCard = lastChatMessage(player);

  // the player's still here, so they may still be rolling it
  await setRolling(playerId);
  await expect(playerCard.getByTestId("test-rolling")).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await someoneLeaves();
  await page.waitForTimeout(500);
  await expect(playerCard.getByTestId("test-rolling")).toBeVisible();

  // as if a GM who's gone had started rolling it
  await setRolling("nobodyHere00000");
  await someoneLeaves();

  await expect(playerCard.getByTestId("test-requested")).toBeVisible();
  await expect(
    playerCard.getByRole("button", { name: "Cancel test" }),
  ).toBeEnabled();
  // and the GM is asked again
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel test" }).click();
  await expect(playerCard.getByTestId("test-cancelled")).toBeVisible();
});

test("a player who reloads while rolling with no GM gets their test back", async ({
  page,
  joinAs,
}) => {
  await setSettings(page, {
    hideTestDifficulty: false,
    defaultTestDifficulty: null,
  });
  const { player, sheet } = await setUpPlayerTest(page, joinAs, "Reloader");
  await sheet.getByRole("button", { name: "Test", exact: true }).click();
  await expect(
    lastChatMessage(player).getByTestId("test-requested"),
  ).toBeVisible();
  const playerId = await player.evaluate(() => game.user.id);

  // the GM's client stands back, as if no GM were here
  await page.evaluate(() => {
    Object.defineProperty(game.user, "isActiveGM", {
      get: () => false,
      configurable: true,
    });
  });
  try {
    // the player's page was rolling it
    await page.evaluate(async (playerId) => {
      await game.messages.contents.at(-1)!.update({
        system: { status: "rolling", rollingUserId: playerId },
      });
    }, playerId);
    await expect(
      lastChatMessage(player).getByTestId("test-rolling"),
    ).toBeVisible();
    await player.reload();
    await waitForGameReady(player);

    const playerCard = lastChatMessage(player);
    await expect(playerCard.getByTestId("test-requested")).toBeVisible();
    await expect(
      playerCard.getByRole("button", { name: "Cancel test" }),
    ).toBeEnabled();
  } finally {
    await page.evaluate(() => {
      delete (game.user as { isActiveGM?: boolean }).isActiveGM;
    });
  }
});
