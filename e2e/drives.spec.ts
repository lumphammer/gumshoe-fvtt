import type { Page } from "@playwright/test";

import {
  createActor,
  expect,
  lastChatMessage,
  openSheet,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";

// Resisting a Drive costs Stability, and obeying it gives some back (Trail of
// Cthulhu 2e, PG p. 109)

async function getStability(page: Page, actorId: string) {
  return page.evaluate(
    (actorId) =>
      (
        game.actors.get(actorId)!.items.getName("Stability")!
          .system as unknown as { pool: number }
      ).pool,
    actorId,
  );
}

/** A PC with a Drive called Revenge, and their sheet */
async function setUpDrive(page: Page, stability: number) {
  const actorId = await createActor(page, { name: "Avenger", type: "pc" });
  await updateAbility(page, actorId, "Stability", {
    rating: 15,
    pool: stability,
  });
  await page.evaluate(async (actorId) => {
    const actor = game.actors.get(actorId)!;
    await actor.createEmbeddedDocuments("Item", [
      { type: "personalDetail", name: "Revenge", system: { slotIndex: 0 } },
    ]);
  }, actorId);
  const sheet = await openSheet(page, `Actor.${actorId}`);
  return { actorId, sheet };
}

test.beforeEach(async ({ page }) => {
  await setSettings(page, {
    personalDetails: [{ name: "Drive", type: "item", drive: true }],
  });
});

test("resisting a hard driver costs 4, or a third of the pool", async ({
  page,
}) => {
  const { actorId, sheet } = await setUpDrive(page, 15);
  await sheet.getByRole("button", { name: "Resist or obey Revenge" }).click();
  const panel = page.getByRole("dialog", { name: "Resist or obey Revenge" });
  await expect(panel.getByTestId("drive-resist-hard")).toHaveText("Resist -5");
  await expect(panel.getByTestId("drive-resist-soft")).toHaveText("Resist -2");
  // already full
  await expect(panel.getByTestId("drive-obey-hard")).toHaveText("Obey +0");
  await panel.getByTestId("drive-resist-hard").click();
  await expect(panel).toBeHidden();
  await expect.poll(() => getStability(page, actorId)).toBe(10);

  const card = lastChatMessage(page);
  await expect(card).toContainText("Revenge: resisted a hard driver");
  await expect(card.getByTestId("refreshed-pools")).toHaveText(
    "Stability -5 (15 → 10)",
  );
  // the GM didn't mean it
  await card.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => getStability(page, actorId)).toBe(15);

  // now 4 is more than a third, and there's room to obey
  await updateAbility(page, actorId, "Stability", { pool: 6 });
  await sheet.getByRole("button", { name: "Resist or obey Revenge" }).click();
  await expect(panel.getByTestId("drive-obey-hard")).toHaveText("Obey +2");
  await expect(panel.getByTestId("drive-obey-soft")).toHaveText("Obey +1");
  await panel.getByTestId("drive-resist-hard").click();
  await expect.poll(() => getStability(page, actorId)).toBe(2);
});

test("obeying gives some back, but not past the rating", async ({ page }) => {
  const { actorId, sheet } = await setUpDrive(page, 14);
  const open = () =>
    sheet.getByRole("button", { name: "Resist or obey Revenge" }).click();
  const panel = page.getByRole("dialog", { name: "Resist or obey Revenge" });
  await open();
  // only 1 short of the rating
  await expect(panel.getByTestId("drive-obey-hard")).toHaveText("Obey +1");
  await expect(
    panel.getByRole("button", { name: "Hard driver: Obey +1" }),
  ).toBeVisible();
  await panel.getByTestId("drive-obey-hard").click();
  await expect.poll(() => getStability(page, actorId)).toBe(15);
  await expect(lastChatMessage(page)).toContainText(
    "Revenge: obeyed a hard driver",
  );
  await expect(lastChatMessage(page).getByTestId("refreshed-pools")).toHaveText(
    "Stability +1 (14 → 15)",
  );

  // full: there's nothing to gain, but obeying still goes on the record
  await open();
  await expect(panel).toContainText("Stability: 15/15");
  await expect(panel.getByTestId("drive-obey-soft")).toHaveText("Obey +0");
  await panel.getByTestId("drive-obey-soft").click();
  await expect(lastChatMessage(page)).toContainText(
    "Revenge: obeyed a soft driver",
  );
  await expect(lastChatMessage(page).getByTestId("refreshed-pools")).toHaveText(
    "Stability +0 (15 → 15)",
  );
  await expect.poll(() => getStability(page, actorId)).toBe(15);

  await updateAbility(page, actorId, "Stability", { pool: 3 });
  await open();
  await panel.getByTestId("drive-resist-soft").click();
  await expect.poll(() => getStability(page, actorId)).toBe(1);
  await open();
  await panel.getByTestId("drive-obey-soft").click();
  await expect.poll(() => getStability(page, actorId)).toBe(2);
});

test("only Drives have it", async ({ page }) => {
  const { sheet } = await setUpDrive(page, 10);
  await expect(
    sheet.getByRole("button", { name: "Resist or obey Revenge" }),
  ).toBeVisible();
  await setSettings(page, {
    personalDetails: [{ name: "Drive", type: "item" }],
  });
  await expect(
    sheet.getByRole("button", { name: "Resist or obey Revenge" }),
  ).toHaveCount(0);
  // a text one, named by what's written in it
  await setSettings(page, {
    personalDetails: [{ name: "Drive", type: "text", drive: true }],
  });
  await expect(
    sheet.getByRole("button", { name: "Resist or obey Drive" }),
  ).toBeVisible();
});

test("a Drive's own sheet can resist or obey it", async ({ page }) => {
  const { actorId } = await setUpDrive(page, 15);
  const itemUuid = await page.evaluate(
    (actorId) => game.actors.get(actorId)!.items.getName("Revenge")!.uuid,
    actorId,
  );
  const itemSheet = await openSheet(page, itemUuid);
  await expect(itemSheet.getByText("Resist or obey")).toBeVisible();
  await itemSheet.getByTestId("drive-resist-soft").click();
  await expect.poll(() => getStability(page, actorId)).toBe(13);
  await expect(lastChatMessage(page)).toContainText(
    "Revenge: resisted a soft driver",
  );
  // the panel stays, and keeps up
  await expect(itemSheet.getByTestId("drive-obey-hard")).toHaveText("Obey +2");

  // not for other personal details
  await setSettings(page, {
    personalDetails: [{ name: "Drive", type: "item" }],
  });
  await expect(itemSheet.getByTestId("drive-resist-soft")).toBeHidden();
});
