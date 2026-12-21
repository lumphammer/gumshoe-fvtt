import type { Page } from "@playwright/test";

import { openAbilitySheet } from "./abilityTests.ts";
import { pistol, setUpFight } from "./fight.ts";
import {
  createActor,
  expect,
  forceDice,
  lastChatMessage,
  openSheet,
  setSettings,
  targetTokens,
  test,
  updateAbility,
} from "./foundry.ts";

test.use({ canvas: true });

test.beforeEach(async ({ page }) => {
  await setSettings(page, {
    useSurprise: true,
    surpriseLowersHitThreshold: true,
    useDarkness: true,
    useTurnPassingInitiative: false,
    useExtendedRange: true,
    defaultTestDifficulty: 4,
  });
});

test.afterEach(async ({ page }) => {
  await setSettings(page, {
    useSurprise: false,
    surpriseLowersHitThreshold: false,
    useDarkness: false,
    useExtendedRange: false,
  });
  await page.evaluate(async () => {
    await Combat.deleteDocuments(game.combats.map((combat) => combat.id));
  });
});

async function surpriseActor(page: Page, actorId: string) {
  await page.evaluate(
    (actorId) =>
      game.actors
        .get(actorId)!
        .toggleStatusEffect("surprised", { active: true }),
    actorId,
  );
}

async function surpriseToken(page: Page, tokenId: string) {
  await page.evaluate(
    (tokenId) =>
      canvas!
        .scene!.tokens.get(tokenId)!
        .actor!.toggleStatusEffect("surprised", { active: true }),
    tokenId,
  );
}

async function calmToken(page: Page, tokenId: string) {
  await page.evaluate(
    (tokenId) =>
      canvas!
        .scene!.tokens.get(tokenId)!
        .actor!.toggleStatusEffect("surprised", { active: false }),
    tokenId,
  );
}

test("a surprised character's tests are at +2 Difficulty", async ({ page }) => {
  const actorId = await createActor(page, { name: "Startled", type: "pc" });
  await updateAbility(page, actorId, "Athletics", { rating: 6, pool: 6 });
  const sheet = await openAbilitySheet(page, actorId, "Athletics");
  await expect(
    sheet.getByRole("button", { name: "Test", exact: true }),
  ).toBeVisible();
  await expect(sheet.getByTestId("conditions-warning")).toHaveCount(0);

  await surpriseActor(page, actorId);
  await expect(sheet.getByTestId("conditions-warning")).toHaveText(
    "Difficulty +2 (Surprised)",
  );
  await sheet.getByRole("button", { name: "Test", exact: true }).click();
  await expect(
    lastChatMessage(page).getByTestId("difficulty-modifier"),
  ).toHaveText("Surprised +2");
});

test("whoever's surprised acts last, for a round", async ({ page }) => {
  const {
    pcId,
    pcTokenId,
    npcTokenIds: [quickId, slowId],
  } = await setUpFight(page, { weapon: pistol, cultists: 2 });
  await updateAbility(page, pcId, "Firearms", { rating: 6, pool: 6 });
  await page.evaluate(
    async ({ pcTokenId, quickId, slowId }) => {
      const combat = (await Combat.create({ type: "classic" }))!;
      await combat.activate();
      const initiatives = { [pcTokenId]: 5, [quickId]: 9, [slowId]: 1 };
      await combat.createEmbeddedDocuments(
        "Combatant",
        Object.keys(initiatives).map((tokenId) => ({
          tokenId,
          sceneId: canvas!.scene!.id,
          actorId: canvas!.scene!.tokens.get(tokenId)!.actorId,
        })),
      );
      await combat.updateEmbeddedDocuments(
        "Combatant",
        combat.combatants.contents.map((combatant) => ({
          _id: combatant.id,
          system: { initiative: initiatives[combatant.tokenId!] },
        })),
      );
    },
    { pcTokenId, quickId, slowId },
  );
  const order = () =>
    page.evaluate(() =>
      game.combat!.turns.map((combatant) => combatant.tokenId),
    );
  const tracker = page.locator("#combat");
  await page.evaluate(() => {
    ui.sidebar.changeTab("combat", "primary");
  });
  await tracker.getByRole("button", { name: "Sort Combatants" }).click();
  await expect.poll(order).toEqual([quickId, pcTokenId, slowId]);

  // it only counts from the start of the fight, so it can be taken back
  await surpriseToken(page, slowId);
  await surpriseToken(page, pcTokenId);
  await surpriseToken(page, quickId);
  await tracker.getByRole("button", { name: "Sort Combatants" }).click();
  expect(await order()).toEqual([quickId, pcTokenId, slowId]);
  await calmToken(page, slowId);
  await calmToken(page, pcTokenId);
  await page.evaluate(() => game.combat!.startCombat());
  expect(await order()).toEqual([pcTokenId, slowId, quickId]);

  // the round ends, and with it the surprise
  await page.evaluate(async () => {
    for (let i = 0; i < 3; i++) await game.combat!.nextTurn();
  });
  await expect.poll(() => page.evaluate(() => game.combat!.round)).toBe(2);
  expect(await order()).toEqual([quickId, pcTokenId, slowId]);
  expect(
    await page.evaluate(
      (id) => canvas!.scene!.tokens.get(id)!.actor!.statuses.has("surprised"),
      quickId,
    ),
  ).toBe(false);
  expect(await page.evaluate(() => game.combat!.combatant!.tokenId)).toBe(
    quickId,
  );
});

test("surprise and the scene's darkness change a target's Hit Threshold", async ({
  page,
}) => {
  const {
    pcId,
    weaponId,
    npcTokenIds: [npcTokenId],
  } = await setUpFight(page, { weapon: pistol });
  // the scene's own config says how dark it is
  const sceneId = await page.evaluate(() => canvas!.scene!.id);
  const config = await openSheet(page, `Scene.${sceneId}`);
  await config.locator('nav [data-tab="environment"]').click();
  await config.getByLabel("Darkness for attacks").selectOption("Dark");
  await config.getByRole("button", { name: "Save Changes" }).click();
  await expect(config).toHaveCount(0);

  await surpriseToken(page, npcTokenId);
  await targetTokens(page, [npcTokenId]);
  await forceDice(page, 4);
  const sheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);
  await sheet.getByText("Long · 2").click();
  await sheet.getByRole("button", { name: "Fire Weapon at Cultist 1" }).click();

  // 3, +2 for the dark at long range, -2 for surprise
  const card = lastChatMessage(page);
  const darkness = card.getByLabel("Darkness for Cultist 1");
  await expect(darkness).toHaveValue("dark");
  await expect(darkness.locator("option:checked")).toHaveText("Dark (+2)");
  await expect(card.getByLabel("Surprised (-2)")).toBeChecked();
  await expect(card.getByLabel("Lit up (-1)")).not.toBeChecked();
  await expect(card).toContainText("3: Hit");

  await card.getByLabel("Surprised (-2)").click();
  await expect(card).toContainText("5: Miss");
  await card.getByLabel("Lit up (-1)").click();
  await expect(card).toContainText("4: Hit");
  await darkness.selectOption("pitchBlack");
  await expect(card).toContainText("5: Miss");

  // the round's end doesn't change what's on the card
  await card.getByLabel("Surprised (-2)").click();
  await expect(card).toContainText("3: Hit");
  await calmToken(page, npcTokenId);
  await expect(card).toContainText("3: Hit");
});

test("with turn-passing, surprise ends with the round too", async ({
  page,
}) => {
  await setSettings(page, { useTurnPassingInitiative: true });
  const {
    npcTokenIds: [npcTokenId],
  } = await setUpFight(page, { weapon: pistol });
  await surpriseToken(page, npcTokenId);
  const isSurprised = () =>
    page.evaluate(
      (id) => canvas!.scene!.tokens.get(id)!.actor!.statuses.has("surprised"),
      npcTokenId,
    );
  await page.evaluate(async (tokenId) => {
    const combat = (await Combat.create({ type: "turnPassing" }))!;
    await combat.activate();
    await combat.createEmbeddedDocuments("Combatant", [
      {
        tokenId,
        sceneId: canvas!.scene!.id,
        actorId: canvas!.scene!.tokens.get(tokenId)!.actorId,
      },
    ]);
    await combat.startCombat();
  }, npcTokenId);
  expect(await isSurprised()).toBe(true);
  await page.evaluate(() => game.combat!.nextRound());
  expect(await isSurprised()).toBe(false);
});

test("a target in the dark is lit up if their token's light is on", async ({
  page,
}) => {
  const {
    pcId,
    weaponId,
    npcTokenIds: [npcTokenId],
  } = await setUpFight(page, { weapon: pistol });
  await page.evaluate(async (id) => {
    await canvas!.scene!.setFlag(
      "investigator" as never,
      "darkness" as never,
      "night" as never,
    );
    await canvas!.scene!.tokens.get(id)!.update({ light: { dim: 5 } });
  }, npcTokenId);
  await targetTokens(page, [npcTokenId]);
  const sheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);
  const attack = async () => {
    const before = await page.evaluate(() => game.messages.size);
    await sheet
      .getByRole("button", { name: "Fire Weapon at Cultist 1" })
      .click();
    await expect
      .poll(() => page.evaluate(() => game.messages.size))
      .toBe(before + 1);
    return lastChatMessage(page).getByLabel("Lit up (-1)");
  };
  await expect(await attack()).toBeChecked();

  // a light which only comes on once Foundry's scene is darker than this
  await page.evaluate(async (id) => {
    await canvas!
      .scene!.tokens.get(id)!
      .update({ light: { darkness: { min: 0.5, max: 1 } } });
  }, npcTokenId);
  await expect(await attack()).not.toBeChecked();
});
