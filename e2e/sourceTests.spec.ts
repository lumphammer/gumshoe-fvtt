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

// Regaining Stability in Pulp games (Trail of Cthulhu 2e, PG p. 116): a test
// with a Source of Stability, or a die for a boost of confidence

/** A PC with a Source, and points in one Interpersonal ability */
async function setUpNicholls(page: Page) {
  await setSettings(page, {
    ...stabilityRulesOn,
    useSourcesOfStability: true,
    useSourceTests: true,
    sourceTestSpendCategory: "Interpersonal",
  });
  const actorId = await createActor(page, { name: "Nicholls", type: "pc" });
  await updateAbility(page, actorId, "Stability", { rating: 8, pool: 3 });
  await updateAbility(page, actorId, "Reassurance", { rating: 2, pool: 2 });
  const sourceId = await createOwnedItem(page, actorId, {
    name: "Alice",
    type: "sourceOfStability",
  });
  return { actorId, sourceId };
}

const getState = (page: Page, actorId: string) =>
  page.evaluate((actorId) => {
    const items = game.actors.get(actorId)!.items;
    const system = (name: string) =>
      items.find((item) => item.name === name)!.system as unknown as {
        pool: number;
        isLost: boolean;
      };
    return {
      stability: system("Stability").pool,
      reassurance: system("Reassurance").pool,
      isLost: system("Alice").isLost,
    };
  }, actorId);

test("time with a Source regains the margin", async ({ page }) => {
  const { actorId } = await setUpNicholls(page);
  const sheet = await openSheet(page, `Actor.${actorId}`);
  await sheet.locator(".tab-strip > label", { hasText: "Psyche" }).click();
  await forceDice(page, 5);
  await sheet.getByRole("button", { name: "Regain Stability" }).click();
  const panel = sheet.getByTestId("source-test-panel");
  await expect(panel).toContainText("Difficulty 2");
  await expect(panel.getByLabel("Spend 1 from")).toHaveText(
    "Reassurance (2 left)",
  );
  await panel.getByText("1", { exact: true }).click();
  await panel.getByRole("button", { name: "Test" }).click();
  await expect(panel).toHaveCount(0);

  const card = lastChatMessage(page).getByTestId("source-test-card");
  await expect(card).toContainText("Time with Alice");
  await expect(card).toContainText("Reassurance 1, Stability 1");
  await expect(card.getByTestId("source-test-outcome")).toHaveText("Success");
  await expect(card.getByTestId("source-test-result")).toHaveText(
    "Stability +4",
  );
  expect(await getState(page, actorId)).toEqual({
    stability: 6,
    reassurance: 1,
    isLost: false,
  });
});

test("failing loses the Source", async ({ page }) => {
  const { actorId, sourceId } = await setUpNicholls(page);
  const source = await openSheet(page, `Actor.${actorId}.Item.${sourceId}`);
  await forceDice(page, 1);
  const open = source.getByRole("button", { name: "Regain Stability" });
  await open.click();
  await source
    .getByTestId("source-test-panel")
    .getByRole("button", { name: "Test" })
    .click();
  await expect(
    lastChatMessage(page).getByTestId("source-test-result"),
  ).toHaveText("Alice (lost)");
  expect(await getState(page, actorId)).toEqual({
    stability: 3,
    reassurance: 1,
    isLost: true,
  });
  // not until they're reconciled
  await expect(open).toHaveCount(0);
});

test("it takes a point to spend", async ({ page }) => {
  const { actorId, sourceId } = await setUpNicholls(page);
  await updateAbility(page, actorId, "Reassurance", { pool: 0 });
  const source = await openSheet(page, `Actor.${actorId}.Item.${sourceId}`);
  await source.getByRole("button", { name: "Regain Stability" }).click();
  const panel = source.getByTestId("source-test-panel");
  await expect(panel).toContainText("no Interpersonal points left");
  await expect(panel.getByRole("button", { name: "Test" })).toBeDisabled();
});

test("there's no test with the setting off", async ({ page }) => {
  const { actorId, sourceId } = await setUpNicholls(page);
  await setSettings(page, { useSourceTests: false });
  const source = await openSheet(page, `Actor.${actorId}.Item.${sourceId}`);
  await expect(
    source.getByRole("switch").or(source.getByText("Lost?")).first(),
  ).toBeVisible();
  await expect(
    source.getByRole("button", { name: "Regain Stability" }),
  ).toHaveCount(0);
});

test("a die says how many points come back", async ({ page }) => {
  const { actorId } = await setUpNicholls(page);
  const id = await page.evaluate(
    (actorId) =>
      game.actors.get(actorId)!.items.find((i) => i.name === "Stability")!.id,
    actorId,
  );
  const sheet = await openSheet(page, `Actor.${actorId}.Item.${id}`);
  await sheet.getByRole("button", { name: "Some…" }).click();
  await forceDice(page, 4);
  const regain = sheet.getByTestId("regain-points");
  await regain.getByRole("textbox").fill("Confidence");
  await regain.getByRole("button", { name: "Roll a die" }).click();
  await expect(regain).toHaveCount(0);
  const card = lastChatMessage(page).getByTestId("refresh-card");
  await expect(card).toContainText("Confidence");
  await expect(card.getByTestId("refresh-die")).toHaveText("4");
  await expect(card.getByTestId("refreshed-pools")).toHaveText(
    "Stability +4 (3 → 7)",
  );

  // only up to the rating, whatever the die says
  await sheet.getByRole("button", { name: "Some…" }).click();
  await regain.getByRole("button", { name: "Roll a die" }).click();
  await expect(lastChatMessage(page).getByTestId("refreshed-pools")).toHaveText(
    "Stability +1 (7 → 8)",
  );
});
