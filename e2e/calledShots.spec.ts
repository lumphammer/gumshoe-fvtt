import { getTokenHealth, knife, pistol, setUpFight } from "./fight.ts";
import {
  expect,
  forceDice,
  lastChatMessage,
  openSheet,
  setSettings,
  targetTokens,
  test,
} from "./foundry.ts";
import { applyPreset, goTo, openSystemSettings } from "./systemSettings.ts";

test.describe("attacks", () => {
  test.use({ canvas: true });

  test("a called shot is harder to hit, and does more damage", async ({
    page,
  }) => {
    const {
      pcId,
      weaponId,
      npcTokenIds: [npcTokenId],
    } = await setUpFight(page, { weapon: knife });
    await targetTokens(page, [npcTokenId]);
    const sheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);
    const calledShot = sheet.getByLabel("Called shot");
    const attack = sheet.getByRole("button", {
      name: "Attack Cultist 1 with Weapon",
    });
    await expect(attack).toBeVisible();
    await expect(calledShot).toHaveCount(0);

    await setSettings(page, { useCalledShots: true });
    // a 4 would hit the cultist (Hit Threshold 3), but not their head
    await forceDice(page, 4);
    await calledShot.selectOption("Head (Hit Threshold +2, damage +2)");
    await attack.click();
    const card = lastChatMessage(page);
    await expect(card.getByTestId("called-shot")).toHaveText(
      "Called shot: Head (Hit Threshold +2, damage +2)",
    );
    await expect(card).toContainText("Miss");
    // the next attack is an ordinary one, unless it's called too
    await expect(calledShot).toHaveValue("");

    await forceDice(page, 6);
    await calledShot.selectOption("Head (Hit Threshold +2, damage +2)");
    await attack.click();
    await expect(card).toContainText("10 → 2");
    await card.getByRole("button", { name: "Apply damage" }).click();
    await expect.poll(() => getTokenHealth(page, npcTokenId)).toBe(2);

    await attack.click();
    await expect(card).toContainText("Hit roll: 6");
    await expect(card.getByTestId("called-shot")).toHaveCount(0);
  });

  test("unarmed blows and point blank guns do their own extra damage", async ({
    page,
  }) => {
    const { pcId, weaponId } = await setUpFight(page, { weapon: pistol });
    await setSettings(page, { useCalledShots: true, useExtendedRange: true });
    const sheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);
    const throat = sheet
      .getByLabel("Called shot")
      .locator("option", { hasText: "Throat" });
    await expect(throat).toHaveText("Throat (Hit Threshold +3)");
    await sheet.locator("label", { hasText: "· 2" }).click();
    await expect(throat).toHaveText("Throat (Hit Threshold +3, damage +2)");

    const eye = sheet
      .getByLabel("Called shot")
      .locator("option", { hasText: "Eye" });
    await expect(eye).toHaveText("Eye (Hit Threshold +4)");
    await setSettings(page, { unarmedAbility: "Firearms" });
    await expect(eye).toHaveText("Eye (Hit Threshold +4, damage +3)");
  });

  test("places with the same name are told apart", async ({ page }) => {
    const { pcId, weaponId } = await setUpFight(page, { weapon: knife });
    const head = { name: "Head", weaponDamage: 0, unarmedDamage: 0 };
    await setSettings(page, {
      useCalledShots: true,
      calledShotLocations: [
        { ...head, hitThreshold: 2 },
        { ...head, hitThreshold: 5 },
      ],
    });
    const sheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);
    await sheet
      .getByLabel("Called shot")
      .selectOption("Head (Hit Threshold +5)");
    await sheet.getByRole("button", { name: "Attack with Weapon" }).click();
    await expect(lastChatMessage(page).getByTestId("called-shot")).toHaveText(
      "Called shot: Head (Hit Threshold +5)",
    );
  });
});

test.describe("settings", () => {
  test.afterEach(async ({ page }) => {
    // the default
    await applyPreset(page, "Trail of Cthulhu (built-in)");
  });

  test("the settings page edits the locations", async ({ page }) => {
    await applyPreset(page, "Fall of DELTA GREEN (built-in)");
    const app = await openSystemSettings(page);
    await goTo(app, "Combat", "Called shots");
    const settingsPage = app.getByTestId("called-shots-settings");
    await expect(
      settingsPage.getByLabel("Ability for unarmed attacks"),
    ).toHaveValue("Unarmed Combat");
    await expect(settingsPage.getByLabel("Throat: Weapon damage")).toHaveValue(
      "3",
    );

    await settingsPage.getByRole("button", { name: "Delete: Torso" }).click();
    await settingsPage.getByRole("button", { name: "Add another" }).click();
    await settingsPage.getByLabel("Location").last().fill("Tentacle");
    await settingsPage.getByLabel("Tentacle: Hit Threshold").fill("1");
    await app.getByRole("button", { name: "Save changes" }).click();
    await expect(app).toBeHidden();
    const locations = await page.evaluate(
      () =>
        // @ts-expect-error the e2e types don't know the system's settings
        game.settings.get("investigator", "calledShotLocations") as unknown as {
          name: string;
        }[],
    );
    expect(locations.map((location) => location.name)).not.toContain("Torso");
    expect(locations.at(-1)).toEqual({
      name: "Tentacle",
      hitThreshold: 1,
      weaponDamage: 0,
      unarmedDamage: 0,
    });
  });
});
