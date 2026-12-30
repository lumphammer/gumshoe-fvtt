import type { Locator, Page } from "@playwright/test";

import { getTokenHealth, rifle, setUpFight } from "./fight.ts";
import {
  createActor,
  createOwnedItem,
  createPlayer,
  expect,
  forceDice,
  giveOwnership,
  lastChatMessage,
  openSheet,
  setSettings,
  targetTokens,
  test,
  updateAbility,
} from "./foundry.ts";
import { goTo, openSystemSettings } from "./systemSettings.ts";

const tommyGun = { ...rifle, fullAutoPool: 3 };

async function getState(page: Page, pcId: string, weaponId: string) {
  return page.evaluate(
    ({ pcId, weaponId }) => {
      const actor = game.actors.get(pcId)!;
      const weapon = actor.items.get(weaponId)!.system as unknown as {
        ammo: { value: number };
        jammed: boolean;
      };
      const getPool = (name: string) =>
        actor.items.getName(name)!.system.pool as number;
      return {
        firearms: getPool("Firearms"),
        stability: getPool("Stability"),
        ammo: weapon.ammo.value,
        jammed: weapon.jammed,
      };
    },
    { pcId, weaponId },
  );
}

/** Pick a spend of Firearms, in full-auto */
async function chooseSpend(sheet: Locator, spend: number) {
  await sheet.locator("label", { hasText: /^Full-auto$/ }).click();
  await sheet
    .locator("label", { hasText: new RegExp(`^${spend}$`) })
    .first()
    .click();
}

test.describe("attacks", () => {
  test.use({ canvas: true });

  test.afterEach(async ({ page }) => {
    // (the page is shared)
    await page.evaluate(() => {
      delete document.body.dataset["blocked"];
    });
  });

  test.beforeEach(async ({ page }) => {
    await setSettings(page, {
      useMarginAutofire: true,
      useKillingFever: true,
      stabilityAbility: "Stability",
    });
  });

  test("full-auto does extra damage by margin, shared for a price", async ({
    page,
  }) => {
    const {
      pcId,
      weaponId,
      npcTokenIds: [first, second, third],
    } = await setUpFight(page, { weapon: tommyGun, cultists: 3 });
    await updateAbility(page, pcId, "Stability", { rating: 1, pool: 1 });
    await targetTokens(page, [first]);
    await forceDice(page, 4);
    const sheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);
    // no three-round bursts
    await expect(sheet.locator("label", { hasText: /^Burst$/ })).toHaveCount(0);
    await chooseSpend(sheet, 5);
    await expect(sheet.getByTestId("full-auto-pool")).toContainText(
      "3 of 3 left",
    );
    await sheet
      .getByRole("button", { name: "Fire Weapon at Cultist 1" })
      .click();

    // 4 + 5 = 9 against Hit Threshold 3: a margin of 6, so three instances
    const card = lastChatMessage(page);
    await expect(card).toContainText("10 → -2");
    await expect(card.getByTestId("instances")).toHaveText("3");
    await expect(card).toContainText("The weapon needs a round to reload.");
    // the gun's 3 points went first, and all of its ammo
    expect(await getState(page, pcId, weaponId)).toEqual({
      firearms: 4,
      stability: 1,
      ammo: 0,
      jammed: false,
    });
    await expect(sheet).toContainText("Out of ammo");

    // give one to somebody else, for a point: from here on, any new damage
    // rolls would be 1s
    await forceDice(page, 1);
    await targetTokens(page, [second]);
    await card.getByRole("button", { name: "1 Firearms", exact: true }).click();
    await expect(card).toContainText("extra target");
    await expect(card).toContainText("10 → 2");
    await expect(card).toContainText("10 → 6");
    // then the other too
    const share = card.getByLabel("Instances of damage for Cultist 2");
    await share.selectOption("2");
    await expect(card.getByTestId("instances").first()).toHaveText("1");
    await share.selectOption("1");
    await expect(card.getByTestId("instances").first()).toHaveText("2");

    // or to a third, in a killing fever, even below 0
    await targetTokens(page, [third]);
    await card
      .getByRole("button", { name: "2 Stability", exact: true })
      .click();
    await expect(card).toContainText("Cultist 3");
    await expect
      .poll(() => getState(page, pcId, weaponId))
      .toMatchObject({ firearms: 3, stability: -1 });
    // there's nothing left to share
    await expect(card.getByRole("button", { name: "1 Firearms" })).toHaveCount(
      0,
    );

    // taking someone off gives the first target its damage back, unrolled
    await card.getByTitle("Remove target").last().click();
    await expect(card).not.toContainText("Cultist 3");
    await expect(card.getByTestId("instances").first()).toHaveText("2");
    await card.getByRole("button", { name: "Apply damage" }).first().click();
    await expect.poll(() => getTokenHealth(page, first)).toBe(2);
    // and now it's settled
    await expect(
      card.getByLabel("Instances of damage for Cultist 2"),
    ).toHaveCount(0);
    await expect(card.getByTitle("Remove target")).toHaveCount(0);
    await card.getByRole("button", { name: "Apply damage" }).click();
    await expect.poll(() => getTokenHealth(page, second)).toBe(6);
  });

  test("the gun's points last a fight, or until they're reset", async ({
    page,
  }) => {
    const { pcId, weaponId } = await setUpFight(page, {
      weapon: { ...tommyGun, usesAmmo: false },
    });
    await forceDice(page, 4);
    const sheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);
    const pool = sheet.getByTestId("full-auto-pool");
    const reset = sheet.getByRole("button", { name: "Reset" });
    await chooseSpend(sheet, 2);
    await expect(reset).toHaveCount(0);
    await sheet.getByRole("button", { name: "Fire Weapon" }).click();
    await expect(pool).toContainText("1 of 3");
    await reset.click();
    await expect(pool).toContainText("3 of 3");

    await chooseSpend(sheet, 4);
    await sheet.getByRole("button", { name: "Fire Weapon" }).click();
    await expect(pool).toContainText("0 of 3");
    // a new fight
    await page.evaluate(async () => {
      await Combat.create({ active: true, type: "classic" });
    });
    await expect(pool).toContainText("3 of 3");
  });

  test("the GM turns down edits the card doesn't offer", async ({
    page,
    joinAs,
  }) => {
    const {
      pcId,
      weaponId,
      npcTokenIds: [first, second, third],
    } = await setUpFight(page, { weapon: tommyGun, cultists: 3 });
    const playerId = await createPlayer(page, "Triggerman");
    await giveOwnership(page, pcId, playerId);
    const player = await joinAs("Triggerman");
    await targetTokens(player, [first]);
    await forceDice(player, 4);
    const sheet = await openSheet(player, `Actor.${pcId}.Item.${weaponId}`);
    await chooseSpend(sheet, 2);
    await sheet.getByRole("button", { name: /^Fire Weapon/ }).click();
    // 4 + 2 = 6: a margin of 3, so one to share
    const card = lastChatMessage(player);
    await expect(card).toContainText("Cultist 1");
    await targetTokens(player, [second]);
    await card.getByRole("button", { name: "1 Firearms", exact: true }).click();
    await expect(card).toContainText("Cultist 2");
    const gmCard = lastChatMessage(page);
    await gmCard.getByRole("button", { name: "Apply damage" }).last().click();
    await expect.poll(() => getTokenHealth(page, second)).toBe(6);

    // for nothing, or after it's too late
    await player.evaluate((third) => {
      const message = game.messages.contents.at(-1)!;
      const [{ id: firstId }, { id: secondId }] = (
        message.system as unknown as { targets: { id: string }[] }
      ).targets;
      const tokenUuid = canvas!.scene!.tokens.get(third)!.uuid;
      for (const edit of [
        { kind: "addTargets", tokenUuids: [tokenUuid] },
        { kind: "setTarget", tokenUuid },
        { kind: "removeTarget", targetId: secondId },
        // a real one, so we know when they've all been dealt with
        {
          kind: "updateTarget",
          targetId: firstId,
          update: { armorOverride: 1 },
        },
      ]) {
        game.socket.emit("system.investigator", {
          type: "editAttack",
          messageId: message.id,
          edit,
        });
      }
    }, third);
    const getTargets = () =>
      page.evaluate(() =>
        (
          game.messages.contents.at(-1)!.system as unknown as {
            targets: {
              name: string;
              armorOverride: number | null;
              applied: unknown;
            }[];
          }
        ).targets.map(({ name, armorOverride, applied }) => ({
          name,
          armorOverride,
          isApplied: applied !== null,
        })),
      );
    await expect.poll(getTargets).toEqual([
      { name: "Cultist 1", armorOverride: 1, isApplied: false },
      { name: "Cultist 2", armorOverride: null, isApplied: true },
    ]);
  });

  test("an attack that can't be posted costs nothing", async ({ page }) => {
    const {
      pcId,
      weaponId,
      npcTokenIds: [cultist],
    } = await setUpFight(page, { weapon: tommyGun });
    await targetTokens(page, [cultist]);
    // it would jam
    await forceDice(page, 1);
    await page.evaluate(() => {
      Hooks.once("preCreateChatMessage", () => {
        document.body.dataset["blocked"] = "true";
        return false;
      });
    });
    const sheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);
    await chooseSpend(sheet, 5);
    await sheet.getByRole("button", { name: /^Fire Weapon/ }).click();
    await expect(page.locator('body[data-blocked="true"]')).toHaveCount(1);
    await expect
      .poll(() => getState(page, pcId, weaponId))
      .toMatchObject({ firearms: 6, ammo: 30, jammed: false });
    await expect(sheet.getByTestId("full-auto-pool")).toContainText("3 of 3");
  });

  test("a 1 jams the gun, even if it hits", async ({ page }) => {
    const {
      pcId,
      weaponId,
      npcTokenIds: [cultist],
    } = await setUpFight(page, { weapon: tommyGun });
    await targetTokens(page, [cultist]);
    await forceDice(page, 1);
    const sheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);
    await chooseSpend(sheet, 3);
    await sheet.getByRole("button", { name: /^Fire Weapon/ }).click();
    const card = lastChatMessage(page);
    await expect(card).toContainText("The weapon has jammed on a 1.");
    await expect(card).toContainText("10 → 9");
    await expect(sheet).toContainText("Mechanics test at Difficulty 4");
    await sheet.getByRole("button", { name: "Clear jam" }).click();
    await expect
      .poll(() => getState(page, pcId, weaponId))
      .toMatchObject({ jammed: false });
  });
});

test("a world picks its automatic fire rules", async ({ page }) => {
  await setSettings(page, {
    useDamageApplication: true,
    useLethalityAndAutofire: true,
    useMarginAutofire: false,
    useKillingFever: false,
  });
  const app = await openSystemSettings(page);
  await goTo(app, "Combat", "Combat options");
  const rules = app.getByLabel("Automatic fire rules");
  await expect(rules).toHaveValue("lethality");
  await expect(app.getByLabel("Use Shot Dry and jams?")).toBeVisible();
  await rules.selectOption("margin");
  await expect(app.getByLabel("Use Shot Dry and jams?")).toHaveCount(0);
  await expect(app.getByLabel("Ability which clears jams")).toHaveValue(
    "Mechanics",
  );
  await app.getByRole("button", { name: "Save changes" }).click();
  await expect(app).toBeHidden();
  expect(
    await page.evaluate(() =>
      ["useLethalityAndAutofire", "useMarginAutofire"].map(
        (key) => game.settings.get("investigator", key as never) as unknown,
      ),
    ),
  ).toEqual([false, true]);

  // the points are only for weapons that can use them
  const pcId = await createActor(page, { name: "Gunsmith", type: "pc" });
  const weaponId = await createOwnedItem(page, pcId, {
    name: "Tommy-gun",
    type: "weapon",
    system: tommyGun,
  });
  const sheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);
  await sheet
    .locator('.window-header [data-action="toggleSheetSettings"]')
    .click();
  await expect(sheet.getByLabel("Full-auto points")).toHaveValue("3");
  await sheet.getByLabel("Fire modes").selectOption("single");
  await expect(sheet.getByLabel("Full-auto points")).toHaveCount(0);
});

test("the gun's points come back with a full, 24h or safe haven refresh", async ({
  page,
}) => {
  await setSettings(page, { havenRefreshCount: 1 });
  const pcId = await createActor(page, { name: "Rested", type: "pc" });
  await updateAbility(page, pcId, "Athletics", { rating: 4, pool: 1 });
  const used = { combatId: null, points: 2 };
  const weaponId = await createOwnedItem(page, pcId, {
    name: "Rested gun",
    type: "weapon",
    system: { ...tommyGun, fullAutoPoolUsed: used },
  });
  const getUsed = () =>
    page.evaluate(
      ({ pcId, weaponId }) =>
        (
          game.actors.get(pcId)!.items.get(weaponId)!.system.toObject() as {
            fullAutoPoolUsed?: unknown;
          }
        ).fullAutoPoolUsed,
      { pcId, weaponId },
    );
  const useThem = () =>
    page.evaluate(
      async ({ pcId, weaponId, used }) => {
        await game.actors
          .get(pcId)!
          .items.get(weaponId)!
          .update({ system: { fullAutoPoolUsed: used } });
      },
      { pcId, weaponId, used },
    );

  for (const refresh of ["refresh", "refresh24h"]) {
    await useThem();
    expect(await getUsed()).toEqual(used);
    await page.evaluate(
      async ({ pcId, refresh }) => {
        const system = game.actors.get(pcId)!.system as unknown as Record<
          string,
          () => Promise<void>
        >;
        await system[refresh]();
      },
      { pcId, refresh },
    );
    expect(await getUsed()).toBeNull();
  }

  await useThem();
  await updateAbility(page, pcId, "Athletics", { pool: 1 });
  const sheet = await openSheet(page, `Actor.${pcId}`);
  await sheet.getByRole("button", { name: "Safe Haven" }).click();
  const panel = sheet.getByTestId("safe-haven-panel");
  await panel.getByLabel("Athletics", { exact: true }).locator("..").click();
  await panel.getByRole("button", { name: "Refresh 1 of 1" }).click();
  await expect.poll(getUsed).toBeNull();
  // it wasn't safe after all
  await lastChatMessage(page).getByRole("button", { name: "Undo" }).click();
  await expect.poll(getUsed).toEqual(used);
});
