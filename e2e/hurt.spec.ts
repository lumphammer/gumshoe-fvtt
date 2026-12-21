import type { Page } from "@playwright/test";

import { knife } from "./fight.ts";
import {
  createActor,
  createOwnedItem,
  expect,
  lastChatMessage,
  openSheet,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";
import { fodgTraumaTypes, stabilityRulesOn } from "./stabilitySettings.ts";

async function isHurt(page: Page, actorId: string) {
  return page.evaluate(
    (actorId) => game.actors.get(actorId)!.statuses.has("hurt"),
    actorId,
  );
}

async function openAbilitySheet(page: Page, actorId: string, name: string) {
  const id = await page.evaluate(
    ({ actorId, name }) => game.actors.get(actorId)!.items.getName(name)!.id,
    { actorId, name },
  );
  return openSheet(page, `Actor.${actorId}.Item.${id}`);
}

/** Test an ability from its sheet, and get the modifiers on the card */
async function testAbility(page: Page, actorId: string, name: string) {
  const messages = () => page.evaluate(() => game.messages.size);
  const before = await messages();
  const sheet = await openAbilitySheet(page, actorId, name);
  await sheet.getByRole("button", { name: "Test", exact: true }).click();
  await expect.poll(messages).toBe(before + 1);
  await expect(lastChatMessage(page)).toContainText(name);
  return lastChatMessage(page).getByTestId("difficulty-modifier");
}

async function createHurtActor(page: Page, name: string) {
  const actorId = await createActor(page, { name, type: "pc" });
  await updateAbility(page, actorId, "Athletics", { rating: 6, pool: 6 });
  await updateAbility(page, actorId, "Reassurance", { rating: 2, pool: 2 });
  await updateAbility(page, actorId, "Health", { rating: 8, pool: 8 });
  await updateAbility(page, actorId, "Health", { pool: -3 });
  return actorId;
}

test.beforeEach(async ({ page }) => {
  await setSettings(page, {
    useHurtPenalties: true,
    useWoundStatusEffects: true,
    // their chat cards would get in among the ones we're looking for
    useConsciousnessTests: false,
    useStabilityStates: false,
    defaultTestDifficulty: 4,
  });
});

test.afterEach(async ({ page }) => {
  await setSettings(page, {
    useHurtPenalties: false,
    useStabilityStates: false,
  });
});

test("a Hurt character's General tests are at +1 Difficulty, but not Health's", async ({
  page,
}) => {
  const actorId = await createHurtActor(page, "Bruised");
  await expect.poll(() => isHurt(page, actorId)).toBe(true);

  await expect(await testAbility(page, actorId, "Athletics")).toHaveText(
    "Hurt +1",
  );
  await expect(await testAbility(page, actorId, "Health")).toHaveCount(0);

  // the GM can let them off, by taking the status away
  await page.evaluate(
    (actorId) =>
      game.actors.get(actorId)!.toggleStatusEffect("hurt", { active: false }),
    actorId,
  );
  await expect(await testAbility(page, actorId, "Athletics")).toHaveCount(0);
});

test("a test's card has room for everything affecting its Difficulty", async ({
  page,
}) => {
  await setSettings(page, {
    ...stabilityRulesOn,
    useStabilityStates: true,
    useExhaustion: true,
  });
  const actorId = await createHurtActor(page, "Ruin");
  await updateAbility(page, actorId, "Stability", { rating: 6, pool: -1 });
  await page.evaluate(async (actorId) => {
    await game.actors
      .get(actorId)!
      .toggleStatusEffect("exhausted", { active: true });
  }, actorId);
  await page.evaluate(() => {
    ui.sidebar.changeTab("chat", "primary");
  });

  await expect(await testAbility(page, actorId, "Athletics")).toHaveText([
    "Shaken +1",
    "Exhausted +1",
    "Hurt +1",
  ]);
  const card = lastChatMessage(page);
  const sum = card.getByTestId("difficulty-sum");
  await expect(sum).toContainText("= 7");
  expect(await sum.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  // they used to squash the GM's dropdown to nothing
  const dropdown = await card
    .getByTestId("test-difficulty-input")
    .boundingBox();
  expect(dropdown!.width).toBeGreaterThan(60);
});

test("the dialogue warns about the character's condition before a roll", async ({
  page,
}) => {
  await setSettings(page, {
    ...stabilityRulesOn,
    useStabilityStates: true,
    traumaTypes: fodgTraumaTypes([]),
  });
  const actorId = await createActor(page, { name: "Wreck", type: "pc" });
  await updateAbility(page, actorId, "Stability", { rating: 6, pool: 6 });
  await updateAbility(page, actorId, "Athletics", { rating: 6, pool: 6 });
  await updateAbility(page, actorId, "Reassurance", { rating: 2, pool: 2 });
  await updateAbility(page, actorId, "Health", { rating: 8, pool: 8 });

  const athletics = await openAbilitySheet(page, actorId, "Athletics");
  const warning = athletics.getByTestId("conditions-warning");
  await expect(
    athletics.getByRole("button", { name: "Test", exact: true }),
  ).toBeVisible();
  await expect(warning).toHaveCount(0);

  // it follows their condition while it's open
  await updateAbility(page, actorId, "Health", { pool: -3 });
  await expect(warning).toHaveText("Difficulty +1 (Hurt)");
  await updateAbility(page, actorId, "Stability", { pool: -1 });
  await expect(warning).toHaveText("Difficulty +2 (Shaken, Hurt)");

  const reassurance = await openAbilitySheet(page, actorId, "Reassurance");
  await expect(reassurance.getByTestId("conditions-warning")).toHaveText(
    "No Investigative spends without the GM’s say-so (Shaken, Hurt)",
  );

  // a test against trauma shows its Difficulty, so say what's in it
  const stability = await openAbilitySheet(page, actorId, "Stability");
  await stability.getByLabel("Trauma").selectOption("violence");
  await expect(stability.getByTestId("trauma-difficulty")).toHaveText(
    "(Difficulty 6)",
  );
  await expect(stability.getByTestId("conditions-warning")).toHaveText(
    "Difficulty includes +2 (Shaken, Hurt)",
  );

  // Shaken doesn't affect attacks
  const knifeId = await createOwnedItem(page, actorId, {
    name: "Knife",
    type: "weapon",
    system: knife,
  });
  const weapon = await openSheet(page, `Actor.${actorId}.Item.${knifeId}`);
  await expect(weapon.getByTestId("conditions-warning")).toHaveText(
    "Hit Threshold +1 (Hurt)",
  );
});

test("a team crisis test counts Hurt from an item's effect", async ({
  page,
}) => {
  const actorId = await createActor(page, { name: "Cursed", type: "pc" });
  await updateAbility(page, actorId, "Health", { rating: 8, pool: 8 });
  await createOwnedItem(page, actorId, {
    name: "Cursed knife",
    type: "weapon",
    system: knife,
  });
  const modifiers = await page.evaluate(async (actorId) => {
    const actor = game.actors.get(actorId)!;
    await actor.items
      .getName("Cursed knife")!
      .createEmbeddedDocuments("ActiveEffect", [
        { name: "Curse", statuses: ["hurt"], transfer: true },
      ]);
    const system = actor.system as unknown as {
      getTeamCrisisDifficultyModifiers: () => { kind: string }[];
    };
    return system.getTeamCrisisDifficultyModifiers().map(({ kind }) => kind);
  }, actorId);
  expect(modifiers).toEqual(["hurt"]);
});

test("without wound statuses, being Hurt goes by Health", async ({ page }) => {
  await setSettings(page, { useWoundStatusEffects: false });
  const actorId = await createHurtActor(page, "Battered");
  expect(await isHurt(page, actorId)).toBe(false);
  await expect(await testAbility(page, actorId, "Athletics")).toHaveText(
    "Hurt +1",
  );
});

test("while Hurt, Investigative spends ask first, if the rule's on", async ({
  page,
}) => {
  const actorId = await createHurtActor(page, "Limping");
  await expect.poll(() => isHurt(page, actorId)).toBe(true);
  const getPool = () =>
    page.evaluate(
      (actorId) =>
        (
          game.actors.get(actorId)!.items.getName("Reassurance")!
            .system as unknown as { pool: number }
        ).pool,
      actorId,
    );

  const dialog = page.locator(".application.dialog");
  const sheet = await openAbilitySheet(page, actorId, "Reassurance");
  const spendOne = async () => {
    await sheet
      .locator("label", { hasText: /^Spend$/ })
      .locator("xpath=following-sibling::div[1]")
      .getByText("1", { exact: true })
      .click();
    await sheet.getByRole("button", { name: "Spend" }).click();
  };
  await spendOne();
  await expect(dialog).toContainText("Limping is in no state");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
  expect(await getPool()).toBe(2);

  await setSettings(page, { useHurtPenalties: false });
  await spendOne();
  await expect.poll(getPool).toBe(1);
  await expect(dialog).toHaveCount(0);
});
