import type { Locator, Page } from "@playwright/test";

import {
  createActor,
  createOwnedItem,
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

const professorsPillars = [
  "Scientific progress",
  "Human dignity",
  "Boston University",
];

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

type Kind = "pillarOfSanity" | "sourceOfStability";

type Support = {
  name: string;
  isLost: boolean;
  notes: string;
  actorUuid?: string | null;
};

async function getSupports(
  page: Page,
  actorId: string,
  type: Kind,
): Promise<Support[]> {
  return page.evaluate(
    ({ actorId, type }) =>
      game.actors
        .get(actorId)!
        .items.filter((item) => item.type === type)
        .map((item) => ({
          name: item.name,
          ...(item.system.toObject() as unknown as Omit<Support, "name">),
        })),
    { actorId, type },
  );
}

async function getLost(page: Page, actorId: string) {
  return (await getSupports(page, actorId, "pillarOfSanity"))
    .filter(({ isLost }) => isLost)
    .map(({ name }) => name)
    .sort();
}

/** Professor Nicholls, with his three Pillars (PG p. 110) */
async function setUpProfessor(page: Page, sanity = 10) {
  const actorId = await createActor(page, { name: "Nicholls", type: "pc" });
  await updateAbility(page, actorId, "Sanity", {
    rating: sanity,
    pool: sanity,
  });
  for (const name of professorsPillars) {
    await createOwnedItem(page, actorId, { name, type: "pillarOfSanity" });
  }
  await updateAbility(page, actorId, "Stability", { rating: 10, pool: 10 });
  const sheet = await openSheet(page, `Actor.${actorId}`);
  return { actorId, sheet };
}

async function openPsyche(sheet: Locator) {
  await sheet.locator(".tab-strip > label", { hasText: "Psyche" }).click();
}

test.beforeEach(async ({ page }) => {
  await setSettings(page, {
    ...stabilityRulesOn,
    traumaTypes: fodgTraumaTypes(),
    useSanityRules: true,
    sanityAbility: "Sanity",
    usePillarsOfSanity: true,
    pillarLossStat: "potential",
    pcStats: {
      potential: { name: "Cthulhu Mythos Potential", default: 0 },
    },
  });
});

test("dropping below a multiple of 3 asks which Pillar crumbles", async ({
  page,
}) => {
  const { actorId } = await setUpProfessor(page);

  // 10 → 9 is still three
  await updateAbility(page, actorId, "Sanity", { rating: 9 });
  await expect(page.getByTestId("pillar-loss-card")).toHaveCount(0);

  await updateAbility(page, actorId, "Sanity", { rating: 8 });
  const card = lastChatMessage(page).getByTestId("pillar-loss-card");
  await expect(card).toContainText("Sanity 9 → 8");
  await expect(card.getByTestId("pillar-loss-remaining")).toHaveText(
    "Pillars of Sanity to lose: 1",
  );
  await card.getByRole("button", { name: "Human dignity: Crumbles" }).click();
  await expect(card.getByTestId("pillar-lost")).toHaveText(
    "Human dignity: crumbled",
  );
  await expect(card.getByTestId("pillar-loss-remaining")).toHaveText(
    "Pillars of Sanity to lose: 0",
  );
  await expect(card.getByRole("button", { name: /Crumbles/ })).toHaveCount(0);
  await expect.poll(() => getLost(page, actorId)).toEqual(["Human dignity"]);
  // cold comfort (PG p. 111)
  await expect.poll(() => getPotential(page, actorId)).toBe(1);

  // two at once, and only the standing ones are offered
  await updateAbility(page, actorId, "Sanity", { rating: 2 });
  const second = lastChatMessage(page).getByTestId("pillar-loss-card");
  await expect(second.getByTestId("pillar-loss-remaining")).toHaveText(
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

  // with none left, there's nothing to ask
  await updateAbility(page, actorId, "Sanity", { rating: 0 });
  await expect(page.getByTestId("pillar-loss-card")).toHaveCount(2);
});

test("a smashed Pillar costs a 6-point Stability test", async ({ page }) => {
  const { actorId } = await setUpProfessor(page);
  await updateAbility(page, actorId, "Sanity", { rating: 7 });
  const card = lastChatMessage(page).getByTestId("pillar-loss-card");
  await card
    .getByRole("button", { name: "Boston University: Smashed" })
    .click();
  await expect(card.getByTestId("pillar-lost")).toHaveText(
    "Boston University: smashed",
  );
  await expect.poll(() => getPotential(page, actorId)).toBe(1);

  await card.getByRole("button", { name: "6-point Stability test" }).click();
  const panel = page.getByRole("dialog", { name: "6-point Stability test" });
  // it's themed, though the card isn't: or it's see-through
  await expect(panel).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(panel).not.toHaveCSS("box-shadow", "none");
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
      .getByTestId("pillar-loss-card")
      .getByRole("button", { name: "6-point Stability test" }),
  ).toHaveCount(0);
});

test("the Psyche tab: add a Pillar, edit it, lose it, get it back", async ({
  page,
}) => {
  const { actorId, sheet } = await setUpProfessor(page, 8);
  await openPsyche(sheet);
  const section = sheet.getByTestId("pillars");
  const names = () => section.getByTestId("support-row").allTextContents();
  // sources are off
  await expect(sheet.getByTestId("sources")).toHaveCount(0);
  await expect(section.getByTestId("supported-count")).toHaveText("3 of 2");

  // adding one opens its sheet, however many the rating supports
  await section.getByRole("button", { name: "Add Pillar" }).click();
  const pillar = page.locator(".application", {
    has: page.locator("h1 [contenteditable]", { hasText: "New Pillar" }),
  });
  await expect(pillar).toBeVisible();
  const id = await page.evaluate(
    (actorId) => game.actors.get(actorId)!.items.getName("New Pillar")!.id,
    actorId,
  );
  const pillarSheet = await openSheet(page, `Actor.${actorId}.Item.${id}`);
  await pillarSheet.locator("h1 [contenteditable]").fill("Alma mater");
  await expect
    .poll(names)
    .toEqual([
      "Alma mater",
      "Boston University",
      "Human dignity",
      "Scientific progress",
    ]);
  // a Pillar isn't anyone
  await expect(pillarSheet.getByTestId("linked-actor")).toHaveCount(0);

  // lost, it goes to the end, crossed out
  await section.getByRole("button", { name: "Mark lost" }).first().click();
  await expect
    .poll(names)
    .toEqual([
      "Boston University",
      "Human dignity",
      "Scientific progress",
      "Alma mater",
    ]);
  await expect(
    section.getByRole("button", { name: "Alma mater (lost)" }),
  ).toBeVisible();
  await expect(section.getByTestId("supported-count")).toHaveText("3 of 2");
  // that's by hand: it doesn't raise the stat
  expect(await getPotential(page, actorId)).toBeUndefined();
  await section.getByRole("button", { name: "Not lost after all" }).click();
  await expect.poll(() => getLost(page, actorId)).toEqual([]);
  // the count follows the rating
  await updateAbility(page, actorId, "Sanity", { rating: 9 });
  await expect(section.getByTestId("supported-count")).toHaveText("4 of 3");
});

test("a Source of Stability can be linked to an actor", async ({ page }) => {
  await setSettings(page, {
    usePillarsOfSanity: false,
    useSourcesOfStability: true,
    stabilityPerSource: 3,
  });
  const actorId = await createActor(page, { name: "Nicholls", type: "pc" });
  await updateAbility(page, actorId, "Stability", { rating: 7, pool: 7 });
  const npcId = await createActor(page, { name: "Dr Armitage", type: "npc" });
  const id = await createOwnedItem(page, actorId, {
    name: "Henry",
    type: "sourceOfStability",
  });
  const sheet = await openSheet(page, `Actor.${actorId}`);
  await openPsyche(sheet);
  const section = sheet.getByTestId("sources");
  await expect(sheet.getByTestId("pillars")).toHaveCount(0);
  await expect(section.getByTestId("supported-count")).toHaveText("1 of 2");
  // they don't have to go by the rating
  await setSettings(page, { stabilityPerSource: 0 });
  await expect(section.getByTestId("supported-count")).toHaveCount(0);

  const source = await openSheet(page, `Actor.${actorId}.Item.${id}`);
  const zone = source.getByTestId("linked-actor");
  await zone.evaluate((element, uuid) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.setData("text/plain", JSON.stringify({ type: "Actor", uuid }));
    element.dispatchEvent(
      new DragEvent("drop", { dataTransfer, bubbles: true, cancelable: true }),
    );
  }, `Actor.${npcId}`);
  await expect(zone).toContainText("Dr Armitage");
  const getLink = async () =>
    (await getSupports(page, actorId, "sourceOfStability"))[0]?.actorUuid;
  await expect.poll(getLink).toBe(`Actor.${npcId}`);
  await zone.getByRole("button", { name: "Unlink" }).click();
  await expect.poll(getLink).toBeNull();
});

test("no card with Pillars off, or for another ability", async ({ page }) => {
  const { actorId } = await setUpProfessor(page);
  await updateAbility(page, actorId, "Stability", { rating: 5 });
  await setSettings(page, { usePillarsOfSanity: false });
  await updateAbility(page, actorId, "Sanity", { rating: 5 });
  await expect(page.getByTestId("pillar-loss-card")).toHaveCount(0);
});

test("with no trauma types, a smashed one's test is made by hand", async ({
  page,
}) => {
  await setSettings(page, { traumaTypes: [] });
  const { actorId } = await setUpProfessor(page);
  await updateAbility(page, actorId, "Sanity", { rating: 7 });
  const card = lastChatMessage(page).getByTestId("pillar-loss-card");
  await card
    .getByRole("button", { name: "Boston University: Smashed" })
    .click();
  await expect(
    card.getByRole("button", { name: "6-point Stability test" }),
  ).toHaveCount(0);
  await card.getByRole("button", { name: "It's made" }).click();
  await expect(card.getByTestId("pillar-loss-test-by-hand")).toHaveCount(0);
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
  const card = page.getByTestId("pillar-loss-card");
  await expect(card).toContainText("Sanity 6 → 4");
  await expect(card.getByTestId("pillar-loss-remaining")).toHaveText(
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
  const card = lastChatMessage(player).getByTestId("pillar-loss-card");
  await card.getByRole("button", { name: "Human dignity: Crumbles" }).click();
  await expect(card.getByTestId("pillar-lost")).toHaveText(
    "Human dignity: crumbled",
  );
  await expect.poll(() => getPotential(page, actorId)).toBe(1);
  // and only one goes, whoever else clicks
  await expect(
    lastChatMessage(page)
      .getByTestId("pillar-loss-card")
      .getByRole("button", { name: /Crumbles/ }),
  ).toHaveCount(0);
  await expect.poll(() => getLost(page, actorId)).toEqual(["Human dignity"]);
});

test("notes fields the Psyche tab replaces are hidden once they're empty", async ({
  page,
}) => {
  await setSettings(page, {
    longNotes: ["Notes", "Pillars of Sanity", "Sources of Stability"],
  });
  const actorId = await createActor(page, { name: "Nicholls", type: "pc" });
  const uuid = `Actor.${actorId}`;
  const setNotes = (longNotes: string[]) =>
    page.evaluate(
      async ({ actorId, longNotes }) => {
        await game.actors.get(actorId)!.update({ system: { longNotes } });
      },
      { actorId, longNotes },
    );
  const sheet = await openSheet(page, uuid);
  const openTab = (name: string) =>
    sheet.locator(".tab-strip > label", { hasText: name }).click();
  const headings = sheet.locator("h3", {
    hasText: /^(Notes|Pillars of Sanity|Sources of Stability)$/,
  });
  await openTab("Notes");
  // Sources are off, so that's still where they go
  await expect(headings).toHaveText(["Notes", "Sources of Stability"]);

  await setNotes(["", "<p>Human dignity</p>", ""]);
  const all = ["Notes", "Pillars of Sanity", "Sources of Stability"];
  await expect(headings).toHaveText(all);
  await expect(sheet.getByTestId("replaced-notes-hint")).toHaveCount(1);
  await expect(sheet).toContainText("Human dignity");

  // emptied, it stays put, even after a look at another tab
  await setNotes(["", "<p></p>", ""]);
  await expect(sheet).not.toContainText("Human dignity");
  await expect(headings).toHaveText(all);
  await openTab("Psyche");
  await openTab("Notes");
  await expect(headings).toHaveText(all);

  // but not once the sheet's been closed
  await page.evaluate(async (actorId) => {
    await game.actors.get(actorId)!.sheet!.close();
  }, actorId);
  await openSheet(page, uuid);
  await openTab("Notes");
  await expect(headings).toHaveText(["Notes", "Sources of Stability"]);

  // with Pillars off, it's back
  await setSettings(page, { usePillarsOfSanity: false });
  await expect(headings).toHaveText(all);
});
