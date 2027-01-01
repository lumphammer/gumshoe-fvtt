import type { Page } from "@playwright/test";

import { expect, reloadGame, setSettings, test } from "./foundry.ts";
import { applyPreset, goTo, openSystemSettings } from "./systemSettings.ts";

const getSetting = (page: Page, key: string) =>
  page.evaluate(
    (key) => game.settings.get("investigator", key as never) as unknown,
    key,
  );

const tabBadge = (page: Page) =>
  page.locator(".investigator-settings-tab-badge");

/** Install a preset, as a module would, or a new version of it. */
const installPreset = (page: Page, changes: Record<string, unknown>) =>
  page.evaluate((changes) => {
    CONFIG.Investigator!.installPreset("e2eUpdates", {
      schemaVersion: "v1",
      displayName: "E2e updates",
      occupationLabel: "Job",
      combatAbilities: ["Scuffling"],
      pcStats: { old: { name: "Old", default: 0 } },
      ...changes,
    } as never);
  }, changes);

const changes = {
  useBoost: true,
  occupationLabel: "Trade",
  combatAbilities: ["Scuffling", "Shouting"],
};

test.beforeEach(async ({ page }) => {
  await installPreset(page, {});
  await page.evaluate(() => CONFIG.Investigator!.applyPreset!("e2eUpdates"));
});

test.afterEach(async ({ page }) => {
  await applyPreset(page, "Fear Itself (built-in)");
  await applyPreset(page, "Trail of Cthulhu (built-in)");
});

test("a GM can take some of a preset's changes, and leave the rest", async ({
  page,
}) => {
  await expect(tabBadge(page)).toHaveCount(0);
  await setSettings(page, { occupationLabel: "Calling" });
  await installPreset(page, changes);
  await expect(tabBadge(page)).toHaveText("1");

  const app = await openSystemSettings(page);
  // only theirs counts as modified
  await expect(app.getByRole("status")).toHaveText("1 modification");
  await goTo(app, "Changes");
  const updates = app.getByTestId("preset-updates");
  await expect(updates).toContainText("E2e updates");
  const switchFor = (setting: string) =>
    updates.getByTestId(`update-${setting}`).getByRole("switch");
  await expect(switchFor("useBoost")).toBeChecked();
  await expect(switchFor("combatAbilities")).toBeChecked();
  // they've changed this one
  await expect(switchFor("occupationLabel")).not.toBeChecked();
  await expect(
    updates.getByTestId("update-occupationLabel").getByRole("cell"),
  ).toHaveText(["", "Calling", "Trade"]);
  await expect(updates.getByTestId("update-combatAbilities")).toContainText(
    "Added: Shouting",
  );

  await switchFor("combatAbilities").click();
  await updates.getByRole("button", { name: "Change 1 setting" }).click();
  await expect(updates).toHaveCount(0);
  await expect(app.getByRole("status")).toHaveText("1 unsaved change");
  // nothing's been saved yet
  expect(await getSetting(page, "useBoost")).toBe(false);
  await expect(tabBadge(page)).toBeVisible();

  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();
  await expect(tabBadge(page)).toHaveCount(0);
  expect(await getSetting(page, "useBoost")).toBe(true);
  expect(await getSetting(page, "combatAbilities")).toEqual(["Scuffling"]);
  expect(await getSetting(page, "occupationLabel")).toBe("Calling");

  // what they left is theirs now, and it isn't offered again
  const again = await openSystemSettings(page);
  await expect(again.getByRole("status")).toHaveText("2 modifications");
  await expect(
    again.getByTestId("settings-menu").getByText("Changes", { exact: true }),
  ).toHaveCount(0);
  await again.getByRole("button", { name: "Cancel" }).click();

  // until it changes again
  await installPreset(page, { ...changes, useBoost: false });
  await expect(tabBadge(page)).toHaveText("1");
});

test("a GM can keep everything as it is", async ({ page }) => {
  await installPreset(page, changes);
  const app = await openSystemSettings(page);
  await goTo(app, "Changes");
  const updates = app.getByTestId("preset-updates");
  await updates.getByRole("switch", { name: "Change all of them" }).click();
  await updates
    .getByRole("button", { name: "Keep all of my settings" })
    .click();
  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();
  await expect(tabBadge(page)).toHaveCount(0);
  expect(await getSetting(page, "useBoost")).toBe(false);
  expect(await getSetting(page, "occupationLabel")).toBe("Job");
});

test("cancelling leaves the changes to see to later", async ({ page }) => {
  await installPreset(page, changes);
  const app = await openSystemSettings(page);
  await goTo(app, "Changes");
  await app.getByRole("button", { name: "Change 3 settings" }).click();
  await app.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Yes, discard my changes" }).click();
  await expect(app).toBeHidden();
  await expect(tabBadge(page)).toHaveText("1");
  expect(await getSetting(page, "useBoost")).toBe(false);
});

test("a new stat for Pillars can't be had without the new stats", async ({
  page,
}) => {
  await installPreset(page, {
    pcStats: { mythos: { name: "Mythos", default: 0 } },
    pillarLossStat: "mythos",
  });
  const app = await openSystemSettings(page);
  await goTo(app, "Changes");
  const updates = app.getByTestId("preset-updates");
  const pillars = updates.getByTestId("update-pillarLossStat");
  await expect(pillars.getByRole("switch")).toBeChecked();
  await updates.getByTestId("update-pcStats").getByRole("switch").click();
  await expect(pillars.getByRole("switch")).toBeDisabled();
  await expect(pillars.getByRole("switch")).not.toBeChecked();
  await expect(
    updates.getByRole("button", { name: "Keep all of my settings" }),
  ).toBeVisible();
});

test("a stat for Pillars that's going goes with the new stats", async ({
  page,
}) => {
  await installPreset(page, { pillarLossStat: "old" });
  await page.evaluate(() => CONFIG.Investigator!.applyPreset!("e2eUpdates"));
  await installPreset(page, {
    pcStats: { mythos: { name: "Mythos", default: 0 } },
    pillarLossStat: "mythos",
  });
  const app = await openSystemSettings(page);
  await goTo(app, "Changes");
  const updates = app.getByTestId("preset-updates");
  const pillars = updates
    .getByTestId("update-pillarLossStat")
    .getByRole("switch");
  await expect(pillars).toBeChecked();
  await expect(pillars).toBeDisabled();
  await updates.getByRole("button", { name: "Change 2 settings" }).click();
  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();
  expect(await getSetting(page, "pillarLossStat")).toBe("mythos");
});

test("a decision about one preset isn't saved over another", async ({
  page,
  pageErrors,
}) => {
  await installPreset(page, changes);
  const app = await openSystemSettings(page);
  await goTo(app, "Changes");
  // as if another GM had
  await page.evaluate(() =>
    CONFIG.Investigator!.applyPreset!("nothingToFearPreset"),
  );
  await app.getByRole("button", { name: "Change 3 settings" }).click();
  await app.getByRole("button", { name: "Apply changes" }).click();
  await expect(
    page.getByText("Another GM has chosen a different preset"),
  ).toBeVisible();
  // (the message)
  pageErrors.length = 0;
  expect(await getSetting(page, "presetBaseline")).toMatchObject({
    presetId: "nothingToFearPreset",
  });
  expect(await getSetting(page, "occupationLabel")).not.toBe("Trade");
  await app.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Yes, discard my changes" }).click();
});

test("a preset that's installed late still gets its updates", async ({
  page,
}) => {
  await setSettings(page, {
    presetBaseline: { presetId: "e2eUpdates", undecided: ["useBoost"] },
  });
  await installPreset(page, { useBoost: true });
  await expect(tabBadge(page)).toHaveText("1");
  expect(await getSetting(page, "presetBaseline")).toMatchObject({
    values: { useBoost: false, occupationLabel: "Job" },
  });
});

test("an older Trail of Cthulhu world is offered the rules that are new to it", async ({
  page,
}) => {
  await applyPreset(page, "Trail of Cthulhu (built-in)");
  // as if it had never stored them
  await setSettings(page, { offeredTrailOfCthulhuRules: false });
  await page.evaluate(async () => {
    for (const key of ["presetBaseline", "useStabilityRules", "useTrauma"]) {
      await game.settings.storage
        .get("world")
        ?.getSetting(`investigator.${key}` as never)
        ?.delete();
    }
  });
  await reloadGame(page);
  await expect(tabBadge(page)).toHaveText("1");
  const app = await openSystemSettings(page);
  await expect(app.getByRole("status")).toHaveText("No modifications");
  await goTo(app, "Changes");
  await app.getByRole("button", { name: "Change 2 settings" }).click();
  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();
  expect(await getSetting(page, "useStabilityRules")).toBe(true);
  expect(await getSetting(page, "useTrauma")).toBe(true);
  await expect(tabBadge(page)).toHaveCount(0);
});
