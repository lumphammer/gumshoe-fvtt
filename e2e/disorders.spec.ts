import type { Page } from "@playwright/test";

import {
  createActor,
  createOwnedItem,
  expect,
  forceDice,
  lastChatMessage,
  openSheet,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";
import { stabilityRulesOn } from "./stabilitySettings.ts";

// Lasting harm from losing too much Stability, and resisting it (Trail of
// Cthulhu 2e, PG p. 112; Fall of DELTA GREEN, p. 123)

async function setUpNicholls(
  page: Page,
  {
    settings = {},
    pool = 3,
    system = {},
  }: {
    settings?: Parameters<typeof setSettings>[1];
    pool?: number;
    system?: object;
  } = {},
) {
  await setSettings(page, {
    ...stabilityRulesOn,
    useDisorders: true,
    disordersName: "Mental Trauma",
    ...settings,
  });
  const actorId = await createActor(page, { name: "Nicholls", type: "pc" });
  await updateAbility(page, actorId, "Stability", { rating: 8, pool });
  const disorderId = await createOwnedItem(page, actorId, {
    name: "Shell Shock",
    type: "disorder",
    system: {
      trigger: "Sudden bangs",
      episode: "Freezes for 15 minutes",
      ...system,
    },
  });
  return { actorId, disorderId };
}

const getStability = (page: Page, actorId: string) =>
  page.evaluate(
    (actorId) =>
      (
        game.actors.get(actorId)!.items.find((i) => i.name === "Stability")!
          .system as unknown as { pool: number }
      ).pool,
    actorId,
  );

async function openPsyche(page: Page, actorId: string) {
  const sheet = await openSheet(page, `Actor.${actorId}`);
  await sheet.locator(".tab-strip > label", { hasText: "Psyche" }).click();
  return sheet;
}

test("resisting one costs only the points spent", async ({ page }) => {
  const { actorId } = await setUpNicholls(page);
  const sheet = await openPsyche(page, actorId);
  const section = sheet.getByTestId("disorders");
  await expect(section.getByRole("heading")).toHaveText("Mental Trauma");
  await expect(section.getByTestId("disorder-trigger")).toHaveText(
    "Sudden bangs",
  );
  await section.getByRole("button", { name: "Resist Shell Shock" }).click();
  const panel = sheet.getByTestId("resist-panel");
  await expect(panel).toContainText("What sets it off: Sudden bangs");
  await expect(panel).toContainText("Test Stability at Difficulty 4.");
  await expect(panel.getByTestId("conditions-warning")).toHaveCount(0);
  // more than 3 would make no difference
  await expect(panel.getByRole("radio")).toHaveCount(4);
  await panel.getByText("1", { exact: true }).click();
  await forceDice(page, 3);
  await panel.getByRole("button", { name: "Test" }).click();
  await expect(panel).toHaveCount(0);

  const card = lastChatMessage(page).getByTestId("resist-test-card");
  await expect(card).toContainText("Shell Shock");
  await expect(card).toContainText("Difficulty 4");
  await expect(card).toContainText("Stability 1");
  await expect(card.getByTestId("resist-outcome")).toHaveText("Resisted");
  await expect(card.getByTestId("resist-episode")).toHaveCount(0);
  expect(await getStability(page, actorId)).toBe(2);
});

test("failing says what happens, and loses nothing", async ({ page }) => {
  const { actorId, disorderId } = await setUpNicholls(page);
  const sheet = await openSheet(page, `Actor.${actorId}.Item.${disorderId}`);
  await forceDice(page, 3);
  await sheet.getByRole("button", { name: "Resist Shell Shock" }).click();
  await sheet
    .getByTestId("resist-panel")
    .getByRole("button", { name: "Test" })
    .click();
  const card = lastChatMessage(page).getByTestId("resist-test-card");
  await expect(card.getByTestId("resist-outcome")).toHaveText("Not resisted");
  await expect(card.getByTestId("resist-episode")).toHaveText(
    "Freezes for 15 minutes",
  );
  expect(await getStability(page, actorId)).toBe(3);
});

test("being Shaken, and the disorder itself, make it harder", async ({
  page,
}) => {
  const { actorId, disorderId } = await setUpNicholls(page, {
    settings: { useStabilityStates: true },
    pool: -2,
    system: { difficultyModifier: 1 },
  });
  const sheet = await openSheet(page, `Actor.${actorId}.Item.${disorderId}`);
  await sheet.getByRole("button", { name: "Resist Shell Shock" }).click();
  const panel = sheet.getByTestId("resist-panel");
  await expect(panel).toContainText("Difficulty 6");
  await expect(panel.getByTestId("conditions-warning")).toContainText("Shaken");
  // the GM says it's easier, this time
  const modifier = panel.getByRole("spinbutton");
  await modifier.fill("x");
  await expect(panel.getByRole("button", { name: "Test" })).toBeDisabled();
  await modifier.fill("-1");
  await expect(panel).toContainText("Difficulty 4");
  await forceDice(page, 4);
  await panel.getByRole("button", { name: "Test" }).click();
  const card = lastChatMessage(page).getByTestId("resist-test-card");
  await expect(card).toContainText("(Difficulty 4) (Shaken +1)");
  await expect(card.getByTestId("resist-outcome")).toHaveText("Resisted");
  // only for that test
  expect(
    await page.evaluate(
      ({ actorId, disorderId }) =>
        (
          game.actors.get(actorId)!.items.get(disorderId)!
            .system as unknown as { difficultyModifier: number }
        ).difficultyModifier,
      { actorId, disorderId },
    ),
  ).toBe(1);
});

test("Bond points can go on it", async ({ page }) => {
  const { actorId, disorderId } = await setUpNicholls(page, {
    settings: { useBonds: true },
    pool: 0,
  });
  const bondId = await createOwnedItem(page, actorId, {
    name: "Mom",
    type: "bond",
    system: { points: 3 },
  });
  const sheet = await openSheet(page, `Actor.${actorId}.Item.${disorderId}`);
  await sheet.getByRole("button", { name: "Resist Shell Shock" }).click();
  const panel = sheet.getByTestId("resist-panel");
  await panel
    .getByRole("radiogroup", { name: "Mom" })
    .or(panel.getByRole("group", { name: "Mom" }))
    .getByText("2", { exact: true })
    .click();
  await forceDice(page, 2);
  await panel.getByRole("button", { name: "Test" }).click();
  const card = lastChatMessage(page).getByTestId("resist-test-card");
  await expect(card).toContainText("Mom 2");
  await expect(card.getByTestId("resist-outcome")).toHaveText("Resisted");
  expect(
    await page.evaluate(
      ({ actorId, bondId }) =>
        (
          game.actors.get(actorId)!.items.get(bondId)!.system as unknown as {
            points: number;
          }
        ).points,
      { actorId, bondId },
    ),
  ).toBe(1);
});

test("a cured one is crossed out, and can come back", async ({ page }) => {
  const { actorId } = await setUpNicholls(page);
  const section = (await openPsyche(page, actorId)).getByTestId("disorders");
  await section.getByRole("button", { name: "Mark cured" }).click();
  const row = section.getByTestId("disorder-row");
  await expect(row).toHaveAttribute("aria-label", "Shell Shock (cured)");
  const resist = section.getByRole("button", { name: "Resist Shell Shock" });
  await expect(resist).toHaveCount(0);
  await section.getByRole("button", { name: "It’s come back" }).click();
  await expect(resist).toBeVisible();
});

test("one can be added, and filled in", async ({ page }) => {
  const { actorId } = await setUpNicholls(page);
  const section = (await openPsyche(page, actorId)).getByTestId("disorders");
  await section.getByRole("button", { name: "Add to Mental Trauma" }).click();
  await expect(section.getByTestId("disorder-row")).toHaveCount(2);
  const id = await page.evaluate(
    (actorId) =>
      game.actors.get(actorId)!.items.find((i) => i.name === "New Disorder")!
        .id,
    actorId,
  );
  const sheet = await openSheet(page, `Actor.${actorId}.Item.${id}`);
  await sheet.getByLabel("What sets it off").fill("The sea");
  await sheet.getByLabel("What happens if it’s not resisted").fill("Flees");
  await sheet.getByLabel("Difficulty modifier").fill("2");
  await expect
    .poll(() =>
      page.evaluate(
        ({ actorId, id }) => {
          const { trigger, episode, difficultyModifier } = game.actors
            .get(actorId)!
            .items.get(id)!.system as unknown as Record<string, unknown>;
          return { trigger, episode, difficultyModifier };
        },
        { actorId, id },
      ),
    )
    .toEqual({ trigger: "The sea", episode: "Flees", difficultyModifier: 2 });
});

test("with no name set, they're called Disorders", async ({ page }) => {
  const { actorId } = await setUpNicholls(page, {
    settings: { disordersName: "" },
  });
  const sheet = await openPsyche(page, actorId);
  await expect(sheet.getByTestId("disorders").getByRole("heading")).toHaveText(
    "Disorders",
  );
});

test("there's nothing of them with the setting off", async ({ page }) => {
  const { actorId, disorderId } = await setUpNicholls(page, {
    settings: { useDisorders: false },
  });
  const sheet = await openSheet(page, `Actor.${actorId}.Item.${disorderId}`);
  await expect(sheet.getByLabel("What sets it off")).toHaveValue(
    "Sudden bangs",
  );
  await expect(
    sheet.getByRole("button", { name: "Resist Shell Shock" }),
  ).toHaveCount(0);
});

for (const cancelled of ["Stability", "card"]) {
  test(`if something cancels the ${cancelled} change, nothing happens`, async ({
    page,
    pageErrors,
  }) => {
    const { actorId, disorderId } = await setUpNicholls(page);
    // (the page is shared with the next test, so they come off again)
    const hookIds = await page.evaluate(
      (cancelled) => ({
        item: Hooks.on("preUpdateItem", (item) => item.name !== cancelled),
        card: Hooks.on("preCreateChatMessage", () => cancelled !== "card"),
      }),
      cancelled,
    );
    await forceDice(page, 5);
    const sheet = await openSheet(page, `Actor.${actorId}.Item.${disorderId}`);
    await sheet.getByRole("button", { name: "Resist Shell Shock" }).click();
    const panel = sheet.getByTestId("resist-panel");
    await panel.getByText("1", { exact: true }).click();
    await panel.getByRole("button", { name: "Test" }).click();
    await expect(
      page.locator("#notifications", { hasText: "Couldn't make the test" }),
    ).toBeVisible();
    await page.evaluate(({ item, card }) => {
      Hooks.off("preUpdateItem", item);
      Hooks.off("preCreateChatMessage", card);
    }, hookIds);
    expect(await getStability(page, actorId)).toBe(3);
    expect(await page.evaluate(() => game.messages.size)).toBe(0);
    pageErrors.length = 0;
  });
}

/** Hold up the next roll, as entering dice by hand does, until it's let go */
const holdNextRoll = (page: Page) =>
  page.evaluate(() => {
    const prototype = Roll.prototype as unknown as Record<
      "evaluate",
      (this: unknown, ...args: unknown[]) => Promise<unknown>
    >;
    const original = prototype.evaluate;
    const wait = new Promise<void>((resolve) => {
      (globalThis as unknown as { releaseRoll: () => void }).releaseRoll =
        resolve;
    });
    prototype.evaluate = async function (...args) {
      prototype.evaluate = original;
      await wait;
      return original.apply(this, args);
    };
  });

const releaseRoll = (page: Page) =>
  page.evaluate(() => {
    (globalThis as unknown as { releaseRoll: () => void }).releaseRoll();
  });

test("a Bond isn't broken by what happens during the roll, but an unused one doesn't matter", async ({
  page,
}) => {
  const { actorId, disorderId } = await setUpNicholls(page, {
    settings: { useBonds: true },
  });
  const addBond = (name: string, points: number) =>
    createOwnedItem(page, actorId, { name, type: "bond", system: { points } });
  const momId = await addBond("Mom", 3);
  const dadId = await addBond("Dad", 3);
  const sheet = await openSheet(page, `Actor.${actorId}.Item.${disorderId}`);
  await sheet.getByRole("button", { name: "Resist Shell Shock" }).click();
  const panel = sheet.getByTestId("resist-panel");
  await panel
    .getByRole("radiogroup", { name: "Mom" })
    .or(panel.getByRole("group", { name: "Mom" }))
    .getByText("2", { exact: true })
    .click();
  const testButton = panel.getByRole("button", { name: "Test" });
  const setMom = (points: number) =>
    page.evaluate(
      async ({ actorId, momId, points }) => {
        await game.actors
          .get(actorId)!
          .items.get(momId)!
          .update({ system: { points } });
      },
      { actorId, momId, points },
    );
  await forceDice(page, 4);
  await holdNextRoll(page);
  await testButton.click();
  await setMom(1);
  await releaseRoll(page);
  await expect(
    page.locator("#notifications", { hasText: "make that test any more" }),
  ).toBeVisible();
  expect(await page.evaluate(() => game.messages.size)).toBe(0);

  await setMom(3);
  await holdNextRoll(page);
  await testButton.click();
  await page.evaluate(
    async ({ actorId, dadId }) => {
      await game.actors.get(actorId)!.items.get(dadId)!.delete();
    },
    { actorId, dadId },
  );
  await releaseRoll(page);
  await expect(
    lastChatMessage(page).getByTestId("resist-test-card"),
  ).toContainText("Mom 2");
});

test("nothing's posted for someone deleted during the roll", async ({
  page,
}) => {
  const { actorId, disorderId } = await setUpNicholls(page);
  await holdNextRoll(page);
  const sheet = await openSheet(page, `Actor.${actorId}.Item.${disorderId}`);
  await sheet.getByRole("button", { name: "Resist Shell Shock" }).click();
  await sheet
    .getByTestId("resist-panel")
    .getByRole("button", { name: "Test" })
    .click();
  await page.evaluate(async (actorId) => {
    await game.actors.get(actorId)!.delete();
  }, actorId);
  await releaseRoll(page);
  await expect(
    page.locator("#notifications", { hasText: "make that test any more" }),
  ).toBeVisible();
  expect(await page.evaluate(() => game.messages.size)).toBe(0);
});
