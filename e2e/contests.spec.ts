import type { Locator, Page } from "@playwright/test";

import {
  expectToStandOut,
  getPool,
  openAbilitySheet,
  setUpPlayerTest,
} from "./abilityTests.ts";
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

/** Post a test for a turn, without the card: 6 against Difficulty 4 */
async function postTest(page: Page, actorId: string, contestTurn: number) {
  await page.evaluate(
    async ({ actorId, contestTurn }) => {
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
          contestTurn,
          difficulty: { base: 4, hidden: false },
        },
      } as never);
    },
    { actorId, contestTurn },
  );
}

/** How far a switch's thumb is from its left and right ends */
const getThumbGaps = (toggle: Locator) =>
  toggle.evaluate((track) => {
    const outer = track.getBoundingClientRect();
    const inner = track.firstElementChild!.getBoundingClientRect();
    return {
      left: inner.left - outer.left,
      right: outer.right - inner.right,
    };
  });

const waitingFor = (page: Page, name: string) =>
  expect(contestCard(page).getByTestId("contest-waiting")).toHaveText(
    `Waiting for ${name}`,
  );

/** Start a fight with these tokens, one of them maybe hidden from players */
async function startFight(page: Page, tokenIds: string[], hidden?: number) {
  await page.evaluate(
    async ({ tokenIds, hidden }) => {
      const combat = (await Combat.create({
        scene: canvas.scene!.id,
        type: "classic",
      }))!;
      await combat.activate();
      await combat.createEmbeddedDocuments(
        "Combatant",
        tokenIds.map((tokenId, i) => ({
          tokenId,
          sceneId: canvas.scene!.id,
          actorId: canvas.scene!.tokens.get(tokenId)!.actorId,
          hidden: i === hidden,
        })) as never,
      );
    },
    { tokenIds, hidden },
  );
}

test.beforeEach(async ({ page }) => {
  await setSettings(page, { hideTestDifficulty: false });
});

test("they take turns until one fails, and raises stay", async ({
  page,
  joinAs,
}) => {
  const { actorId: percival, player } = await setUpPlayerTest(
    page,
    joinAs,
    "Percival",
  );
  const cutthroat = await makeContestant(page, "Cutthroat", "npc");
  await startContest(page, [
    { actorId: percival },
    { actorId: cutthroat, difficulty: 3 },
  ]);
  const sides = contestCard(player).getByTestId("contest-side");
  await expect(sides).toContainText([
    "Athletics, Difficulty 4",
    "Athletics, Difficulty 3",
  ]);

  await expectToStandOut(contestCard(player), true);

  // Percival raises: 3 + 2 meets a 5
  await takeTurn(player, "Percival", 2, 3, true);
  await waitingFor(player, "Cutthroat");
  await expect(sides).toContainText(["Difficulty 5", "Difficulty 4"]);
  expect(await getPool(page, percival)).toBe(2);
  await expect(
    player.locator("#chat").getByTestId("difficulty-modifier"),
  ).toHaveText("Raised +1");

  await takeTurn(page, "Cutthroat", 1, 3);
  await expect(
    contestCard(player).getByRole("button", { name: "Test for Percival" }),
  ).toBeVisible();
  // the GM makes it easier on him, but not by enough
  await contestCard(page)
    .getByRole("combobox", { name: "Percival: Difficulty" })
    .selectOption("4");
  await expect(sides).toContainText(["Difficulty 4", "Difficulty 4"]);
  await takeTurn(player, "Percival", 0, 3);
  await expect(contestCard(player).getByTestId("contest-outcome")).toHaveText(
    "Cutthroat wins",
  );
  await expectToStandOut(contestCard(player), false);
  await expect(
    contestCard(page).getByRole("button", { name: /^Test for/ }),
  ).toHaveCount(0);

  // the GM corrects that test, so it's back on
  await page
    .locator("#chat")
    .getByTestId("test-difficulty-input")
    .last()
    .selectOption("3");
  await waitingFor(player, "Cutthroat");
  // without a Difficulty, it stands as it was
  const percivalsLast = page
    .locator("#chat")
    .getByTestId("test-difficulty-input")
    .nth(2);
  await percivalsLast.selectOption("6");
  await expect(contestCard(page).getByTestId("contest-outcome")).toHaveText(
    "Cutthroat wins",
  );
  await percivalsLast.selectOption("none");
  await expect(
    page.locator("#chat").getByTestId("test-no-difficulty"),
  ).toBeVisible();
  await expect(contestCard(page).getByTestId("contest-outcome")).toHaveText(
    "Cutthroat wins",
  );
  // a test that was being made when the GM did that counts once it's undone
  await postTest(page, cutthroat, 3);
  await expect(contestCard(page).getByTestId("contest-outcome")).toHaveText(
    "Cutthroat wins",
  );
  await percivalsLast.selectOption("3");
  await expect(
    contestCard(player).getByRole("button", { name: "Test for Percival" }),
  ).toBeVisible();
});

test("a corrected Difficulty stays secret in an open contest", async ({
  page,
  joinAs,
}) => {
  const { actorId: prudence, player } = await setUpPlayerTest(
    page,
    joinAs,
    "Prudence",
  );
  const upstart = await makeContestant(page, "Upstart", "npc");
  await startContest(page, [{ actorId: prudence }, { actorId: upstart }], {
    kind: "quick",
  });
  await takeTurn(player, "Prudence", 0, 6);
  const tests = contestCard(player).getByTestId("contest-tests");
  await expect(tests).toHaveText(/\+2= \+2$/);
  await setSettings(page, { hideTestDifficulty: true });
  await page
    .locator("#chat")
    .getByTestId("test-difficulty-input")
    .selectOption("5");
  await expect(tests).toHaveText(/\?= \+0 \+ \?$/);
  await expect(contestCard(page).getByTestId("contest-tests")).toHaveText(
    /\+1= \+1$/,
  );
});

test("a quick contest is three tests each, and the GM settles a tie", async ({
  page,
}) => {
  const weasel = await makeContestant(page, "Weasel", "npc");
  const fitzroy = await makeContestant(page, "Fitzroy", "pc");
  await startContest(page, [{ actorId: weasel }, { actorId: fitzroy }], {
    kind: "quick",
  });
  const card = contestCard(page);
  const tests = card.getByTestId("contest-tests");
  await takeTurn(page, "Weasel", 0, 5);
  // a failure doesn't end it
  await takeTurn(page, "Fitzroy", 0, 2);
  await expect(tests).toHaveText([/\+1= \+1$/, /-2= -2$/]);
  await takeTurn(page, "Weasel", 0, 4);
  await takeTurn(page, "Fitzroy", 1, 4);
  await takeTurn(page, "Weasel", 0, 4);
  await takeTurn(page, "Fitzroy", 1, 5);
  await expect(tests).toHaveText([" +1 +0 +0= +1", " -2 +1 +2= +1"]);
  await expect(card.getByTestId("contest-outcome")).toHaveText(
    "It’s a tie: who wins?",
  );
  await card.getByRole("button", { name: "Fitzroy" }).click();
  await expect(card.getByTestId("contest-outcome")).toHaveText("Fitzroy wins");
});

test("players only act for their own, and may not see the numbers", async ({
  page,
  joinAs,
}) => {
  const { actorId: rosalind, player } = await setUpPlayerTest(
    page,
    joinAs,
    "Rosalind",
  );
  const nemesis = await makeContestant(page, "Nemesis", "npc");
  await startContest(page, [{ actorId: nemesis }, { actorId: rosalind }], {
    hidden: true,
  });
  const card = contestCard(player);
  await waitingFor(player, "Nemesis");
  await expect(card).not.toContainText("Difficulty");

  // a test out of turn doesn't count, or keep whoever's turn it is from testing
  await postTest(player, rosalind, 0);
  await takeTurn(page, "Nemesis", 1, 6);
  await expect(card.getByTestId("contest-tests")).toHaveCount(1);
  await card.getByRole("button", { name: "Test for Rosalind" }).click();
  await expect(
    player
      .getByRole("dialog", { name: "Test for Rosalind" })
      .getByTestId("secret-difficulty"),
  ).toBeVisible();

  await contestCard(page).getByRole("button", { name: "End contest" }).click();
  await expect(card.getByTestId("contest-outcome")).toHaveText("Contest ended");
});

test("the GM starts one from the party sheet", async ({ page }) => {
  await makeContestant(page, "Winifred", "pc");
  const revenant = await makeContestant(page, "Revenant", "npc");
  await updateAbility(page, revenant, "Athletics", { rating: 5, pool: 5 });
  const party = await createActor(page, { name: "The Party", type: "party" });
  const sheet = await openSheet(page, `Actor.${party}`);
  await sheet.getByRole("button", { name: "Contest" }).click();
  const dialog = page.locator(".application.dialog");
  const first = dialog.getByRole("group", { name: "First contestant" });
  const second = dialog.getByRole("group", { name: "Second contestant" });
  await first.getByLabel("Name").selectOption("Winifred");
  await first.getByLabel("Ability").selectOption("Athletics (8)");
  await second.getByLabel("Name").selectOption("Revenant");
  await second.getByLabel("Ability").selectOption("Athletics (5)");
  await second.getByLabel("Difficulty").selectOption("3");
  await dialog.getByRole("button", { name: "Start contest" }).click();
  // the lower rating goes first
  await expect(contestCard(page).getByTestId("contest-side")).toContainText([
    "Revenant",
    "Winifred",
  ]);
  await expect(
    contestCard(page).getByRole("button", { name: "Test for Revenant" }),
  ).toBeVisible();
});

test("a switch in a card's panel keeps its shape", async ({ page }) => {
  const cordelia = await makeContestant(page, "Cordelia", "pc");
  const ruffian = await makeContestant(page, "Ruffian", "npc");
  await startContest(page, [{ actorId: cordelia }, { actorId: ruffian }]);
  await contestCard(page)
    .getByRole("button", { name: "Test for Cordelia" })
    .click();
  const toggle = page.getByRole("switch", { name: "Raise" });
  const { width, height } = (await toggle.boundingBox())!;
  expect(width / height).toBeCloseTo(2, 1);
  const off = await getThumbGaps(toggle);
  expect(off.left).toBeGreaterThan(0);
  expect(off.left).toBeLessThan(5);
  await toggle.click();
  // (it slides)
  await expect
    .poll(async () => (await getThumbGaps(toggle)).right)
    .toBeLessThan(5);
  expect((await getThumbGaps(toggle)).right).toBeGreaterThan(0);
});

test.describe("with the canvas", () => {
  test.use({ canvas: true });

  test("running away is harder the more foes there are", async ({ page }) => {
    // (new tokens are all hostile, but a PC's isn't a foe)
    const ambrose = await makeContestant(page, "Ambrose", "pc");
    const jasper = await makeContestant(page, "Jasper", "pc");
    const ghoul = await createActor(page, {
      name: "Ghoul",
      type: "npc",
    });
    const other = await createActor(page, {
      name: "Other Ghoul",
      type: "npc",
    });
    const tokenIds = await createSceneWithTokens(page, [
      jasper,
      ambrose,
      ghoul,
      other,
    ]);
    const sheet = await openAbilitySheet(page, jasper, "Athletics");
    const toggle = sheet.getByRole("switch", { name: "Running away" });
    // not in a fight
    await expect(sheet.getByRole("button", { name: "Test" })).toHaveCount(2);
    await expect(toggle).toHaveCount(0);
    await startFight(page, tokenIds);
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
      "They get away, but take damage",
    );
    // and it's only for that test
    await expect(toggle).not.toBeChecked();
    // with nobody left to run from, it isn't offered
    await page.evaluate(async () => {
      await game.combat!.updateEmbeddedDocuments(
        "Combatant",
        game
          .combat!.combatants.filter(({ actor }) => actor?.type === "npc")
          .map(({ id }) => ({ _id: id, defeated: true })) as never,
      );
    });
    await expect(toggle).toHaveCount(0);
  });

  test("running away doesn't give away an ambush", async ({ page, joinAs }) => {
    const { actorId: lysander, player } = await setUpPlayerTest(
      page,
      joinAs,
      "Lysander",
    );
    const prowler = await createActor(page, { name: "Prowler", type: "npc" });
    const skulker = await createActor(page, { name: "Skulker", type: "npc" });
    const tokenIds = await createSceneWithTokens(page, [
      lysander,
      prowler,
      skulker,
    ]);
    await startFight(page, tokenIds, 2);
    const getFoes = async (page: Page) => {
      const sheet = await openAbilitySheet(page, lysander, "Athletics");
      await sheet.getByRole("switch", { name: "Running away" }).click();
      return sheet.getByRole("combobox", { name: "Foes" });
    };
    await expect(await getFoes(player)).toHaveValue("1");
    await expect(await getFoes(page)).toHaveValue("2");
  });

  test("the GM starts one from the token controls", async ({ page }) => {
    const [rufus, mastiff] = [
      await makeContestant(page, "Rufus", "pc"),
      await makeContestant(page, "Mastiff", "npc"),
    ];
    const tokenIds = await createSceneWithTokens(page, [rufus, mastiff]);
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
    ).toHaveText("Mastiff");
    await expect(
      dialog
        .getByRole("group", { name: "Second contestant" })
        .locator("option:checked")
        .first(),
    ).toHaveText("Rufus");
    await dialog.getByRole("button", { name: "Start contest" }).click();
    await expect(contestCard(page)).toContainText("Mastiff");
  });
});
