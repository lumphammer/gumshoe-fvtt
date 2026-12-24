import type { Page } from "@playwright/test";

import {
  createActor,
  createOwnedItem,
  createPlayer,
  expect,
  giveOwnership,
  lastChatMessage,
  openSheet,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";
import { stabilityRulesOn } from "./stabilitySettings.ts";
import { goTo, openSystemSettings } from "./systemSettings.ts";

// Using Cthulhu Mythos costs Stability and Sanity, as the GM says (Trail of
// Cthulhu 2e, PG p. 110)

async function setUpScholar(page: Page) {
  await setSettings(page, {
    ...stabilityRulesOn,
    useStabilityStates: true,
    useSanityRules: true,
    sanityAbility: "Sanity",
    sanityCapAbility: "Cthulhu Mythos",
    useRevelationLosses: true,
    revelationLosses: [
      { name: "Distant", stability: 2, sanity: 0 },
      { name: "A clear danger", stability: 4, sanity: 2 },
    ],
  });
  const actorId = await createActor(page, { name: "Armitage", type: "pc" });
  await updateAbility(page, actorId, "Stability", { rating: 8, pool: 5 });
  await updateAbility(page, actorId, "Sanity", { rating: 7, pool: 7 });
  // (new PCs start with it, unrated)
  await updateAbility(page, actorId, "Cthulhu Mythos", { rating: 2, pool: 2 });
  const mythosId = await page.evaluate(
    (actorId) => game.actors.get(actorId)!.items.getName("Cthulhu Mythos")!.id,
    actorId,
  );
  return { actorId, mythosId };
}

const getPoints = (page: Page, actorId: string) =>
  page.evaluate((actorId) => {
    const of = (name: string) => {
      const item = game.actors
        .get(actorId)!
        .items.contents.find((item) => item.name === name)!;
      const { pool, rating } = item.system as { pool: number; rating: number };
      return `${pool}/${rating}`;
    };
    return {
      stability: of("Stability"),
      sanity: of("Sanity"),
      mythos: of("Cthulhu Mythos"),
    };
  }, actorId);

test("the GM says what a player's spend revealed, and can think again", async ({
  page,
  joinAs,
}) => {
  const { actorId, mythosId } = await setUpScholar(page);
  const playerId = await createPlayer(page, "Scholar");
  await giveOwnership(page, actorId, playerId);
  const player = await joinAs("Scholar");
  const sheet = await openSheet(player, `Actor.${actorId}.Item.${mythosId}`);
  await expect(sheet.getByTestId("revelation-warning")).toContainText(
    "costs Stability, Sanity or both",
  );
  await sheet.getByText("1", { exact: true }).click();
  await sheet.getByRole("button", { name: "Spend", exact: true }).click();

  // it's for the GM to say
  const seen = lastChatMessage(player).getByTestId("revelation-card");
  await expect(seen).toContainText("Cthulhu Mythos: spent 1");
  await expect(seen).toContainText("Waiting for the GM");
  await expect(seen.getByRole("button")).toHaveCount(0);

  const card = lastChatMessage(page).getByTestId("revelation-card");
  await expect(card.getByLabel("Stability loss")).toHaveValue("2");
  await expect(card.getByLabel("Sanity loss")).toHaveValue("0");
  await card
    .getByLabel("What did it reveal?")
    .selectOption({ label: "A clear danger" });
  await expect(card.getByLabel("Stability loss")).toHaveValue("4");
  await card.getByLabel("Sanity loss").fill("1");
  await card.getByRole("button", { name: "Apply" }).click();
  const losses = seen.getByTestId("revelation-losses");
  await expect(losses).toContainText("Stability -4 (5 → 1)");
  await expect(losses).toContainText("Sanity Rating -1 (7 → 6)");
  await expect(seen).toContainText("A clear danger");
  await expect(seen.getByRole("button")).toHaveCount(0);
  expect(await getPoints(page, actorId)).toEqual({
    stability: "1/8",
    sanity: "6/6",
    mythos: "1/2",
  });

  await card.getByRole("button", { name: "Undo" }).click();
  await expect(card.getByRole("button", { name: "Apply" })).toBeVisible();
  expect(await getPoints(page, actorId)).toEqual({
    stability: "5/8",
    sanity: "7/7",
    mythos: "1/2",
  });

  // e.g. after a Terrible Revelation (PG p. 113)
  await card
    .getByLabel("What did it reveal?")
    .selectOption({ label: "Nothing that costs them" });
  await card.getByRole("button", { name: "Apply" }).click();
  await expect(losses).toHaveText("Nothing lost");
});

test("it costs them without spending any points, and a Pillar can go", async ({
  page,
}) => {
  const { actorId, mythosId } = await setUpScholar(page);
  await setSettings(page, { usePillarsOfSanity: true });
  await createOwnedItem(page, actorId, {
    name: "Human dignity",
    type: "pillarOfSanity",
  });
  // on the way to being Shattered
  await updateAbility(page, actorId, "Stability", { rating: 8, pool: -2 });
  const sheet = await openSheet(page, `Actor.${actorId}.Item.${mythosId}`);
  await sheet.getByRole("button", { name: "Use without spending" }).click();
  const card = page.getByTestId("revelation-card");
  await expect(card).toContainText("used without spending");
  await card
    .getByLabel("What did it reveal?")
    .selectOption({ label: "A clear danger" });
  await card.getByRole("button", { name: "Apply" }).click();
  await expect(card.getByTestId("revelation-losses")).toContainText(
    "Stability Rating -1 (8 → 7)",
  );
  expect(await getPoints(page, actorId)).toEqual({
    stability: "-6/7",
    sanity: "5/5",
    mythos: "2/2",
  });
  const pillarCard = page.getByTestId("pillar-loss-card");
  await expect(pillarCard).toContainText("Sanity 7 → 5");
  const remaining = pillarCard.getByTestId("pillar-loss-remaining");
  await expect(remaining).toHaveText("Pillars of Sanity to lose: 1");

  // undoing it saves the Pillar, too
  await card.getByRole("button", { name: "Undo" }).click();
  await expect(remaining).toHaveText("Pillars of Sanity to lose: 0");
  expect(await getPoints(page, actorId)).toEqual({
    stability: "-2/8",
    sanity: "7/7",
    mythos: "2/2",
  });
});

test("a private card still goes to the GM, and only what's left can be spent", async ({
  page,
  joinAs,
}) => {
  const { actorId, mythosId } = await setUpScholar(page);
  const playerId = await createPlayer(page, "Whisperer");
  await giveOwnership(page, actorId, playerId);
  const player = await joinAs("Whisperer");
  await player.evaluate(
    async ({ actorId, mythosId }) => {
      await game.settings.set("core", "messageMode", "self");
      const { system } = game.actors.get(actorId)!.items.get(mythosId)!;
      const ability = system as unknown as {
        spendAbility: (spend: number) => Promise<void>;
      };
      await Promise.all([ability.spendAbility(2), ability.spendAbility(2)]);
    },
    { actorId, mythosId },
  );
  await expect(
    player.locator("#notifications", {
      hasText: "Not enough Cthulhu Mythos points",
    }),
  ).toBeVisible();
  await expect(page.getByTestId("revelation-card")).toHaveCount(1);
  await expect(
    page.getByTestId("revelation-card").getByRole("button", { name: "Apply" }),
  ).toBeVisible();
  expect((await getPoints(page, actorId)).mythos).toBe("0/2");
});

test("a player can't write a card about someone else", async ({
  page,
  joinAs,
}) => {
  const { actorId } = await setUpScholar(page);
  await createPlayer(page, "Forger");
  const player = await joinAs("Forger");
  await player.evaluate(async (actorId) => {
    await ChatMessage.create({
      type: "revelation",
      content: '<div class="investigator-ability-test"></div>',
      system: {
        actorUuid: `Actor.${actorId}`,
        actorName: "Armitage",
        img: "",
        abilityName: "Cthulhu Mythos",
      },
    } as never);
  }, actorId);
  const card = lastChatMessage(page).getByTestId("revelation-card");
  await expect(card).toContainText("Waiting for the GM");
  await expect(card.getByRole("button")).toHaveCount(0);
});

test("it's an ordinary spend with the setting off", async ({ page }) => {
  const { actorId, mythosId } = await setUpScholar(page);
  await setSettings(page, { useRevelationLosses: false });
  const sheet = await openSheet(page, `Actor.${actorId}.Item.${mythosId}`);
  await expect(sheet.getByTestId("revelation-warning")).toHaveCount(0);
  const spend = sheet.getByRole("button", { name: "Spend", exact: true });
  await expect(spend).toBeDisabled();
  await sheet.getByText("1", { exact: true }).click();
  await spend.click();
  await expect(lastChatMessage(page)).toContainText("Cthulhu Mythos");
  await expect(page.getByTestId("revelation-card")).toHaveCount(0);
});

test("what it can reveal is set in the settings", async ({ page }) => {
  await setUpScholar(page);
  const app = await openSystemSettings(page);
  await goTo(app, "Sanity & Stability", "Revelations");
  const panel = app.getByTestId("revelations-settings");
  await expect(panel).toContainText("Does using Cthulhu Mythos cost points?");
  await panel.getByRole("button", { name: "Delete: Distant" }).click();
  await panel.getByRole("button", { name: "Add another" }).click();
  await panel
    .getByRole("textbox", { name: "What it reveals" })
    .last()
    .fill("Hypersensitivity");
  await panel
    .getByRole("spinbutton", { name: "Hypersensitivity: Stability" })
    .fill("0");
  await panel
    .getByRole("spinbutton", { name: "Hypersensitivity: Sanity" })
    .fill("1");
  await app.getByRole("button", { name: /Save/ }).click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        game.settings.get("investigator", "revelationLosses" as never),
      ),
    )
    .toEqual([
      { name: "A clear danger", stability: 4, sanity: 2 },
      { name: "Hypersensitivity", stability: 0, sanity: 1 },
    ]);
});
