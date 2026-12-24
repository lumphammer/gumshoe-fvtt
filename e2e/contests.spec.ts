import type { Page } from "@playwright/test";

import { getPool, openAbilitySheet, setUpPlayerTest } from "./abilityTests.ts";
import {
  createActor,
  createSceneWithTokens,
  expect,
  forceDice,
  openSheet,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";

// Contests (Trail of Cthulhu 2e, PG pp. 87-89), and running away from a fight
// (p. 98)

const contestCard = (page: Page) =>
  page.locator("#chat").getByTestId("contest-card").last();

async function makeContestant(page: Page, name: string, type: "pc" | "npc") {
  const actorId = await createActor(page, { name, type });
  await updateAbility(page, actorId, "Athletics", { rating: 8, pool: 8 });
  return actorId;
}

/** Post a card, without the prompt */
async function startContest(
  page: Page,
  sides: { actorId: string; difficulty?: number }[],
  system: object = {},
) {
  await page.evaluate(
    async ({ sides, system }) => {
      await ChatMessage.create({
        type: "contest",
        content: '<div class="investigator-ability-test"></div>',
        system: {
          ...system,
          sides: sides.map(({ actorId, difficulty = 4 }) => {
            const actor = game.actors.get(actorId)!;
            const ability = actor.items.getName("Athletics")!;
            return {
              actorUuid: actor.uuid,
              abilityUuid: ability.uuid,
              name: actor.name,
              abilityName: ability.name,
              difficulty,
            };
          }),
        },
      } as never);
    },
    { sides, system },
  );
}

/** Take a turn, from the card */
async function takeTurn(
  page: Page,
  name: string,
  spend: number,
  die: 1 | 2 | 3 | 4 | 5 | 6,
  raise = false,
) {
  await contestCard(page)
    .getByRole("button", { name: `Test for ${name}` })
    .click();
  const panel = page.getByRole("dialog", { name: `Test for ${name}` });
  await panel.locator("label", { hasText: new RegExp(`^${spend}$`) }).click();
  if (raise) await panel.getByRole("switch", { name: "Raise" }).click();
  await forceDice(page, die);
  await panel.getByRole("button", { name: "Test", exact: true }).click();
}

const waitingFor = (page: Page, name: string) =>
  expect(contestCard(page).getByTestId("contest-waiting")).toHaveText(
    `Waiting for ${name}`,
  );

test.beforeEach(async ({ page }) => {
  await setSettings(page, { hideTestDifficulty: false });
});

test("they take turns until one fails, and raises stay", async ({
  page,
  joinAs,
}) => {
  const { actorId: martin, player } = await setUpPlayerTest(
    page,
    joinAs,
    "Martin",
  );
  const cultist = await makeContestant(page, "Cultist", "npc");
  await startContest(page, [
    { actorId: martin },
    { actorId: cultist, difficulty: 3 },
  ]);
  const sides = contestCard(player).getByTestId("contest-side");
  await expect(sides).toContainText([
    "Athletics, Difficulty 4",
    "Athletics, Difficulty 3",
  ]);

  // Martin raises: 3 + 2 meets a 5
  await takeTurn(player, "Martin", 2, 3, true);
  await waitingFor(player, "Cultist");
  await expect(sides).toContainText(["Difficulty 5", "Difficulty 4"]);
  expect(await getPool(page, martin)).toBe(2);
  await expect(
    player.locator("#chat").getByTestId("difficulty-modifier"),
  ).toHaveText("Raised +1");

  await takeTurn(page, "Cultist", 1, 3);
  await expect(
    contestCard(player).getByRole("button", { name: "Test for Martin" }),
  ).toBeVisible();
  // the GM makes it easier on him, but not by enough
  await contestCard(page)
    .getByRole("combobox", { name: "Martin: Difficulty" })
    .selectOption("4");
  await expect(sides).toContainText(["Difficulty 4", "Difficulty 4"]);
  await takeTurn(player, "Martin", 0, 3);
  await expect(contestCard(player).getByTestId("contest-outcome")).toHaveText(
    "Cultist wins",
  );
  await expect(
    contestCard(page).getByRole("button", { name: /^Test for/ }),
  ).toHaveCount(0);

  // the GM corrects that test, so it's back on
  await page
    .locator("#chat")
    .getByTestId("test-difficulty-input")
    .last()
    .selectOption("3");
  await waitingFor(player, "Cultist");
});

test("a quick contest is three tests each, and the GM settles a tie", async ({
  page,
}) => {
  const shifty = await makeContestant(page, "Shifty", "npc");
  const boothroyd = await makeContestant(page, "Boothroyd", "pc");
  await startContest(page, [{ actorId: shifty }, { actorId: boothroyd }], {
    kind: "quick",
  });
  const card = contestCard(page);
  const tests = card.getByTestId("contest-tests");
  await takeTurn(page, "Shifty", 0, 5);
  // a failure doesn't end it
  await takeTurn(page, "Boothroyd", 0, 2);
  await expect(tests).toHaveText([/\+1= \+1$/, /-2= -2$/]);
  await takeTurn(page, "Shifty", 0, 4);
  await takeTurn(page, "Boothroyd", 1, 4);
  await takeTurn(page, "Shifty", 0, 4);
  await takeTurn(page, "Boothroyd", 1, 5);
  await expect(tests).toHaveText([" +1 +0 +0= +1", " -2 +1 +2= +1"]);
  await expect(card.getByTestId("contest-outcome")).toHaveText(
    "It’s a tie: who wins?",
  );
  await card.getByRole("button", { name: "Boothroyd" }).click();
  await expect(card.getByTestId("contest-outcome")).toHaveText(
    "Boothroyd wins",
  );
});

test("players only act for their own, and may not see the numbers", async ({
  page,
  joinAs,
}) => {
  const { actorId: letitia, player } = await setUpPlayerTest(
    page,
    joinAs,
    "Letitia",
  );
  const rival = await makeContestant(page, "Rival", "npc");
  await startContest(page, [{ actorId: rival }, { actorId: letitia }], {
    hidden: true,
  });
  const card = contestCard(player);
  await waitingFor(player, "Rival");
  await expect(card).not.toContainText("Difficulty");

  // a test out of turn doesn't count
  await player.evaluate(async (actorId) => {
    const ability = game.actors.get(actorId)!.items.getName("Athletics")!;
    const contest = game.messages.contents.findLast(
      ({ type }) => (type as string) === "contest",
    )!;
    const roll = await new Roll("6").evaluate();
    await roll.toMessage({
      type: "abilityTest",
      system: {
        abilityUuid: ability.uuid,
        abilityName: ability.name,
        abilityImg: "",
        formula: "6",
        contestId: contest.id,
        contestTurn: 0,
        difficulty: { base: 4, hidden: false },
      },
    } as never);
  }, letitia);
  await page.evaluate(async () => {
    await game.messages.contents
      .findLast(({ type }) => (type as string) === "abilityTest")!
      .delete();
  });
  await takeTurn(page, "Rival", 1, 6);
  await expect(card.getByTestId("contest-tests")).toHaveCount(1);
  await card.getByRole("button", { name: "Test for Letitia" }).click();
  await expect(
    player
      .getByRole("dialog", { name: "Test for Letitia" })
      .getByTestId("secret-difficulty"),
  ).toBeVisible();

  await contestCard(page).getByRole("button", { name: "End contest" }).click();
  await expect(card.getByTestId("contest-outcome")).toHaveText("Contest ended");
});

test("the GM starts one from the party sheet", async ({ page }) => {
  await makeContestant(page, "Mabel", "pc");
  const ghoul = await makeContestant(page, "Ghoul", "npc");
  await updateAbility(page, ghoul, "Athletics", { rating: 5, pool: 5 });
  const party = await createActor(page, { name: "The Party", type: "party" });
  const sheet = await openSheet(page, `Actor.${party}`);
  await sheet.getByRole("button", { name: "Contest" }).click();
  const dialog = page.locator(".application.dialog");
  const first = dialog.getByRole("group", { name: "First contestant" });
  const second = dialog.getByRole("group", { name: "Second contestant" });
  await first.getByLabel("Name").selectOption("Mabel");
  await first.getByLabel("Ability").selectOption("Athletics (8)");
  await second.getByLabel("Name").selectOption("Ghoul");
  await second.getByLabel("Ability").selectOption("Athletics (5)");
  await second.getByLabel("Difficulty").selectOption("3");
  await dialog.getByRole("button", { name: "Start contest" }).click();
  // the lower rating goes first
  await expect(contestCard(page).getByTestId("contest-side")).toContainText([
    "Ghoul",
    "Mabel",
  ]);
  await expect(
    contestCard(page).getByRole("button", { name: "Test for Ghoul" }),
  ).toBeVisible();
});

test.describe("with the canvas", () => {
  test.use({ canvas: true });

  test("running away is harder the more foes there are", async ({ page }) => {
    // (new tokens are all hostile, but a PC's isn't a foe)
    const martin = await makeContestant(page, "Martin", "pc");
    const oscar = await makeContestant(page, "Oscar", "pc");
    const ghoul = await createActor(page, {
      name: "Ghoul",
      type: "npc",
    });
    const other = await createActor(page, {
      name: "Other Ghoul",
      type: "npc",
    });
    const tokenIds = await createSceneWithTokens(page, [
      oscar,
      martin,
      ghoul,
      other,
    ]);
    const sheet = await openAbilitySheet(page, oscar, "Athletics");
    const toggle = sheet.getByRole("switch", { name: "Running away" });
    // not in a fight
    await expect(sheet.getByRole("button", { name: "Test" })).toHaveCount(2);
    await expect(toggle).toHaveCount(0);
    await page.evaluate(async (tokenIds) => {
      const combat = (await Combat.create({
        scene: canvas.scene!.id,
        type: "classic",
      }))!;
      await combat.activate();
      await combat.createEmbeddedDocuments(
        "Combatant",
        tokenIds.map((tokenId) => ({
          tokenId,
          sceneId: canvas.scene!.id,
          actorId: canvas.scene!.tokens.get(tokenId)!.actorId,
        })) as never,
      );
    }, tokenIds);
    await toggle.click();
    await expect(sheet.getByRole("combobox", { name: "Foes" })).toHaveValue(
      "2",
    );
    await expect(sheet.getByTestId("fleeing-difficulty")).toHaveText("5");
    await forceDice(page, 4);
    await sheet.getByRole("button", { name: "Test", exact: true }).click();
    const chat = page.locator("#chat");
    await expect(chat.getByTestId("fleeing-from")).toHaveText(
      "Running away from 2 foes",
    );
    await expect(chat.getByTestId("fleeing-failed")).toContainText(
      "They still get away",
    );
    // and it's only for that test
    await expect(toggle).not.toBeChecked();
  });

  test("the GM starts one from the token controls", async ({ page }) => {
    const [bruno, hound] = [
      await makeContestant(page, "Bruno", "pc"),
      await makeContestant(page, "Hound", "npc"),
    ];
    const tokenIds = await createSceneWithTokens(page, [bruno, hound]);
    // whoever's selected, then whoever's targeted
    await page.evaluate(([, id]) => {
      canvas.tokens.get(id)!.control();
    }, tokenIds);
    await page.evaluate(([id]) => {
      canvas.tokens.setTargets([id]);
    }, tokenIds);
    await page
      .getByRole("button", { name: "Start a contest or chase" })
      .click();
    const dialog = page.locator(".application.dialog");
    await expect(
      dialog
        .getByRole("group", { name: "First contestant" })
        .locator("option:checked")
        .first(),
    ).toHaveText("Hound");
    await expect(
      dialog
        .getByRole("group", { name: "Second contestant" })
        .locator("option:checked")
        .first(),
    ).toHaveText("Bruno");
    await dialog.getByRole("button", { name: "Start contest" }).click();
    await expect(contestCard(page)).toContainText("Hound");
  });
});
