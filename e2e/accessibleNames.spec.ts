import type { Locator } from "@playwright/test";

import {
  createActor,
  createOwnedItem,
  expect,
  openSheet,
  setSettings,
  test,
} from "./foundry.ts";
import { goTo, openSystemSettings } from "./systemSettings.ts";

// Every control should have a name for a screen reader to announce: an
// icon-only button needs an `aria-label`, and an input a label.

const controlRoles =
  "button|link|radio|tab|switch|checkbox|textbox|combobox|menuitem|spinbutton|slider";

/** The controls in `part` with no accessible name, as Playwright lists them */
async function unnamedControls(part: Locator) {
  const snapshot = await part.ariaSnapshot();
  // a named control is `- button "Name"`; an unnamed one is `- button`,
  // perhaps with states (`[disabled]`) and a value (`: "3"`)
  const unnamed = new RegExp(
    `^\\s*- (${controlRoles})( \\[[^\\]]*\\])*(:.*)?$`,
  );
  return snapshot.split("\n").filter((line) => unnamed.test(line));
}

test("a PC sheet's controls all have names", async ({ page }) => {
  const actorId = await createActor(page, { name: "Named PC", type: "pc" });
  await createOwnedItem(page, actorId, {
    name: "New England",
    type: "dedicatedPool",
    system: { abilities: ["Athletics", ""] },
  });
  const sheet = await openSheet(page, `Actor.${actorId}`);
  const content = sheet.locator(".window-content");
  for (const tab of ["Abilities", "Combat", "Equipment", "Notes"]) {
    await content.getByRole("tab", { name: tab }).click();
    await expect(content.getByRole("tab", { name: tab })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(await unnamedControls(content), `on the ${tab} tab`).toEqual([]);
  }
  await content.getByRole("tab", { name: "Abilities" }).click();
  await content.getByRole("switch", { name: "Edit mode" }).click();
  // a number field is a spin button, named by its label; its ± buttons are
  // only for the mouse
  await expect(
    content.getByRole("spinbutton", { name: "Athletics rating" }),
  ).toBeVisible();
  expect(await unnamedControls(content), "in edit mode").toEqual([]);

  // and a dedicated pool's sheet and config, opened from its row
  await content.getByRole("button", { name: "New England" }).click();
  const poolId = await page.evaluate(
    (actorId) => game.actors.get(actorId)!.items.getName("New England")!.id,
    actorId,
  );
  const poolSheet = await openSheet(page, `Actor.${actorId}.Item.${poolId}`);
  const poolContent = poolSheet.locator(".window-content");
  expect(await unnamedControls(poolContent)).toEqual([]);
  await poolSheet
    .locator('.window-header [data-action="toggleSheetSettings"]')
    .click();
  await expect(poolContent.getByTestId("pool-ability")).toHaveCount(2);
  expect(await unnamedControls(poolContent), "in its config").toEqual([]);
});

test("an NPC sheet's and a weapon sheet's controls all have names", async ({
  page,
}) => {
  const npcId = await createActor(page, { name: "Named NPC", type: "npc" });
  const npcSheet = await openSheet(page, `Actor.${npcId}`);
  expect(await unnamedControls(npcSheet.locator(".window-content"))).toEqual(
    [],
  );

  const pcId = await createActor(page, { name: "Armed PC", type: "pc" });
  const weaponId = await createOwnedItem(page, pcId, {
    name: "Named Gun",
    type: "weapon",
  });
  const weaponSheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);
  // a number field in a `GridField`, named by the field's label
  await expect(
    weaponSheet.getByRole("spinbutton", { name: "Bonus pool" }),
  ).toBeVisible();
  expect(await unnamedControls(weaponSheet.locator(".window-content"))).toEqual(
    [],
  );
});

test("with the optional rules on, a PC sheet's controls all have names", async ({
  page,
}) => {
  await setSettings(page, {
    useMwInjuryStatus: true,
    useBonds: true,
    useNetworkContacts: true,
    useCards: true,
    useStabilityRules: true,
    stabilityAbility: "Stability",
  });
  const actorId = await createActor(page, { name: "Ruled PC", type: "pc" });
  const sheet = await openSheet(page, `Actor.${actorId}`);
  const content = sheet.locator(".window-content");
  await expect(
    content.getByRole("combobox", { name: "Injury Status" }),
  ).toBeVisible();
  for (const tab of ["Abilities", "Psyche", "Contacts", "Cards"]) {
    await content.getByRole("tab", { name: tab }).click();
    await expect(content.getByRole("tab", { name: tab })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(await unnamedControls(content), `on the ${tab} tab`).toEqual([]);
  }
  // the Cards tab's way into its settings is a link
  await expect(content.getByRole("link", { name: "Settings" })).toBeVisible();
});

test("a settings page which slides in leaves the one under it out of reach", async ({
  page,
}) => {
  const app = await openSystemSettings(page);
  const menuLink = app.getByTestId("settings-menu").getByRole("link").first();
  await expect(menuLink).toBeVisible();
  await goTo(app, "Combat");
  // inert: not focusable, and hidden from screen readers
  await expect(app.locator("[inert]").getByTestId("settings-menu")).toHaveCount(
    1,
  );
  await menuLink.evaluate((link: HTMLElement) => link.focus());
  await expect(menuLink).not.toBeFocused();
  // the page on top takes focus, on its first link
  await expect(
    app.getByRole("link", { name: /^Combat options/ }),
  ).toBeFocused();
  // and closing it gives focus back to what opened it
  await page.keyboard.press("Escape");
  await expect(app.locator("[inert]").getByTestId("settings-menu")).toHaveCount(
    0,
  );
  await expect(
    app.getByTestId("settings-menu").getByRole("link", { name: /^Combat/ }),
  ).toBeFocused();
});
