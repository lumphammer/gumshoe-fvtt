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
  await setSettings(page, {
    firstRun: true,
    awaitingPresetChoice: false,
    showNewWorldPage: false,
  });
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
  // but the page is still there, until they're done with it
  const again = await openSystemSettings(page);
  await again.getByTestId("settings-menu").getByText(pageTitle).click();
  await again.getByRole("button", { name: "I’m done with this page" }).click();
  await expect(again.getByTestId("settings-menu")).not.toContainText(pageTitle);
  expect(await getSetting(page, "showNewWorldPage")).toBe(false);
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

test("a new world's GM can import adventures once they've chosen", async ({
  page,
}) => {
  await setSettings(page, {
    awaitingPresetChoice: true,
    showNewWorldPage: true,
  });
  await page.evaluate(async () => {
    const pack =
      await foundry.documents.collections.CompendiumCollection.createCompendium(
        { label: "E2E adventures", type: "Adventure" } as never,
      );
    await Adventure.create(
      { name: "The e2e affair" },
      { pack: pack.collection },
    );
  });
  try {
    const app = await openSystemSettings(page);
    await app.getByTestId("settings-menu").getByText(pageTitle).click();
    const adventure = app
      .getByRole("listitem")
      .filter({ hasText: "The e2e affair" });
    await expect(adventure).toBeVisible();
    await expect(adventure.getByRole("button")).toHaveCount(0);

    await app.getByRole("group").getByText("Ashen Stars (built-in)").click();
    await app.getByRole("button", { name: "Apply changes" }).click();
    await adventure.getByRole("button").click();
    const importer = page.locator(".adventure-importer");
    await expect(importer).toContainText("The e2e affair");
    await importer.getByRole("button", { name: "Import Adventure" }).click();
    await expect(adventure).toContainText("Imported");
    // not while there's another choice to save
    await app.getByRole("group").getByText("Fear Itself (built-in)").click();
    await expect(adventure.getByRole("button")).toHaveCount(0);
    await app.getByRole("group").getByText("Ashen Stars (built-in)").click();
    await expect(adventure.getByRole("button")).toBeVisible();
    // someone else can be the one who's done
    await setSettings(page, { showNewWorldPage: false });
    await app.getByRole("link", { name: "Settings", exact: true }).click();
    await expect(app.getByTestId("settings-menu")).not.toContainText(pageTitle);
    await app.getByRole("button", { name: "Save changes" }).click();
    await expect(app).toBeHidden();
  } finally {
    await page.evaluate(async () => {
      await game.packs.get("world.e2e-adventures")?.deleteCompendium();
    });
  }
});

test("a save which half fails can be changed back", async ({
  page,
  pageErrors,
}) => {
  await setSettings(page, { awaitingPresetChoice: true });
  const app = await openSystemSettings(page);
  await app.getByTestId("settings-menu").getByText(pageTitle).click();
  await app.getByRole("group").getByText("Ashen Stars (built-in)").click();
  await page.evaluate(() => {
    const store = game.settings as unknown as {
      set: (...args: unknown[]) => Promise<unknown>;
    };
    const original = store.set.bind(store);
    store.set = (...args) =>
      args[1] === "useSanityRules"
        ? Promise.reject(new Error("no thanks"))
        : original(...args);
    Object.assign(globalThis, {
      restoreSet: () => {
        store.set = original;
      },
    });
  });
  await app.getByRole("button", { name: "Save changes" }).click();
  await expect.poll(() => pageErrors.join("\n")).toContain("useSanityRules");
  pageErrors.length = 0;
  await expect(tabBadge(page)).toBeVisible();
  expect(await getSetting(page, "systemPreset")).toBe("pallidStarsPreset");

  await page.evaluate(() =>
    (globalThis as unknown as { restoreSet: () => void }).restoreSet(),
  );
  await app.getByRole("group").getByText("Trail of Cthulhu (built-in)").click();
  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();
  await expect(tabBadge(page)).toHaveCount(0);
  expect(await getSetting(page, "systemPreset")).toBe("pathOfCthulhuPreset");
  expect(await getSetting(page, "useStabilityRules")).toBe(true);
});
