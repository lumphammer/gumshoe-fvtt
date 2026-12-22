import type { Page } from "@playwright/test";

import {
  createActor,
  createPlayer,
  giveOwnership,
  expect,
  forceDice,
  lastChatMessage,
  openSheet,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";
import { fodgTraumaTypes, stabilityRulesOn } from "./stabilitySettings.ts";

// Pillars of Sanity: one for each 3 full points of Sanity's rating, and one
// goes each time it drops below a multiple of 3 (Trail of Cthulhu 2e, PG pp.
// 69, 110–111)

const pillars = {
  name: "Pillars of Sanity",
  type: "item",
  countedBy: "Sanity",
  loseOnRatingDrop: true,
  lossStat: "potential",
};

async function getPotential(page: Page, actorId: string) {
  return page.evaluate(
    (actorId) =>
      (
        game.actors.get(actorId)!.system as unknown as {
          stats: Record<string, number>;
        }
      ).stats["potential"],
    actorId,
  );
}

async function getLost(page: Page, actorId: string) {
  return page.evaluate(
    (actorId) =>
      game.actors
        .get(actorId)!
        .items.filter(
          (item) =>
            item.type === "personalDetail" &&
            (item.system as unknown as { lost: boolean }).lost,
        )
        .map((item) => item.name)
        .sort(),
    actorId,
  );
}

/** Professor Nicholls, with his three Pillars (PG p. 110) */
async function setUpProfessor(page: Page, sanity = 10) {
  const actorId = await createActor(page, { name: "Nicholls", type: "pc" });
  await updateAbility(page, actorId, "Sanity", {
    rating: sanity,
    pool: sanity,
  });
  await updateAbility(page, actorId, "Stability", { rating: 10, pool: 10 });
  await page.evaluate(async (actorId) => {
    await game.actors.get(actorId)!.createEmbeddedDocuments(
      "Item",
      ["Scientific progress", "Human dignity", "Boston University"].map(
        (name) => ({ type: "personalDetail", name, system: { slotIndex: 0 } }),
      ),
    );
  }, actorId);
  const sheet = await openSheet(page, `Actor.${actorId}`);
  return { actorId, sheet };
}

test.beforeEach(async ({ page }) => {
  await setSettings(page, {
    ...stabilityRulesOn,
    traumaTypes: fodgTraumaTypes(),
    personalDetails: [pillars],
    pcStats: {
      potential: { name: "Cthulhu Mythos Potential", default: 0 },
    },
  });
});

test("dropping below a multiple of 3 asks which Pillar crumbles", async ({
  page,
}) => {
  const { actorId, sheet } = await setUpProfessor(page);
  await expect(sheet.getByTestId("detail-count")).toHaveText("3/3");

  // 10 → 9 is still three
  await updateAbility(page, actorId, "Sanity", { rating: 9 });
  await expect(sheet.getByTestId("detail-count")).toHaveText("3/3");
  await expect(page.getByTestId("detail-loss-card")).toHaveCount(0);

  await updateAbility(page, actorId, "Sanity", { rating: 8 });
  const card = lastChatMessage(page).getByTestId("detail-loss-card");
  await expect(card).toContainText("Sanity 9 → 8");
  await expect(card.getByTestId("detail-loss-remaining")).toHaveText(
    "Pillars of Sanity to lose: 1",
  );
  await expect(sheet.getByTestId("detail-count")).toHaveText("3/2");
  await card.getByRole("button", { name: "Human dignity: Crumbles" }).click();
  await expect(card.getByTestId("detail-lost")).toHaveText(
    "Human dignity: crumbled",
  );
  await expect(card.getByTestId("detail-loss-remaining")).toHaveText(
    "Pillars of Sanity to lose: 0",
  );
  await expect(card.getByRole("button", { name: /Crumbles/ })).toHaveCount(0);
  await expect.poll(() => getLost(page, actorId)).toEqual(["Human dignity"]);
  // cold comfort (PG p. 111)
  await expect.poll(() => getPotential(page, actorId)).toBe(1);
  await expect(sheet.getByTestId("detail-count")).toHaveText("2/2");

  // two at once, and only the standing ones are offered
  await updateAbility(page, actorId, "Sanity", { rating: 2 });
  const second = lastChatMessage(page).getByTestId("detail-loss-card");
  await expect(second.getByTestId("detail-loss-remaining")).toHaveText(
    "Pillars of Sanity to lose: 2",
  );
  await expect(second.getByRole("button", { name: /Crumbles/ })).toHaveCount(2);
  await second
    .getByRole("button", { name: "Scientific progress: Crumbles" })
    .click();
  await second
    .getByRole("button", { name: "Boston University: Crumbles" })
    .click();
  await expect.poll(() => getPotential(page, actorId)).toBe(3);
  await expect(sheet.getByTestId("detail-count")).toHaveText("0/0");
  // and no room for a new one
  await expect(sheet.getByText("Create")).toHaveCount(0);

  // with none left, there's nothing to ask
  await updateAbility(page, actorId, "Sanity", { rating: 0 });
  await expect(page.getByTestId("detail-loss-card")).toHaveCount(2);
});

test("a smashed Pillar costs a 6-point Stability test", async ({ page }) => {
  const { actorId } = await setUpProfessor(page);
  await updateAbility(page, actorId, "Sanity", { rating: 7 });
  const card = lastChatMessage(page).getByTestId("detail-loss-card");
  await card
    .getByRole("button", { name: "Boston University: Smashed" })
    .click();
  await expect(card.getByTestId("detail-lost")).toHaveText(
    "Boston University: smashed",
  );
  await expect.poll(() => getPotential(page, actorId)).toBe(1);

  await card.getByRole("button", { name: "6-point Stability test" }).click();
  const panel = page.getByRole("dialog", { name: "6-point Stability test" });
  await expect(panel.getByLabel("Trauma")).toHaveValue("violence");
  await expect(panel.getByLabel("Potential loss")).toHaveValue("6");
  await panel.getByRole("button", { name: "Test", exact: true }).click();
  await expect(panel).toBeHidden();
  await expect(
    lastChatMessage(page).getByTestId("trauma-test-card"),
  ).toBeVisible();
  // it's been made
  await expect(
    page
      .getByTestId("detail-loss-card")
      .getByRole("button", { name: "6-point Stability test" }),
  ).toHaveCount(0);
});

test("a Pillar can be marked lost on its sheet, and another made", async ({
  page,
}) => {
  const { actorId, sheet } = await setUpProfessor(page);
  // full up: no room for another
  await expect(sheet.getByText("Create")).toHaveCount(0);
  const id = await page.evaluate(
    (actorId) => game.actors.get(actorId)!.items.getName("Human dignity")!.id,
    actorId,
  );
  const itemSheet = await openSheet(page, `Actor.${actorId}.Item.${id}`);
  await itemSheet.getByLabel("Lost").click();
  await expect.poll(() => getLost(page, actorId)).toEqual(["Human dignity"]);
  await expect(sheet.getByTestId("detail-count")).toHaveText("2/3");
  await expect(sheet.getByText("Create")).toBeVisible();
  // there's room, so it's added without asking whether to replace
  await sheet.getByText("Create").click();
  await expect(sheet.getByTestId("detail-count")).toHaveText("3/3");
  await expect(page.getByText("Replace or add?")).toHaveCount(0);

  // other personal details have no such thing
  await setSettings(page, {
    personalDetails: [{ name: "Pillars of Sanity", type: "item" }],
  });
  await expect(itemSheet.getByLabel("Lost")).toHaveCount(0);
  await expect(sheet.getByTestId("detail-count")).toHaveCount(0);
});

test("Sanity lost to a shock asks too", async ({ page }) => {
  await setSettings(page, {
    useStabilityStates: true,
    useSanityRules: true,
    sanityAbility: "Sanity",
  });
  const { actorId } = await setUpProfessor(page, 6);
  await updateAbility(page, actorId, "Stability", { rating: 6, pool: 2 });
  const id = await page.evaluate(
    (actorId) => game.actors.get(actorId)!.items.getName("Stability")!.id,
    actorId,
  );
  const sheet = await openSheet(page, `Actor.${actorId}.Item.${id}`);
  // Shattered by the Unnatural: 2 Sanity, from 6 to 4
  await sheet.getByLabel("Trauma").selectOption("unnatural");
  await sheet.getByLabel("Potential loss").selectOption("8");
  await forceDice(page, 1);
  await sheet.getByRole("button", { name: "Test", exact: true }).click();
  const card = page.getByTestId("detail-loss-card");
  await expect(card).toContainText("Sanity 6 → 4");
  await expect(card.getByTestId("detail-loss-remaining")).toHaveText(
    "Pillars of Sanity to lose: 1",
  );
});

test("the player says which goes, when the GM drops Sanity", async ({
  page,
  joinAs,
}) => {
  const { actorId } = await setUpProfessor(page);
  const playerId = await createPlayer(page, "Edith");
  await giveOwnership(page, actorId, playerId);
  const player = await joinAs("Edith");

  // the GM changes it, but the card's the player's to settle
  await updateAbility(page, actorId, "Sanity", { rating: 8 });
  const card = lastChatMessage(player).getByTestId("detail-loss-card");
  await card.getByRole("button", { name: "Human dignity: Crumbles" }).click();
  await expect(card.getByTestId("detail-lost")).toHaveText(
    "Human dignity: crumbled",
  );
  await expect.poll(() => getPotential(page, actorId)).toBe(1);
  // and only one goes, whoever else clicks
  await expect(
    lastChatMessage(page)
      .getByTestId("detail-loss-card")
      .getByRole("button", { name: /Crumbles/ }),
  ).toHaveCount(0);
  await expect.poll(() => getLost(page, actorId)).toEqual(["Human dignity"]);
});
