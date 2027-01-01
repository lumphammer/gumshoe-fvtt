import type { Page } from "@playwright/test";

import { expect, setSettings, test } from "./foundry.ts";
import { applyPreset, goTo, openSystemSettings } from "./systemSettings.ts";

const trail = "Trail of Cthulhu (built-in)";

const getSetting = (page: Page, key: string) =>
  page.evaluate(
    (key) => game.settings.get("investigator", key as never) as unknown,
    key,
  );

test.beforeEach(async ({ page }) => {
  await applyPreset(page, trail);
});

test.afterEach(async ({ page }) => {
  await applyPreset(page, trail);
});

test("a world with any of the presets hasn't been modified", async ({
  page,
}) => {
  const core = await openSystemSettings(page);
  await goTo(core, "Core");
  const presetIds = await core
    .getByLabel("System Preset")
    .locator("option")
    .evaluateAll((options) =>
      options.map((option) => (option as HTMLOptionElement).value),
    );
  await core.getByRole("button", { name: "Cancel" }).click();
  expect(presetIds.length).toBeGreaterThan(3);
  for (const presetId of presetIds) {
    await page.evaluate(
      (id) => CONFIG.Investigator!.applyPreset!(id),
      presetId,
    );
    const app = await openSystemSettings(page);
    await expect(app.getByRole("status"), presetId).toHaveText(
      "No modifications",
    );
    await expect(app.locator("[data-setting-status]")).toHaveCount(0);
    await app.getByRole("button", { name: "Cancel" }).click();
    await expect(app).toBeHidden();
  }
});

test("what's been changed is marked, listed, and can be reset", async ({
  page,
}) => {
  const combatAbilities = (await getSetting(
    page,
    "combatAbilities",
  )) as string[];
  const useMastery = (await getSetting(page, "useMastery")) as boolean;
  await setSettings(page, {
    combatAbilities: [...combatAbilities, "Shouting"],
  });
  const app = await openSystemSettings(page);
  const status = app.getByRole("status");
  await expect(status).toHaveText("1 modification");
  const combatLink = app
    .getByTestId("settings-menu")
    .getByRole("link", { name: "Combat" });
  await expect(combatLink).toContainText("Modified");

  await goTo(app, "Abilities", "Ability options");
  const mastery = app.getByLabel(/Mastery/);
  await mastery.click();
  await expect(status).toHaveText("1 unsaved change");
  await expect(
    app.locator("label", { hasText: "Mastery" }).getByText("Unsaved"),
  ).toBeVisible();

  await status.getByRole("link").click();
  const changes = app.getByTestId("settings-changes");
  const masteryRow = changes.getByTestId("change-useMastery");
  await expect(masteryRow.getByRole("cell")).toHaveText([
    useMastery ? "On" : "Off",
    useMastery ? "On" : "Off",
    useMastery ? "Off" : "On",
    "",
  ]);
  const listRow = changes.getByTestId("change-combatAbilities");
  await expect(listRow).toContainText("Added: Shouting");

  await masteryRow.getByRole("button", { name: /Reset to preset/ }).click();
  await expect(masteryRow).toHaveCount(0);
  await expect(status).toHaveText("1 modification");

  await listRow.getByRole("button", { name: /Reset to preset/ }).click();
  await expect(listRow).toContainText("Same as the preset");
  await expect(status).toHaveText("1 unsaved change");
  // nothing's changed until it's saved
  expect(await getSetting(page, "combatAbilities")).toContain("Shouting");
  await app.getByRole("button", { name: "Apply changes" }).click();
  await expect(status).toHaveText("No modifications");
  await expect(changes).toContainText("Nothing has been changed");
  expect(await getSetting(page, "combatAbilities")).toEqual(combatAbilities);
});

test("the list of changes links to their pages", async ({ page }) => {
  await setSettings(page, { longNotes: ["Something else"] });
  const app = await openSystemSettings(page);
  await app.getByRole("status").getByRole("link").click();
  await app
    .getByTestId("settings-changes")
    .getByRole("link", { name: "Actors › Notes fields" })
    .click();
  await expect(
    app.locator('nav[aria-label="Breadcrumbs"] [aria-current="page"]'),
  ).toHaveText("Notes Fields", { ignoreCase: true });
});

test("a stat for Pillars can't be reset to one that isn't there", async ({
  page,
}) => {
  // (no built-in preset has one)
  await page.evaluate(() => {
    CONFIG.Investigator!.installPreset("e2ePillars", {
      schemaVersion: "v1",
      displayName: "E2e pillars",
      pcStats: { mythos: { name: "Mythos", default: 0 } },
      pillarLossStat: "mythos",
    } as never);
    return CONFIG.Investigator!.applyPreset!("e2ePillars");
  });
  await setSettings(page, {
    pcStats: { other: { name: "Other", default: 0 } },
    pillarLossStat: "other",
  });
  const app = await openSystemSettings(page);
  await app.getByRole("status").getByRole("link").click();
  const pillarRow = app.getByTestId("change-pillarLossStat");
  await expect(pillarRow.getByRole("cell").first()).toHaveText("Mythos");
  await expect(pillarRow.getByRole("button")).toBeDisabled();
  // the stats take it with them
  await app.getByTestId("change-pcStats").getByRole("button").click();
  await app.getByRole("button", { name: "Apply changes" }).click();
  await expect(app.getByRole("status")).toHaveText("No modifications");
  expect(await getSetting(page, "pillarLossStat")).toBe("mythos");
});
