import type { Page } from "@playwright/test";

import {
  createActor,
  createPlayer,
  expect,
  forceDice,
  giveOwnership,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";

const callCards = (page: Page) =>
  page.locator("#chat").getByTestId("consciousness-call-card");
const testCards = (page: Page) =>
  page.locator("#chat").getByTestId("consciousness-test-card");

async function getState(page: Page, actorId: string) {
  return page.evaluate((actorId) => {
    const actor = game.actors.get(actorId)!;
    return {
      health: (
        actor.items.getName("Health")!.system as unknown as { pool: number }
      ).pool,
      unconscious: actor.statuses.has("unconscious"),
      seriouslyWounded: actor.statuses.has("seriouslyWounded"),
    };
  }, actorId);
}

async function createHealthyActor(page: Page, name: string) {
  const actorId = await createActor(page, { name, type: "pc" });
  await updateAbility(page, actorId, "Health", { rating: 8, pool: 8 });
  return actorId;
}

const setHealth = (page: Page, actorId: string, pool: number) =>
  updateAbility(page, actorId, "Health", { pool });

async function openChat(page: Page) {
  await page.evaluate(() => {
    ui.sidebar.changeTab("chat", "primary");
  });
}

test.beforeEach(async ({ page }) => {
  await setSettings(page, {
    useConsciousnessTests: true,
    useWoundStatusEffects: true,
  });
  await openChat(page);
});

test("a PC dropping below 0 Health tests for it, straining for a bonus", async ({
  page,
}) => {
  const actorId = await createHealthyActor(page, "Micah");
  await setHealth(page, actorId, -5);
  await expect(callCards(page)).toHaveCount(1);
  const call = callCards(page);
  await expect(call).toContainText("Micah must test to stay conscious");
  await expect(call).toContainText("Health -5 (Difficulty 5)");

  // the Difficulty is from before the strain, which can't go past -11
  const strain = call.getByRole("combobox", {
    name: "Strain to stay conscious",
  });
  await expect(strain.locator("option")).toHaveCount(7);
  await strain.selectOption("4");
  await forceDice(page, 1);
  await call.getByRole("button", { name: "Make the test" }).click();

  const card = testCards(page);
  await expect(card).toContainText("(Difficulty 5)");
  await expect(card.getByTestId("consciousness-outcome")).toHaveText(
    "Stays conscious",
  );
  await expect(card.getByTestId("consciousness-strain")).toHaveText(
    "Strained. Health: -5 → -9",
  );
  // Seriously Wounded now, but straining doesn't take another test
  await expect
    .poll(() => getState(page, actorId))
    .toEqual({ health: -9, unconscious: false, seriouslyWounded: true });
  await expect(call).toContainText("Made, or no longer needed");
  await expect(call.getByRole("button")).toHaveCount(0);
  await page.waitForTimeout(250);
  await expect(callCards(page)).toHaveCount(1);
});

test("failing leaves them Unconscious, and Seriously Wounded takes another test", async ({
  page,
}) => {
  const actorId = await createHealthyActor(page, "Faller");
  await setHealth(page, actorId, -2);
  // the first is never made: the new one replaces it
  await expect(callCards(page)).toHaveCount(1);
  await setHealth(page, actorId, -7);
  await expect(callCards(page)).toHaveCount(2);
  await expect(callCards(page).first()).toContainText(
    "Made, or no longer needed",
  );

  await forceDice(page, 6);
  await callCards(page)
    .last()
    .getByRole("button", { name: "Make the test" })
    .click();
  await expect(testCards(page).getByTestId("consciousness-outcome")).toHaveText(
    "Falls unconscious",
  );
  await expect(testCards(page).getByTestId("consciousness-strain")).toHaveCount(
    0,
  );
  await expect
    .poll(() => getState(page, actorId))
    .toEqual({ health: -7, unconscious: true, seriouslyWounded: true });
});

test("a test follows Health until it's made, and healing calls it off", async ({
  page,
}) => {
  const actorId = await createHealthyActor(page, "Mended");
  await setHealth(page, actorId, -3);
  await expect(callCards(page)).toContainText("(Difficulty 3)");
  await setHealth(page, actorId, -4);
  await expect(callCards(page)).toContainText("(Difficulty 4)");
  await setHealth(page, actorId, 1);
  await expect(callCards(page)).toContainText("Made, or no longer needed");
  // for good, even back below 0
  await setHealth(page, actorId, -1);
  await page.waitForTimeout(250);
  await expect(callCards(page)).toHaveCount(1);
  await expect(callCards(page)).toContainText("Made, or no longer needed");
});

test("healing to -1, or turning the rule off, calls a test off", async ({
  page,
}) => {
  const actorId = await createHealthyActor(page, "Spared");
  const over = "Made, or no longer needed";
  await setHealth(page, actorId, -3);
  await expect(callCards(page)).toContainText("(Difficulty 3)");
  await setHealth(page, actorId, -1);
  await expect(callCards(page)).toContainText(over);

  await setHealth(page, actorId, 5);
  await setHealth(page, actorId, -3);
  await expect(callCards(page)).toHaveCount(2);
  const second = callCards(page).last();
  await expect(second.getByRole("button")).toHaveCount(1);
  await setSettings(page, { useConsciousnessTests: false });
  await expect(second).toContainText(over);
  // a change to Health while it's off drops the test for good
  await setHealth(page, actorId, -4);
  await expect
    .poll(() =>
      page.evaluate(
        (actorId) =>
          (
            game.actors.get(actorId)!.system as unknown as {
              consciousnessTestId: string | null;
            }
          ).consciousnessTestId,
        actorId,
      ),
    )
    .toBeNull();
});

test("damage dealt while the dice are rolling isn't undone by the strain", async ({
  page,
}) => {
  const actorId = await createHealthyActor(page, "Interrupted");
  await setHealth(page, actorId, -3);
  const call = callCards(page);
  await call.getByRole("combobox").selectOption("2");
  await forceDice(page, 6);
  // more damage lands before the roll's done
  await page.evaluate((actorId) => {
    const prototype = Roll.prototype as unknown as {
      evaluate: (...args: unknown[]) => Promise<unknown>;
    };
    const evaluate = prototype.evaluate;
    prototype.evaluate = async function (...args) {
      prototype.evaluate = evaluate;
      const result = await evaluate.apply(this, args);
      const health = game.actors.get(actorId)!.items.getName("Health")!;
      await health.update({ system: { pool: -5 } });
      return result;
    };
  }, actorId);
  await call.getByRole("button", { name: "Make the test" }).click();
  await expect(testCards(page)).toContainText("(Difficulty 5)");
  await expect
    .poll(async () => (await getState(page, actorId)).health)
    .toBe(-7);
});

test("NPCs, the dead, and worlds without the rule don't test", async ({
  page,
}) => {
  const npcId = await createActor(page, { name: "Thug", type: "npc" });
  await page.evaluate(async (npcId) => {
    const npc = game.actors.get(npcId)!;
    const health =
      npc.items.getName("Health") ??
      (
        await npc.createEmbeddedDocuments("Item", [
          { name: "Health", type: "generalAbility" } as never,
        ])
      )[0];
    await health.update({ system: { rating: 8, pool: 8 } });
    await health.update({ system: { pool: -4 } });
  }, npcId);
  const deadId = await createHealthyActor(page, "Goner");
  await setHealth(page, deadId, -14);
  await setSettings(page, { useConsciousnessTests: false });
  const pcId = await createHealthyActor(page, "Plain");
  await setHealth(page, pcId, -4);
  await page.waitForTimeout(250);
  await expect(callCards(page)).toHaveCount(0);
});

test("a player makes the test the GM's damage called for, and others can't", async ({
  page,
  joinAs,
}) => {
  const actorId = await createHealthyActor(page, "Played");
  const playerId = await createPlayer(page, "Player Two");
  await createPlayer(page, "Player Three");
  await giveOwnership(page, actorId, playerId);
  const player = await joinAs("Player Two");
  const other = await joinAs("Player Three");
  await openChat(player);
  await openChat(other);

  await setHealth(page, actorId, -3);
  await expect(callCards(other)).toContainText("(Difficulty 3)");
  await expect(callCards(other).getByRole("button")).toHaveCount(0);

  await forceDice(player, 2);
  await callCards(player)
    .getByRole("button", { name: "Make the test" })
    .click();
  await expect(testCards(page).getByTestId("consciousness-outcome")).toHaveText(
    "Falls unconscious",
  );
  await expect(callCards(page)).toContainText("Made, or no longer needed");
  await expect
    .poll(() => getState(page, actorId))
    .toMatchObject({ health: -3, unconscious: true });
});
