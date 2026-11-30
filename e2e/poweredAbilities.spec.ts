import type { Page } from "@playwright/test";

import {
  createActor,
  expect,
  forceDice,
  lastChatMessage,
  openSheet,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";

async function getPool(page: Page, actorId: string, abilityName: string) {
  return page.evaluate(
    ({ actorId, abilityName }) =>
      (
        game.actors.get(actorId)!.items.getName(abilityName)!
          .system as unknown as { pool: number }
      ).pool,
    { actorId, abilityName },
  );
}

async function openAbilitySheet(page: Page, actorId: string, name: string) {
  const id = await page.evaluate(
    ({ actorId, name }) => game.actors.get(actorId)!.items.getName(name)!.id,
    { actorId, name },
  );
  return openSheet(page, `Actor.${actorId}.Item.${id}`);
}

/** a psychic, with Driving powered by Athletics (as Telekinesis by Psi) */
async function createPsychic(page: Page, name: string) {
  const actorId = await createActor(page, { name, type: "pc" });
  await updateAbility(page, actorId, "Athletics", { rating: 4, pool: 4 });
  await updateAbility(page, actorId, "Driving", {
    rating: 2,
    pool: 2,
    poweredBy: "Athletics",
    activationCost: 2,
  });
  return actorId;
}

test("testing a powered ability pays its activation cost, and can spend from its powering pool", async ({
  page,
}) => {
  const actorId = await createPsychic(page, "Medium");
  const sheet = await openAbilitySheet(page, actorId, "Driving");
  const poweringRow = sheet
    .locator("label", { hasText: /^Athletics/ })
    .locator("xpath=following-sibling::div[1]");
  await expect(sheet.getByTestId("activation-cost")).toHaveText(
    "2 to activate",
  );
  // 4 points, 2 of them to activate
  await expect(poweringRow.getByRole("radio", { name: "2" })).toBeEnabled();
  await expect(poweringRow.getByRole("radio", { name: "3" })).toBeDisabled();

  // the name opens the powering ability's sheet, without picking a spend
  await sheet.getByText("Athletics", { exact: true }).click();
  const isAthleticsSheetOpen = () =>
    page.evaluate(
      (actorId) =>
        game.actors.get(actorId)!.items.getName("Athletics")!.sheet!.rendered,
      actorId,
    );
  await expect.poll(isAthleticsSheetOpen).toBe(true);
  await expect(poweringRow.getByRole("radio", { name: "0" })).toBeChecked();
  await page.evaluate(
    (actorId) =>
      game.actors.get(actorId)!.items.getName("Athletics")!.sheet!.close(),
    actorId,
  );
  await expect.poll(isAthleticsSheetOpen).toBe(false);

  await poweringRow.getByText("1", { exact: true }).click();
  await forceDice(page, 6);
  await sheet.getByRole("button", { name: "Test", exact: true }).click();
  const card = lastChatMessage(page);
  await expect(card.getByTestId("powering-draw")).toHaveText(
    "Athletics: 2 to activate, +1",
  );
  // the activation cost doesn't add to the roll
  await expect(card.locator(".dice-total")).toHaveText("7");
  await expect.poll(() => getPool(page, actorId, "Athletics")).toBe(1);
  expect(await getPool(page, actorId, "Driving")).toBe(2);

  // too little left to activate it again
  await expect(
    sheet.getByRole("button", { name: "Test", exact: true }),
  ).toBeDisabled();
  await expect(
    sheet.getByText("Driving needs 2 Athletics to activate."),
  ).toBeVisible();

  // a simple spend isn't a use: it costs nothing to activate
  await sheet
    .locator("label", { hasText: /^Driving$/ })
    .locator("xpath=following-sibling::div[1]")
    .getByText("1", { exact: true })
    .click();
  await sheet.getByRole("button", { name: "Simple Spend" }).click();
  await expect.poll(() => getPool(page, actorId, "Driving")).toBe(1);
  expect(await getPool(page, actorId, "Athletics")).toBe(1);
});

test("a test which takes a powering pool which exhausts its owner to 0 warns first", async ({
  page,
}) => {
  await setSettings(page, { useExhaustion: true });
  const actorId = await createPsychic(page, "Sensitive");
  await updateAbility(page, actorId, "Athletics", {
    pool: 3,
    exhaustsAtZero: true,
  });
  const warning =
    "This test takes the last Athletics points, and will leave Sensitive Exhausted.";

  const sheet = await openAbilitySheet(page, actorId, "Driving");
  await expect(sheet.getByText(warning)).toHaveCount(0);
  await sheet
    .locator("label", { hasText: /^Athletics/ })
    .locator("xpath=following-sibling::div[1]")
    .getByText("1", { exact: true })
    .click();
  await expect(sheet.getByText(warning)).toBeVisible();

  await sheet.getByRole("button", { name: "Test", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(
        (actorId) => game.actors.get(actorId)!.statuses.has("exhausted"),
        actorId,
      ),
    )
    .toBe(true);
});

test("cards from before draws still show their Bond spends", async ({
  page,
}) => {
  const draws = await page.evaluate(async () => {
    const message = (await ChatMessage.create({
      type: "abilityTest",
      // the marker the card renders into
      content: '<div class="investigator-ability-test"></div>',
      system: {
        abilityName: "Stability",
        bondSpends: [{ id: "x", name: "Mom", spend: 2 }],
      },
    } as never)) as unknown as { system: { draws: unknown[] } };
    return message.system.draws;
  });
  expect(draws).toEqual([
    { kind: "bond", id: "x", name: "Mom", spend: 2, addsToRoll: true },
  ]);
  await expect(lastChatMessage(page).getByTestId("bond-spends")).toHaveText(
    "Bonds: Mom 2",
  );
});
