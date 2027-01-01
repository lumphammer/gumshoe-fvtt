import type { Page } from "@playwright/test";

import { expect, test } from "./foundry.ts";

function getSetting(page: Page, key: string) {
  return page.evaluate(
    (key) => game.settings.get("investigator", key as never) as unknown,
    key,
  );
}

test("a new world gets the Trail of Cthulhu rules", async ({ page }) => {
  // the test world was made fresh for this run
  expect(await getSetting(page, "useStabilityRules")).toBe(true);
  expect(await getSetting(page, "useSanityRules")).toBe(true);
  expect(await getSetting(page, "stabilityStates")).toMatchObject({
    shattered: { name: "Blasted" },
    gone: { name: "Doomed" },
  });
});
