import type { Page } from "@playwright/test";

import { expect, reloadGame, setSettings, test } from "./foundry.ts";
import { applyPreset, goTo, openSystemSettings } from "./systemSettings.ts";

type Baseline = {
  presetId: string;
  values: Record<string, unknown>;
  undecided?: string[];
} | null;

const getBaseline = (page: Page) =>
  page.evaluate(
    () =>
      game.settings.get("investigator", "presetBaseline" as never) as unknown,
  ) as Promise<Baseline>;

/** Make it as if the world had never stored these settings. */
const forgetSettings = (page: Page, keys: string[]) =>
  page.evaluate(async (keys) => {
    for (const key of keys) {
      await game.settings.storage
        .get("world")
        ?.getSetting(`investigator.${key}` as never)
        ?.delete();
    }
  }, keys);

test.afterEach(async ({ page }) => {
  await applyPreset(page, "Fear Itself (built-in)");
  await applyPreset(page, "Trail of Cthulhu (built-in)");
});

test("choosing a preset and saving records it, but cancelling doesn't", async ({
  page,
}) => {
  await applyPreset(page, "Fear Itself (built-in)");
  const before = await getBaseline(page);
  expect(before?.presetId).toBe("nothingToFearPreset");

  const app = await openSystemSettings(page);
  await goTo(app, "Core");
  await app
    .getByLabel("System Preset")
    .selectOption({ label: "Trail of Cthulhu (built-in)" });
  await app.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Yes, discard my changes" }).click();
  await expect(app).toBeHidden();
  expect(await getBaseline(page)).toEqual(before);

  await page.evaluate(() =>
    CONFIG.Investigator!.applyPreset!("pathOfCthulhuPreset"),
  );
  const after = await getBaseline(page);
  expect(after?.presetId).toBe("pathOfCthulhuPreset");
  expect(after?.values["useTrauma"]).toBe(true);
});

test("changing a setting leaves the record of the preset alone", async ({
  page,
}) => {
  await applyPreset(page, "Fear Itself (built-in)");
  const before = await getBaseline(page);
  const app = await openSystemSettings(page);
  await goTo(app, "Combat", "Combat options");
  await app.getByLabel("Use damage application?").click();
  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();
  expect(await getBaseline(page)).toEqual(before);
});

test("a world from before it was recorded gets one, which knows what's new to it", async ({
  page,
}) => {
  await setSettings(page, { offeredTrailOfCthulhuRules: true });
  await forgetSettings(page, [
    "presetBaseline",
    "useHurtPenalties",
    "useTrauma",
    "useRevelationLosses",
  ]);
  await reloadGame(page);
  await expect
    .poll(async () => (await getBaseline(page))?.presetId)
    .toBe("pathOfCthulhuPreset");
  const { values } = (await getBaseline(page))!;
  // stored, so they've had a say in it: as the preset has it
  expect(values["useSurprise"]).toBe(true);
  // not stored: the default
  expect(values["useHurtPenalties"]).toBe(false);
  // not stored, but it's one of those we asked them about
  expect(values["useTrauma"]).toBe(true);
  // the offer hasn't always included this one
  expect(values["useRevelationLosses"]).toBe(false);
});

test("what's new to a world is remembered while its preset isn't installed", async ({
  page,
}) => {
  await setSettings(page, { systemPreset: "e2eGonePreset" });
  await forgetSettings(page, ["presetBaseline", "useHurtPenalties"]);
  await reloadGame(page);
  await expect
    .poll(async () => (await getBaseline(page))?.undecided)
    .toEqual(["useHurtPenalties"]);

  // saving stores every setting
  const app = await openSystemSettings(page);
  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();

  // as if the module that has it came back
  await page.evaluate(async () => {
    const key = "presetBaseline" as never;
    const baseline = game.settings.get("investigator", key) as object;
    await game.settings.set(
      "investigator",
      "systemPreset" as never,
      "pathOfCthulhuPreset" as never,
    );
    await game.settings.set("investigator", key, {
      ...baseline,
      presetId: "pathOfCthulhuPreset",
    } as never);
  });
  await reloadGame(page);
  await expect
    .poll(async () => (await getBaseline(page))?.values?.["useHurtPenalties"])
    .toBe(false);
  expect((await getBaseline(page))?.values["useSurprise"]).toBe(true);
});

test("saving doesn't undo what's been decided since the window opened", async ({
  page,
}) => {
  const app = await openSystemSettings(page);
  const changed = { presetId: "pathOfCthulhuPreset", values: {} };
  await page.evaluate(
    (changed) =>
      game.settings.set(
        "investigator",
        "presetBaseline" as never,
        changed as never,
      ),
    changed,
  );
  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();
  expect(await getBaseline(page)).toEqual(changed);
});

test("a preset and theme which aren't installed are shown as such", async ({
  page,
}) => {
  await setSettings(page, {
    systemPreset: "e2eGonePreset",
    defaultThemeName: "e2eGoneTheme",
  });
  const app = await openSystemSettings(page);
  await expect(
    app.getByText("e2eGonePreset (not installed)", { exact: true }),
  ).toBeVisible();
  await goTo(app, "Core");
  await expect(app.getByLabel("System Preset")).toHaveValue("e2eGonePreset");
  await expect(app.getByLabel("Visual Theme")).toHaveValue("e2eGoneTheme");
});

test("saving an old window doesn't undo a preset someone else has chosen", async ({
  page,
}) => {
  const app = await openSystemSettings(page);
  await page.evaluate(() =>
    CONFIG.Investigator!.applyPreset!("nothingToFearPreset"),
  );
  await goTo(app, "Combat", "Combat options");
  await app.getByLabel("Use damage application?").click();
  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();
  expect((await getBaseline(page))?.presetId).toBe("nothingToFearPreset");
  expect(
    await page.evaluate(() =>
      ["systemPreset", "useSanityRules"].map((key) =>
        game.settings.get("investigator", key as never),
      ),
    ),
  ).toEqual(["nothingToFearPreset", false]);
});
