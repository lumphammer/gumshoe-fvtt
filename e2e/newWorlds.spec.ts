import type { Page } from "@playwright/test";

import { expect, reloadGame, setSettings, test } from "./foundry.ts";
import { applyPreset, openSystemSettings } from "./systemSettings.ts";

const pageTitle = "Choose your game";

const getSetting = (page: Page, key: string) =>
  page.evaluate(
    (key) => game.settings.get("investigator", key as never) as unknown,
    key,
  );

const tabBadge = (page: Page) =>
  page.locator(".investigator-settings-tab-badge");

/** Load the world as if it had just been made. */
async function makeNewWorld(page: Page) {
  await page.evaluate(async () => {
    for (const collection of [game.scenes, game.actors, game.items]) {
      const ids = collection.map((doc) => doc.id!);
      await collection.documentClass.deleteDocuments(ids as never);
    }
  });
  await setSettings(page, { firstRun: true, awaitingPresetChoice: false });
  await reloadGame(page);
  await expect.poll(() => getSetting(page, "firstRun")).toBe(false);
}

test.afterEach(async ({ page }) => {
  await applyPreset(page, "Fear Itself (built-in)");
  await applyPreset(page, "Trail of Cthulhu (built-in)");
});

test("a new world's GM is shown where to choose their game", async ({
  page,
}) => {
  await expect(tabBadge(page)).toHaveCount(0);
  await makeNewWorld(page);

  await expect(tabBadge(page)).toHaveText("1");
  // next to the tab it's about, not faded with it
  // (the sidebar slides open as the world loads, so measure them together)
  await expect
    .poll(() =>
      page.evaluate(() => {
        const box = (selector: string) =>
          document.querySelector(selector)!.getBoundingClientRect();
        const badge = box(".investigator-settings-tab-badge");
        const tab = box('#sidebar-tabs button[data-tab="settings"]');
        return (
          badge.left > tab.left &&
          badge.left < tab.right &&
          badge.top < tab.top &&
          badge.bottom > tab.top
        );
      }),
    )
    .toBe(true);

  const message = page
    .locator("#chat .chat-message")
    .filter({ hasText: pageTitle });
  await expect(message).toHaveCount(1);
  await expect(message).toContainText("Trail of Cthulhu");
  await message.getByRole("button", { name: pageTitle }).click();

  const app = page.locator("#SettingsClass, [id^='app-']").filter({
    has: page.getByRole("navigation", { name: "Breadcrumbs" }),
  });
  await expect(app.locator('[aria-current="page"]')).toHaveText(pageTitle);
  await expect(app.getByRole("radio", { checked: true })).toHaveCount(0);

  await app.getByText("Fear Itself (built-in)", { exact: true }).click();
  // nothing's been saved yet
  await expect(tabBadge(page)).toBeVisible();
  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();
  await expect(tabBadge(page)).toHaveCount(0);
  expect(await getSetting(page, "systemPreset")).toBe("nothingToFearPreset");

  // and it's not asked again
  await reloadGame(page);
  await expect(tabBadge(page)).toHaveCount(0);
  const again = await openSystemSettings(page);
  await expect(again.getByTestId("settings-menu")).not.toContainText(pageTitle);
  await again.getByRole("button", { name: "Cancel" }).click();
});

test("keeping the preset it starts with keeps what the GM has changed", async ({
  page,
}) => {
  await setSettings(page, { awaitingPresetChoice: true, useBoost: true });
  await page.locator('#sidebar-tabs button[data-tab="settings"]').click();
  const button = page
    .locator("#settings")
    .getByRole("button", { name: "GUMSHOE System Settings" });
  await expect(button).toContainText("1");
  await button.click();
  const app = page.locator(".application").filter({
    has: page.getByTestId("settings-menu"),
  });
  await app.getByTestId("settings-menu").getByText(pageTitle).click();
  // even if they try another first
  await app.getByRole("group").getByText("Fear Itself (built-in)").click();
  await app.getByRole("group").getByText("Trail of Cthulhu (built-in)").click();
  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();
  await expect(button.locator("span")).toBeHidden();
  expect(await getSetting(page, "awaitingPresetChoice")).toBe(false);
  expect(await getSetting(page, "useBoost")).toBe(true);
});

test("a module choosing a preset counts", async ({ page }) => {
  await setSettings(page, { awaitingPresetChoice: true });
  await expect(tabBadge(page)).toBeVisible();
  await page.evaluate(() =>
    CONFIG.Investigator!.applyPreset!("nothingToFearPreset"),
  );
  await expect(tabBadge(page)).toHaveCount(0);
});

test("modules with presets which aren't turned on are pointed out", async ({
  page,
}) => {
  await setSettings(page, { awaitingPresetChoice: true });
  await page.evaluate(() => {
    const module = new foundry.packages.Module({
      id: "e2e-presets",
      title: "A game from a module",
      version: "1",
      active: false,
      compatibility: { minimum: "14" },
      relationships: { systems: [{ id: "investigator", type: "system" }] },
      flags: { investigator: { hasPresets: true } },
    } as never);
    game.modules.set(module.id, module);
  });
  const app = await openSystemSettings(page);
  await app.getByTestId("settings-menu").getByText(pageTitle).click();
  await expect(app.getByRole("listitem")).toContainText([
    "A game from a module",
  ]);
  await app.getByRole("button", { name: "Manage modules" }).click();
  await expect(page.locator("#module-management")).toBeVisible();
});
