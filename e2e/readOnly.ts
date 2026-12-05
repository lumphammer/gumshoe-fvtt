import type { Locator, Page } from "@playwright/test";

import {
  createActor,
  createOwnedItem,
  createPlayer,
  giveOwnership,
  openSheet,
} from "./foundry.ts";

// helpers for readOnly.spec.ts and readOnlyAbilities.spec.ts

/**
 * Click, type into, or choose from every control in a sheet's content, then
 * close any windows that opened. On a sheet the user can't edit, none of
 * this should try to change anything (which would be a permission error).
 */
export async function pokeEverything(
  page: Page,
  sheet: Locator,
  pageErrors: string[],
) {
  const sheetId = await sheet.getAttribute("id");
  const controls = sheet
    .locator(".window-content")
    .locator(
      [
        "input:not([type=radio]):not([type=hidden])",
        "select",
        "textarea",
        "button",
        "a",
        "[contenteditable=true]",
        "[role=switch]",
      ].join(", "),
    );
  // The next control from `from` that isn't disabled, looked for in the page
  // all at once (one call per poke, not several per control). Looked for
  // again after each poke: poking one control can take others away (or the
  // tab may still have been swapping in).
  const nextUsable = (from: number) =>
    controls.evaluateAll((elements, from) => {
      for (let index = from; index < Math.min(elements.length, 300); index++) {
        const e = elements[index];
        const usable =
          !(e as HTMLButtonElement).disabled &&
          e.getAttribute("aria-disabled") !== "true" &&
          e.getAttribute("contenteditable") !== "false" &&
          e.checkVisibility();
        if (usable) return { index, tag: e.tagName.toLowerCase() };
      }
      return null;
    }, from);
  // disabled controls are what we want, so only the others are poked
  for (
    let next = await nextUsable(0);
    next;
    next = await nextUsable(next.index + 1)
  ) {
    const control = controls.nth(next.index);
    const { tag } = next;
    const errorsBefore = pageErrors.length;
    try {
      if (tag === "input" || tag === "textarea") {
        await control.fill("7", { timeout: 1000 });
        await control.blur();
      } else if (tag === "select") {
        await control.selectOption({ index: 1 }, { timeout: 1000 });
      } else {
        await control.click({ timeout: 1000 });
      }
    } catch {
      // disabled, covered, or gone: fine
    }
    // close anything that opened (other sheets, dialogs, file pickers)
    await page.evaluate((sheetId) => {
      for (const app of foundry.applications.instances.values()) {
        if (app.id !== sheetId && app.hasFrame) void app.close();
      }
    }, sheetId);
    await page.waitForTimeout(100);
    if (pageErrors.length > errorsBefore) {
      // say which control it was, to make it easier to find
      pageErrors.push(
        `  ...after poking: ${await control
          .evaluate((e) => e.outerHTML.slice(0, 200), undefined, {
            timeout: 1000,
          })
          .catch(() => "(gone)")}`,
      );
    }
  }
}

/** A PC with an item of each kind, and a player who can only observe it */
export async function setUpObservedPC(
  page: Page,
  joinAs: (userName: string) => Promise<Page>,
  playerName: string,
) {
  const pcId = await createActor(page, { name: "Observed", type: "pc" });
  const itemIds: string[] = [];
  for (const type of ["equipment", "weapon"] as const) {
    itemIds.push(
      await createOwnedItem(page, pcId, { name: `A ${type}`, type }),
    );
  }
  const playerId = await createPlayer(page, playerName);
  await giveOwnership(page, pcId, playerId, "OBSERVER");
  const player = await joinAs(playerName);
  const actorSheet = await openSheet(player, `Actor.${pcId}`);
  return { pcId, itemIds, player, actorSheet };
}
