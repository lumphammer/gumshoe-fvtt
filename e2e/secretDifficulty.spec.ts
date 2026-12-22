import { getPool, openAbilitySheet, setUpPlayerTest } from "./abilityTests.ts";
import {
  expect,
  forceDice,
  lastChatMessage,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";

// Abilities whose Difficulty players never see, even where the world shows
// them: Trail of Cthulhu 2e's Sense Trouble (PG p. 66)

test("a player's test asks the GM, who keeps the Difficulty to themselves", async ({
  page,
  joinAs,
}) => {
  await setSettings(page, {
    hideTestDifficulty: false,
    defaultTestDifficulty: 4,
  });
  const { actorId, player, sheet } = await setUpPlayerTest(
    page,
    joinAs,
    "Watcher",
  );
  const picker = sheet.getByTestId("test-difficulty-picker");
  await expect(picker).toHaveValue("4");
  await updateAbility(page, actorId, "Athletics", {
    alwaysHideDifficulty: true,
  });
  await expect(picker).toHaveCount(0);
  await expect(sheet.getByTestId("secret-difficulty")).toHaveText(
    "The GM sets it, in secret",
  );

  await sheet.locator("label", { hasText: /^1$/ }).click();
  await sheet.getByRole("button", { name: "Test", exact: true }).click();
  await expect.poll(() => getPool(page, actorId)).toBe(3);
  const dialog = page.locator(".application.dialog", {
    hasText: "Watcher is testing Athletics.",
  });
  await dialog.getByRole("combobox").selectOption("5");
  await forceDice(page, 4);
  await dialog.getByRole("button", { name: "Roll", exact: true }).click();

  const playerCard = lastChatMessage(player);
  await expect(playerCard.getByTestId("test-outcome")).toHaveText("Success");
  await expect(playerCard.getByTestId("test-difficulty")).toHaveCount(0);
  // still hidden when the GM changes it
  const input = lastChatMessage(page).getByTestId("test-difficulty-input");
  await expect(input).toHaveValue("5");
  await input.selectOption("6");
  await expect(playerCard.getByTestId("test-outcome")).toHaveText("Failure");
  await expect(playerCard.getByTestId("test-difficulty")).toHaveCount(0);
});

test("the GM picks it as usual, and players don't see it", async ({
  page,
  joinAs,
}) => {
  await setSettings(page, {
    hideTestDifficulty: false,
    defaultTestDifficulty: 4,
  });
  const { actorId, player } = await setUpPlayerTest(page, joinAs, "Lookout");
  await updateAbility(page, actorId, "Athletics", {
    alwaysHideDifficulty: true,
  });
  const sheet = await openAbilitySheet(page, actorId, "Athletics");
  await expect(sheet.getByTestId("test-difficulty-picker")).toHaveValue("4");
  await forceDice(page, 6);
  await sheet.getByRole("button", { name: "Test", exact: true }).click();
  await expect(
    lastChatMessage(page).getByTestId("test-difficulty-input"),
  ).toHaveValue("4");
  const playerCard = lastChatMessage(player);
  await expect(playerCard.getByTestId("test-outcome")).toHaveText(
    "Successful 6!",
  );
  await expect(playerCard.getByTestId("test-difficulty")).toHaveCount(0);
});

test("it's set on the ability's sheet", async ({ page, joinAs }) => {
  const { actorId } = await setUpPlayerTest(page, joinAs, "Sentry");
  const sheet = await openAbilitySheet(page, actorId, "Athletics");
  await sheet
    .locator('.window-header [data-action="toggleSheetSettings"]')
    .click();
  await sheet
    .getByText("Always hide the Difficulty from players?", { exact: true })
    .click();
  await expect
    .poll(() =>
      page.evaluate(
        (actorId) =>
          (
            game.actors.get(actorId)!.items.getName("Athletics")!
              .system as unknown as { alwaysHideDifficulty: boolean }
          ).alwaysHideDifficulty,
        actorId,
      ),
    )
    .toBe(true);
});

test("players can't turn it off", async ({ page, joinAs }) => {
  const { actorId, sheet } = await setUpPlayerTest(page, joinAs, "Cheat");
  await updateAbility(page, actorId, "Athletics", {
    alwaysHideDifficulty: true,
  });
  await sheet
    .locator('.window-header [data-action="toggleSheetSettings"]')
    .click();
  await expect(
    sheet.getByRole("switch", {
      name: "Always hide the Difficulty from players?",
    }),
  ).toBeDisabled();
  // but they can change the rest
  await expect(
    sheet.getByRole("switch", { name: "Occupational?" }),
  ).toBeEnabled();
});
