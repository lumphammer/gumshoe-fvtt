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

/** Sanity's, as Trail of Cthulhu 2e has them */
const pillars = {
  label: "Pillars of Sanity",
  loseOnRatingDrop: true,
  lossStat: "potential",
};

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

type Entry = {
  id: string;
  name: string;
  lost: boolean;
  notes: string;
  actorUuid: string;
};

async function getEntries(page: Page, actorId: string): Promise<Entry[]> {
  return page.evaluate(
    (actorId) =>
      (
        game.actors.get(actorId)!.items.getName("Sanity")!
          .system as unknown as {
          supports: { entries: Entry[] };
        }
      ).supports.entries,
    actorId,
  );
}

async function getLost(page: Page, actorId: string) {
  return (await getEntries(page, actorId))
    .filter(({ lost }) => lost)
    .map(({ name }) => name)
    .sort();
}

/** Professor Nicholls, with his three Pillars (PG p. 110) */
async function setUpProfessor(page: Page, sanity = 10) {
  const actorId = await createActor(page, { name: "Nicholls", type: "pc" });
  // in the header, unless a test puts it on the tracker
  await updateAbility(page, actorId, "Sanity", {
    rating: sanity,
    pool: sanity,
    showTracker: false,
    supports: {
      ...pillars,
      entries: professorsPillars.map((name, i) => ({
        id: `pillar${i}`,
        name,
        lost: false,
        notes: "",
        actorUuid: "",
      })),
    },
  });
  await updateAbility(page, actorId, "Stability", { rating: 10, pool: 10 });
  const sheet = await openSheet(page, `Actor.${actorId}`);
  return { actorId, sheet };
}

async function openAbility(page: Page, actorId: string, name: string) {
  const id = await page.evaluate(
    ({ actorId, name }) => game.actors.get(actorId)!.items.getName(name)!.id,
    { actorId, name },
  );
  return openSheet(page, `Actor.${actorId}.Item.${id}`);
}

test.beforeEach(async ({ page }) => {
  await setSettings(page, {
    ...stabilityRulesOn,
    traumaTypes: fodgTraumaTypes(),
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
  await expect(page.getByTestId("detail-loss-card")).toHaveCount(0);

  await updateAbility(page, actorId, "Sanity", { rating: 8 });
  const card = lastChatMessage(page).getByTestId("detail-loss-card");
  await expect(card).toContainText("Sanity 9 → 8");
  await expect(card.getByTestId("detail-loss-remaining")).toHaveText(
    "Pillars of Sanity to lose: 1",
  );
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

test("on the ability's sheet: edit one, link someone, lose and delete it", async ({
  page,
}) => {
  const { actorId } = await setUpProfessor(page);
  const npcId = await createActor(page, { name: "Dr Armitage", type: "npc" });
  const sheet = await openAbility(page, actorId, "Sanity");
  const list = sheet.getByRole("list", { name: "Pillars of Sanity" });
  // full up: no room for another
  await expect(list.getByRole("button", { name: /^Add/ })).toHaveCount(0);

  await list.getByRole("button", { name: "Human dignity (needs 6)" }).click();
  // named for it, so its name changes as it does
  const editor = page.getByRole("dialog", { name: /^Human/ });
  await editor.getByLabel("Name").fill("Human decency");
  await editor.getByLabel("Notes").fill("Everyone deserves kindness");
  await editor.getByLabel("Notes").blur();
  await expect
    .poll(async () => (await getEntries(page, actorId))[1])
    .toMatchObject({
      name: "Human decency",
      notes: "Everyone deserves kindness",
    });

  // someone it's about, dropped from the sidebar
  const zone = editor.getByTestId("support-actor");
  await zone.evaluate((element, uuid) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.setData("text/plain", JSON.stringify({ type: "Actor", uuid }));
    element.dispatchEvent(
      new DragEvent("drop", { dataTransfer, bubbles: true, cancelable: true }),
    );
  }, `Actor.${npcId}`);
  await expect(zone.getByRole("button", { name: "Dr Armitage" })).toBeVisible();
  await expect
    .poll(async () => (await getEntries(page, actorId))[1]?.actorUuid)
    .toBe(`Actor.${npcId}`);
  await zone.getByRole("button", { name: "Unlink" }).click();
  await expect
    .poll(async () => (await getEntries(page, actorId))[1]?.actorUuid)
    .toBe("");

  // lost, it goes to the end, crossed out, and leaves room
  await editor.getByRole("button", { name: "Mark it lost" }).click();
  await expect(editor).toBeHidden();
  await expect.poll(() => getLost(page, actorId)).toEqual(["Human decency"]);
  await expect(
    list.getByRole("button", { name: "Human decency (lost)" }),
  ).toBeVisible();
  await list.getByRole("button", { name: "Add to Pillars of Sanity" }).click();
  const add = page.getByRole("dialog", { name: "Add to Pillars of Sanity" });
  await add.getByLabel("Name").fill("The scientific method");
  await add.getByRole("button", { name: "Add" }).click();
  await expect
    .poll(async () => (await getEntries(page, actorId)).map(({ name }) => name))
    .toEqual([
      "Scientific progress",
      "Human decency",
      "Boston University",
      "The scientific method",
    ]);
  await expect(list.getByRole("button", { name: /^Add/ })).toHaveCount(0);

  // full again, so it can't come back
  await list.getByRole("button", { name: "Human decency (lost)" }).click();
  const lostEditor = page.getByRole("dialog", { name: "Human decency" });
  await expect(
    lostEditor.getByRole("button", { name: "Not lost after all" }),
  ).toBeDisabled();

  // and gone for good
  await lostEditor.getByRole("button", { name: "Delete" }).click();
  await expect
    .poll(async () => (await getEntries(page, actorId)).length)
    .toBe(3);
});

test("its settings say what the rating supports", async ({ page }) => {
  const actorId = await createActor(page, { name: "Nicholls", type: "pc" });
  const sheet = await openAbility(page, actorId, "Stability");
  const toggleSettings = sheet.locator(
    '.window-header [data-action="toggleSheetSettings"]',
  );
  await toggleSettings.click();
  await expect(sheet.getByLabel("Lost when the rating drops?")).toHaveCount(0);
  await sheet
    .getByLabel("What its rating supports")
    .fill("Sources of Stability");
  await sheet.getByLabel("What its rating supports").blur();
  await sheet.getByLabel("Lost when the rating drops?").click();
  await sheet
    .getByLabel("Stat raised for each one lost")
    .selectOption("potential");
  await expect
    .poll(() =>
      page.evaluate(
        (actorId) =>
          (
            game.actors.get(actorId)!.items.getName("Stability")!
              .system as unknown as { supports: unknown }
          ).supports,
        actorId,
      ),
    )
    .toMatchObject({
      label: "Sources of Stability",
      loseOnRatingDrop: true,
      lossStat: "potential",
    });
  await toggleSettings.click();
  // with nothing yet, and no rating to support any
  await expect(
    sheet.getByText("Sources of Stability", { exact: true }),
  ).toBeVisible();
});

test("with no trauma types, a smashed one's test is made by hand", async ({
  page,
}) => {
  await setSettings(page, { traumaTypes: [] });
  const { actorId } = await setUpProfessor(page);
  await updateAbility(page, actorId, "Sanity", { rating: 7 });
  const card = lastChatMessage(page).getByTestId("detail-loss-card");
  await card
    .getByRole("button", { name: "Boston University: Smashed" })
    .click();
  await expect(
    card.getByRole("button", { name: "6-point Stability test" }),
  ).toHaveCount(0);
  await card.getByRole("button", { name: "It's made" }).click();
  await expect(card.getByTestId("detail-loss-test-by-hand")).toHaveCount(0);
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

test("on Sanity's tracker: markers, a list in order, and room", async ({
  page,
}) => {
  const { actorId, sheet } = await setUpProfessor(page);
  await updateAbility(page, actorId, "Sanity", {
    showTracker: true,
    rating: 8,
    pool: 4,
  });
  const list = sheet.getByRole("list", { name: "Pillars of Sanity" });
  const names = () => list.getByTestId("support-name").allTextContents();
  // 8 supports two: the third is past it, with no number
  await expect(
    list.getByRole("button", { name: "Scientific progress (needs 3)" }),
  ).toBeVisible();
  await expect(
    list.getByRole("button", { name: "Human dignity (needs 6), next to go" }),
  ).toBeVisible();
  await expect(
    list.getByRole("button", { name: "Boston University", exact: true }),
  ).toBeVisible();
  const tracker = sheet.getByRole("radiogroup", { name: "Sanity" });
  await expect(tracker.getByTestId("detail-marker")).toHaveCount(2);
  await expect(tracker.getByRole("radio", { name: "3" })).toHaveAttribute(
    "title",
    "Scientific progress",
  );

  // Alt and the arrow keys move one, keeping it focused
  const first = list.getByRole("button", { name: /Scientific progress/ });
  await first.focus();
  await page.keyboard.press("Alt+ArrowDown");
  await expect
    .poll(names)
    .toEqual(["Human dignity", "Scientific progress", "Boston University"]);
  await expect(first).toBeFocused();
  await expect(tracker.getByRole("radio", { name: "3" })).toHaveAttribute(
    "title",
    "Human dignity",
  );

  // and so does dragging
  await list
    .getByTestId("support-entry")
    .filter({ hasText: "Boston University" })
    .dragTo(list.getByTestId("support-entry").first());
  await expect
    .poll(names)
    .toEqual(["Boston University", "Human dignity", "Scientific progress"]);

  // a lost one goes to the end, crossed out, and leaves room
  await page.evaluate(async (actorId) => {
    const sanity = game.actors.get(actorId)!.items.getName("Sanity")!;
    const { entries } = (
      sanity.system as unknown as { supports: { entries: { name: string }[] } }
    ).supports;
    await sanity.update({
      system: {
        supports: {
          entries: entries.map((entry) => ({
            ...entry,
            lost: entry.name === "Human dignity",
          })),
        },
      },
    });
  }, actorId);
  await expect(
    list.getByRole("button", { name: "Human dignity (lost)" }),
  ).toBeVisible();
  await expect
    .poll(names)
    .toEqual(["Boston University", "Scientific progress", "Human dignity"]);
  await expect(list.getByRole("button", { name: /^Add/ })).toHaveCount(0);
  await updateAbility(page, actorId, "Sanity", { rating: 9 });
  await expect(tracker.getByTestId("detail-marker")).toHaveCount(3);
  await expect(
    tracker.locator('[data-testid="detail-marker"][data-empty]'),
  ).toHaveCount(1);
  await list.getByRole("button", { name: "Add to Pillars of Sanity" }).click();
  const add = page.getByRole("dialog", { name: "Add to Pillars of Sanity" });
  await add.getByLabel("Name").fill("Miskatonic");
  await add.getByRole("button", { name: "Add" }).click();
  await expect(list.getByTestId("support-entry")).toHaveCount(4);
  await expect(list.getByRole("button", { name: /^Add/ })).toHaveCount(0);
});
