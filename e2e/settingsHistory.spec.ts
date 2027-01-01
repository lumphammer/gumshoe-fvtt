import type { Page } from "@playwright/test";

import { expect, setSettings, test } from "./foundry.ts";
import { applyPreset, goTo, openSystemSettings } from "./systemSettings.ts";

const trail = "Trail of Cthulhu (built-in)";

type Entry = {
  kind: string;
  presetName: string;
  changes: Record<string, { from: unknown; to: unknown }>;
};

const getSetting = (page: Page, key: string) =>
  page.evaluate(
    (key) => game.settings.get("investigator", key as never) as unknown,
    key,
  );

const getHistory = (page: Page) =>
  getSetting(page, "settingsHistory") as Promise<Entry[]>;

test.beforeEach(async ({ page }) => {
  await applyPreset(page, trail);
  await expect
    .poll(async () => {
      await setSettings(page, { settingsHistory: [] });
      return getHistory(page);
    })
    .toEqual([]);
});

test.afterEach(async ({ page }) => {
  await applyPreset(page, trail);
});

test("what's saved is in the history, and can be changed back", async ({
  page,
}) => {
  await setSettings(page, {
    occupationLabel: "Job",
    combatAbilities: ["Scuffling"],
  });
  const app = await openSystemSettings(page);
  await goTo(app, "Actors", "PC options");
  await app.getByLabel("Occupation label").fill("Trade");
  await app
    .getByRole("navigation", { name: "Breadcrumbs" })
    .getByRole("link", { name: "Settings" })
    .click();
  await goTo(app, "Core");
  await app.getByRole("link", { name: "Settings history" }).click();
  await expect(app).toContainText("No changes have been recorded yet");

  await app.getByRole("button", { name: "Apply changes" }).click();
  const list = app.getByTestId("settings-history");
  const link = list.getByRole("link");
  await expect(link).toHaveCount(1);
  await expect(link).toContainText("Occupation label");
  await expect(link).toContainText("Gamemaster");
  await expect(link).toContainText("1 setting");

  await link.click();
  const row = app.getByTestId("history-occupationLabel");
  await expect(row.getByRole("cell")).toHaveText(["Job", "Trade", ""]);
  await row.getByRole("button", { name: /Change back/ }).click();
  await expect(row.getByRole("button")).toHaveCount(0);
  await expect(app.getByRole("status")).toHaveText("1 unsaved change");
  // nothing's changed until it's saved
  expect(await getSetting(page, "occupationLabel")).toBe("Trade");
  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();
  expect(await getSetting(page, "occupationLabel")).toBe("Job");
  await expect.poll(async () => (await getHistory(page)).length).toBe(2);
  expect((await getHistory(page))[1].changes).toEqual({
    occupationLabel: { from: "Trade", to: "Job" },
  });
});

test("choosing a preset is recorded as that, and can be changed back", async ({
  page,
}) => {
  await applyPreset(page, "Fear Itself (built-in)");
  await expect.poll(async () => (await getHistory(page)).length).toBe(1);
  const [entry] = await getHistory(page);
  expect(entry).toMatchObject({
    kind: "preset",
    presetName: "Fear Itself (built-in)",
    changes: {
      systemPreset: {
        from: "pathOfCthulhuPreset",
        to: "nothingToFearPreset",
      },
      useSanityRules: { from: true, to: false },
    },
  });

  const app = await openSystemSettings(page);
  await app.getByRole("status").getByRole("link").click();
  await app.getByRole("link", { name: "Settings history" }).click();
  await app
    .getByTestId("settings-history")
    .getByRole("link", { name: "Chose the Fear Itself (built-in) preset" })
    .click();
  const rows = app.getByTestId("settings-history-entry");
  await expect(
    rows.getByTestId("history-systemPreset").getByRole("cell"),
  ).toHaveText([trail, "Fear Itself (built-in)", ""]);
  // all of it, one at a time
  const buttons = rows.getByRole("button", { name: /Change back/ });
  while ((await buttons.count()) > 0) await buttons.first().click();
  await expect(app.getByRole("status")).toContainText("unsaved");
  await app.getByRole("button", { name: "Apply changes" }).click();
  await expect(app.getByRole("status")).toHaveText("No modifications");
  expect(await getSetting(page, "systemPreset")).toBe("pathOfCthulhuPreset");
});

test("a preset applied by a module is recorded, and only the latest are kept", async ({
  page,
}) => {
  const old = (i: number) => ({
    id: `old${i}`,
    time: i,
    userName: "GM",
    kind: "edited",
    presetName: trail,
    changes: { useBoost: { from: false, to: true } },
  });
  await setSettings(page, {
    settingsHistory: Array.from({ length: 100 }, (_, i) => old(i)),
  });
  await page.evaluate(() =>
    CONFIG.Investigator!.applyPreset!("nothingToFearPreset"),
  );
  const history = await getHistory(page);
  expect(history).toHaveLength(100);
  expect(history[0]).toMatchObject({ id: "old1" });
  expect(history[99]).toMatchObject({ kind: "applied" });

  // applying it again changes nothing
  await page.evaluate(() =>
    CONFIG.Investigator!.applyPreset!("nothingToFearPreset"),
  );
  expect(await getHistory(page)).toEqual(history);
});
