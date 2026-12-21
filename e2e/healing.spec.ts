import type { Locator, Page } from "@playwright/test";

import { openAbilitySheet, setUpPlayerTest } from "./abilityTests.ts";
import {
  createActor,
  createSceneWithTokens,
  expect,
  lastChatMessage,
  setSettings,
  targetTokens,
  test,
  updateAbility,
} from "./foundry.ts";

// Spending one ability to restore another pool, usually someone else's: First
// Aid and Psychoanalysis (Trail of Cthulhu 2e, PG pp. 90, 115). The Trail
// abilities come set up for it.

async function getPoolOf(page: Page, uuid: string, name: string) {
  return page.evaluate(
    ({ uuid, name }) =>
      (
        (fromUuidSync(uuid) as Actor).items.getName(name)!
          .system as unknown as { pool: number }
      ).pool,
    { uuid, name },
  );
}

const pickSpend = (sheet: Locator, spend: string) =>
  sheet.getByRole("radiogroup").first().getByText(spend).click();

const patientPicker = (sheet: Locator) => sheet.getByLabel("Patient");

const healthOf = (page: Page, actorId: string) =>
  getPoolOf(page, `Actor.${actorId}`, "Health");

async function createCharacter(page: Page, name: string, health = 8) {
  const actorId = await createActor(page, { name, type: "pc" });
  await updateAbility(page, actorId, "First Aid", { rating: 6, pool: 6 });
  await updateAbility(page, actorId, "Psychoanalysis", { rating: 6, pool: 6 });
  await updateAbility(page, actorId, "Health", { rating: 8, pool: 8 });
  if (health !== 8) {
    await updateAbility(page, actorId, "Health", { pool: health });
  }
  return actorId;
}

test.beforeEach(async ({ page }) => {
  await setSettings(page, {
    // their chat cards would get in among the ones we're looking for
    useConsciousnessTests: false,
  });
});

test("First Aid restores 2 Health a point to others, and 1 to yourself", async ({
  page,
}) => {
  const nurseId = await createCharacter(page, "Nurse", 5);
  const micahId = await createCharacter(page, "Micah", -3);
  const firstAid = () => getPoolOf(page, `Actor.${nurseId}`, "First Aid");
  const sheet = await openAbilitySheet(page, nurseId, "First Aid");

  // nobody's picked to start with
  await pickSpend(sheet, "2");
  await expect(sheet.getByRole("button", { name: /^Restore/ })).toBeDisabled();
  await patientPicker(sheet).selectOption(`Actor.${micahId}`);
  await sheet.getByRole("button", { name: "Restore 4 Health" }).click();
  const outcome = lastChatMessage(page).getByTestId("healing-outcome");
  await expect(outcome).toHaveText("Micah gets back 4 Health (-3 → 1)");
  // the wound statuses follow it
  await expect
    .poll(() =>
      page.evaluate(
        (micahId) => game.actors.get(micahId)!.statuses.has("hurt"),
        micahId,
      ),
    )
    .toBe(false);
  expect(await healthOf(page, micahId)).toBe(1);
  expect(await firstAid()).toBe(4);

  // the GM can take it back
  await lastChatMessage(page).getByRole("button", { name: "Undo" }).click();
  await expect(lastChatMessage(page)).toContainText("Undone");
  await expect.poll(firstAid).toBe(6);
  expect(await healthOf(page, micahId)).toBe(-3);

  // on yourself, and only as much as it takes: 3 points short
  await patientPicker(sheet).selectOption(`Actor.${nurseId}`);
  await pickSpend(sheet, "4");
  await sheet.getByRole("button", { name: "Restore 4 Health" }).click();
  await expect(outcome).toHaveText("Nurse gets back 3 Health (5 → 8)");
  expect(await healthOf(page, nurseId)).toBe(8);
  expect(await firstAid()).toBe(3);
});

test("someone Seriously Wounded can only be stabilised", async ({ page }) => {
  const nurseId = await createCharacter(page, "Medic");
  const victimId = await createCharacter(page, "Victim", -8);
  const sheet = await openAbilitySheet(page, nurseId, "First Aid");
  await patientPicker(sheet).selectOption(`Actor.${victimId}`);
  await pickSpend(sheet, "2");
  const restore = sheet.getByRole("button", { name: "Restore 4 Health" });
  const stabilise = sheet.getByRole("button", { name: "Stabilise (2)" });
  const advice = sheet.getByTestId("healing-advice");
  await expect(advice).toContainText("Victim is Seriously Wounded");
  await expect(stabilise).toBeVisible();
  await expect(restore).toHaveCount(0);

  // it follows their Health
  await updateAbility(page, victimId, "Health", { pool: -3 });
  await expect(restore).toBeEnabled();
  await expect(stabilise).toHaveCount(0);
  await expect(advice).toHaveCount(0);
  await updateAbility(page, victimId, "Health", { pool: 5 });
  await expect(advice).toHaveText("Victim has only lost 3 Health.");
  await pickSpend(sheet, "4");
  await expect(advice).toHaveText(
    "Victim has only lost 3 Health, so this will only cost 2.",
  );
  await updateAbility(page, victimId, "Health", { pool: 8 });
  await expect(advice).toHaveText("Victim's Health is already full.");
  await expect(
    sheet.getByRole("button", { name: "Restore 8 Health" }),
  ).toBeDisabled();
  await updateAbility(page, victimId, "Health", { pool: -8 });

  await stabilise.click();
  await expect(lastChatMessage(page).getByTestId("healing-outcome")).toHaveText(
    "Victim is stable, but needs a hospital to recover",
  );
  expect(await healthOf(page, victimId)).toBe(-8);
  expect(await getPoolOf(page, `Actor.${nurseId}`, "First Aid")).toBe(4);
});

test("Psychoanalysis restores other people's Stability, or lucidity", async ({
  page,
}) => {
  const alienistId = await createCharacter(page, "Alienist");
  const patientId = await createCharacter(page, "Raver");
  await updateAbility(page, patientId, "Stability", { rating: 7, pool: 1 });
  const sheet = await openAbilitySheet(page, alienistId, "Psychoanalysis");
  const options = await patientPicker(sheet)
    .locator("option")
    .allTextContents();
  expect(options).toContain("Raver");
  expect(options).not.toContain("Alienist");

  await patientPicker(sheet).selectOption(`Actor.${patientId}`);
  const outcome = lastChatMessage(page).getByTestId("healing-outcome");
  await sheet.getByRole("button", { name: "Restore lucidity (2)" }).click();
  await expect(outcome).toHaveText("Raver is lucid for now");
  await pickSpend(sheet, "1");
  await sheet.getByRole("button", { name: "Restore 2 Stability" }).click();
  await expect(outcome).toHaveText("Raver gets back 2 Stability (1 → 3)");
  expect(await getPoolOf(page, `Actor.${alienistId}`, "Psychoanalysis")).toBe(
    3,
  );
});

test("a player can heal someone else's character, through the GM", async ({
  page,
  joinAs,
}) => {
  const patientId = await createCharacter(page, "Stranger", 7);
  const { actorId, player } = await setUpPlayerTest(page, joinAs, "Samaritan");
  await updateAbility(page, actorId, "First Aid", { rating: 6, pool: 6 });
  const sheet = await openAbilitySheet(player, actorId, "First Aid");
  await patientPicker(sheet).selectOption(`Actor.${patientId}`);
  await pickSpend(sheet, "2");
  const restore = sheet.getByRole("button", { name: "Restore 4 Health" });
  // they can't see how much Health they've lost, so aren't told it's too many
  await expect(restore).toBeEnabled();
  await expect(sheet.getByTestId("healing-advice")).toHaveCount(0);
  await updateAbility(page, patientId, "Health", { pool: -3 });
  await restore.click();
  // but how much Health they have is theirs to know, and the GM's
  const theirs = lastChatMessage(player);
  await expect(theirs.getByTestId("healing-outcome")).toHaveText(
    "Stranger gets back 4 Health",
  );
  await expect(theirs.getByRole("button", { name: "Undo" })).toHaveCount(0);
  await expect(lastChatMessage(page).getByTestId("healing-outcome")).toHaveText(
    "Stranger gets back 4 Health (-3 → 1)",
  );
  expect(await healthOf(page, patientId)).toBe(1);
  expect(await getPoolOf(page, `Actor.${actorId}`, "First Aid")).toBe(4);
});

/** Ask the GM's client for something by hand, as a tampering player might */
const emitRequest = (player: Page, request: object) =>
  player.evaluate((request) => {
    game.socket.emit("system.investigator", {
      type: "requestHealing",
      request,
    });
  }, request);

test("the GM's client only heals with points the healer has, and owns", async ({
  page,
  joinAs,
}) => {
  const patientId = await createCharacter(page, "Mark", -3);
  const otherId = await createCharacter(page, "Bystander");
  const { actorId, player } = await setUpPlayerTest(page, joinAs, "Quack");
  await updateAbility(page, actorId, "First Aid", { rating: 6, pool: 1 });
  const abilityUuid = (actorId: string) =>
    page.evaluate(
      (actorId) => game.actors.get(actorId)!.items.getName("First Aid")!.uuid,
      actorId,
    );
  const request = {
    kind: "heal",
    patientUuid: `Actor.${patientId}`,
    isPrivate: false,
  };
  // someone else's First Aid: ignored
  await emitRequest(player, {
    ...request,
    abilityUuid: await abilityUuid(otherId),
    spend: 2,
  });
  // more than they have: they're told so
  await emitRequest(player, {
    ...request,
    abilityUuid: await abilityUuid(actorId),
    spend: 3,
  });
  await expect(
    lastChatMessage(player).getByTestId("healing-outcome"),
  ).toHaveText("There aren't enough First Aid points left for that.");
  expect(await page.evaluate(() => game.messages.size)).toBe(1);
  expect(await healthOf(page, patientId)).toBe(-3);
  expect(await getPoolOf(page, `Actor.${otherId}`, "First Aid")).toBe(6);
  expect(await getPoolOf(page, `Actor.${actorId}`, "First Aid")).toBe(1);
});

test("a card a player wrote can't be undone, nor can they undo a GM's", async ({
  page,
  joinAs,
}) => {
  const patientId = await createCharacter(page, "Dupe", 8);
  const { actorId, player } = await setUpPlayerTest(page, joinAs, "Grifter");
  await updateAbility(page, actorId, "First Aid", { rating: 6, pool: 6 });
  await player.evaluate(
    async ({ actorId, patientId }) => {
      const patient = game.actors.get(patientId)!;
      await ChatMessage.create({
        type: "healing",
        content: '<div class="investigator-ability-test"></div>',
        system: {
          status: "done",
          abilityUuid: game.actors.get(actorId)!.items.getName("First Aid")!
            .uuid,
          abilityName: "First Aid",
          abilityImg: "",
          patientUuid: patient.uuid,
          patientName: "Dupe",
          poolName: "Health",
          poolUuid: patient.items.getName("Health")!.uuid,
          spend: 50,
          restored: { before: -20, after: 8 },
        },
      } as never);
    },
    { actorId, patientId },
  );
  const card = lastChatMessage(page);
  await expect(card.getByTestId("healing-outcome")).toBeVisible();
  await expect(card.getByRole("button", { name: "Undo" })).toHaveCount(0);

  // a real one
  await updateAbility(page, patientId, "Health", { pool: 1 });
  const sheet = await openAbilitySheet(player, actorId, "First Aid");
  await patientPicker(sheet).selectOption(`Actor.${patientId}`);
  await pickSpend(sheet, "2");
  await sheet.getByRole("button", { name: "Restore 4 Health" }).click();
  await expect(card.getByRole("button", { name: "Undo" })).toBeVisible();
  const messageId = await page.evaluate(
    () => game.messages.contents.at(-1)!.id,
  );
  await emitRequest(player, { kind: "undo", messageId });
  // the GM's client does things in order, so this comes after it
  await pickSpend(sheet, "1");
  await sheet.getByRole("button", { name: "Restore 2 Health" }).click();
  await expect.poll(() => healthOf(page, patientId)).toBe(7);
});

test("two at once don't restore more than there's room for, and undoing is all or nothing", async ({
  page,
  joinAs,
}) => {
  const patientId = await createCharacter(page, "Doomed", 5);
  const { actorId: nurseId, player } = await setUpPlayerTest(
    page,
    joinAs,
    "Nurse",
  );
  await updateAbility(page, nurseId, "First Aid", { rating: 6, pool: 6 });
  const firstAid = () => getPoolOf(page, `Actor.${nurseId}`, "First Aid");
  const request = {
    kind: "heal",
    abilityUuid: await page.evaluate(
      (nurseId) => game.actors.get(nurseId)!.items.getName("First Aid")!.uuid,
      nurseId,
    ),
    patientUuid: `Actor.${patientId}`,
    spend: 2,
    isPrivate: false,
  };
  await Promise.all([
    emitRequest(player, request),
    emitRequest(player, request),
  ]);
  // the second finds there's nothing to do
  await expect.poll(() => page.evaluate(() => game.messages.size)).toBe(2);
  expect(
    await page.evaluate(() =>
      game.messages.contents.map(
        (message) => (message.system as unknown as { status: string }).status,
      ),
    ),
  ).toEqual(["done", "refused"]);
  expect(await healthOf(page, patientId)).toBe(8);
  expect(await firstAid()).toBe(4);

  // the healer's ability has gone, so it can't be undone at all
  const undo = page
    .locator("#chat .chat-message")
    .getByRole("button", { name: "Undo" });
  await page.evaluate(async (nurseId) => {
    await game.actors.get(nurseId)!.items.getName("First Aid")!.delete();
  }, nurseId);
  await undo.click();
  await expect(
    page.locator("#notifications", { hasText: "Can't undo healing Doomed" }),
  ).toBeVisible();
  expect(await healthOf(page, patientId)).toBe(8);
  await expect(undo).toBeVisible();
});

for (const cancelled of ["First Aid", "Health", "card"]) {
  test(`if something cancels the ${cancelled} change, nothing happens`, async ({
    page,
    pageErrors,
  }) => {
    const medicId = await createCharacter(page, "Jinxed");
    const patientId = await createCharacter(page, "Hexed", 2);
    const firstAid = () => getPoolOf(page, `Actor.${medicId}`, "First Aid");
    const setCancelling = (on: boolean) =>
      page.evaluate(
        ({ cancelled, on }) => {
          const w = window as unknown as { offs?: (() => void)[] };
          for (const off of w.offs ?? []) off();
          w.offs = [];
          if (!on) return;
          const cancelItem = (item: { name: string | null }) =>
            item.name !== cancelled;
          const cancelCard = () => cancelled !== "card";
          const add = (hook: string, fn: unknown) => {
            const id = Hooks.on(hook as never, fn as never);
            w.offs?.push(() => Hooks.off(hook as never, id));
          };
          add("preUpdateItem", cancelItem);
          add("preCreateChatMessage", cancelCard);
          add("preUpdateChatMessage", cancelCard);
        },
        { cancelled, on },
      );
    const sheet = await openAbilitySheet(page, medicId, "First Aid");
    await patientPicker(sheet).selectOption(`Actor.${patientId}`);
    await pickSpend(sheet, "2");
    const heal = sheet.getByRole("button", { name: "Restore 4 Health" });
    const failures = page.locator("#notifications .notification", {
      hasText: "Something went wrong with the healing",
    });
    await setCancelling(true);
    await heal.click();
    await expect(failures.first()).toBeVisible();
    expect(await firstAid()).toBe(6);
    expect(await healthOf(page, patientId)).toBe(2);
    expect(await page.evaluate(() => game.messages.size)).toBe(0);

    await setCancelling(false);
    await heal.click();
    await expect.poll(() => healthOf(page, patientId)).toBe(6);
    expect(await firstAid()).toBe(4);

    // the same goes for undoing it, which can then be tried again
    const undo = lastChatMessage(page).getByRole("button", { name: "Undo" });
    pageErrors.length = 0;
    await page.evaluate(() => ui.notifications?.clear());
    await expect(failures).toHaveCount(0);
    await setCancelling(true);
    await undo.click();
    await expect(failures.first()).toBeVisible();
    expect(await firstAid()).toBe(4);
    expect(await healthOf(page, patientId)).toBe(6);
    await setCancelling(false);
    await undo.click();
    await expect.poll(() => healthOf(page, patientId)).toBe(2);
    expect(await firstAid()).toBe(6);
    await expect(undo).toHaveCount(0);
    pageErrors.length = 0;
  });
}

test("any General ability can be set up to restore another", async ({
  page,
}) => {
  const actorId = await createCharacter(page, "Physio", 5);
  const sheet = await openAbilitySheet(page, actorId, "Athletics");
  await expect(
    sheet.getByRole("button", { name: "Test", exact: true }),
  ).toBeVisible();
  await expect(patientPicker(sheet)).toHaveCount(0);
  await sheet.locator('[data-action="toggleSheetSettings"]').click();
  const rate = sheet.getByLabel("Points restored per point", { exact: true });
  await expect(rate).toHaveCount(0);
  await sheet.getByLabel("Restores another pool").selectOption("Health");
  await rate.fill("3");
  await rate.blur();
  await expect
    .poll(() =>
      page.evaluate(
        (actorId) =>
          (
            game.actors.get(actorId)!.items.getName("Athletics")!
              .system as unknown as { healing: object }
          ).healing,
        actorId,
      ),
    )
    .toEqual({ pool: "Health", perPoint: 3, perPointSelf: 1, steadyCost: 2 });
});

test.describe("with the canvas", () => {
  test.use({ canvas: true });

  test("whoever's targeted is the patient, unlinked tokens included", async ({
    page,
  }) => {
    const nurseId = await createCharacter(page, "Field nurse");
    const guardId = await createActor(page, { name: "Guard", type: "npc" });
    await updateAbility(page, guardId, "Health", { rating: 6, pool: -1 });
    const [, tokenId] = await createSceneWithTokens(page, [nurseId, guardId]);
    const sheet = await openAbilitySheet(page, nurseId, "First Aid");
    await targetTokens(page, [tokenId]);
    await expect(patientPicker(sheet).locator("option:checked")).toHaveText(
      "Guard",
    );
    await pickSpend(sheet, "1");
    await sheet.getByRole("button", { name: "Restore 2 Health" }).click();
    await expect(
      lastChatMessage(page).getByTestId("healing-outcome"),
    ).toHaveText("Guard gets back 2 Health (-1 → 1)");
    // the token's own copy, not the actor in the sidebar
    expect(await healthOf(page, guardId)).toBe(-1);

    // once it's linked, undoing it would be to the one in the sidebar
    await page.evaluate(async (tokenId) => {
      await canvas!.scene!.tokens.get(tokenId)!.update({ actorLink: true });
    }, tokenId);
    await lastChatMessage(page).getByRole("button", { name: "Undo" }).click();
    await expect(
      page.locator("#notifications", { hasText: "Can't undo healing Guard" }),
    ).toBeVisible();
    expect(await healthOf(page, guardId)).toBe(-1);
    expect(await getPoolOf(page, `Actor.${nurseId}`, "First Aid")).toBe(5);
  });
});
