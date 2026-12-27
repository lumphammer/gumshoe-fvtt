import type { Page } from "@playwright/test";

import { getTokenHealth, pistol, rifle, setUpFight } from "./fight.ts";
import {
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

const getPools = (page: Page, pcId: string) =>
  page.evaluate((pcId) => {
    const { items } = game.actors.get(pcId)!;
    return ["Firearms", "Stability"].map(
      (name) => items.getName(name)!.system.pool as number,
    );
  }, pcId);

/** Shoot at a target, with every die coming up the same */
async function shoot(
  page: Page,
  {
    pcId,
    weaponId,
    tokenId,
    spend,
    die,
  }: {
    pcId: string;
    weaponId: string;
    tokenId: string;
    spend: number;
    die: Parameters<typeof forceDice>[1];
  },
) {
  await targetTokens(page, [tokenId]);
  await forceDice(page, die);
  const sheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);
  if (spend > 0) {
    await sheet
      .locator("label", { hasText: new RegExp(`^${spend}$`) })
      .first()
      .click();
  }
  return sheet;
}

test.describe("…And Stay Down!", () => {
  test.use({ canvas: true });

  test.beforeEach(async ({ page }) => {
    await setSettings(page, {
      useStayDown: true,
      useKillingFever: true,
      stabilityAbility: "Stability",
    });
  });

  test("a player's spend replaces their damage die, for a point", async ({
    page,
    joinAs,
  }) => {
    const {
      pcId,
      weaponId,
      npcTokenIds: [cultist],
    } = await setUpFight(page, { weapon: { ...pistol, damage: 2 } });
    await giveOwnership(page, pcId, await createPlayer(page, "Big gamer"));
    const player = await joinAs("Big gamer");
    const sheet = await shoot(player, {
      pcId,
      weaponId,
      tokenId: cultist,
      spend: 5,
      die: 1,
    });
    await sheet
      .getByRole("button", { name: "Fire Weapon at Cultist 1" })
      .click();

    const card = lastChatMessage(player);
    // (players can't see what Health it has)
    const damage = card.getByTestId("target-damage");
    await expect(damage).toHaveText("3");
    const offer = card.getByTestId("stay-down");
    await expect(offer).toContainText("Count the 1 as 5");
    await offer.getByRole("button", { name: "1 Firearms" }).click();
    await expect(damage).toHaveText("7");
    await expect(card).toContainText("5 instead of 1");
    await expect(offer).toHaveCount(0);
    expect((await getPools(page, pcId))[0]).toBe(0);

    // asking again gets nowhere, and costs nothing
    await player.evaluate(() => {
      const message = game.messages.contents.at(-1)!;
      const [{ id }] = (
        message.system as unknown as { targets: { id: string }[] }
      ).targets;
      for (const edit of [
        {
          kind: "stayDown",
          targetId: id,
          rollIndex: 0,
          die: 1,
          payment: {
            weaponSpend: 0,
            other: { name: "Stability", spend: 2 },
            affordable: true,
          },
        },
        { kind: "applyDamage", targetId: id, undo: false },
      ]) {
        game.socket.emit("system.investigator", {
          type: "editAttack",
          messageId: message.id,
          edit,
        });
      }
    });
    await expect.poll(() => getTokenHealth(page, cultist)).toBe(3);
    expect((await getPools(page, pcId))[1]).toBe(
      await page.evaluate(
        (pcId) =>
          game.actors.get(pcId)!.items.getName("Stability")!.system
            .rating as number,
        pcId,
      ),
    );
  });

  test("a killing fever pays with Stability, a die at a time", async ({
    page,
  }) => {
    await setSettings(page, { useMarginAutofire: true });
    const {
      pcId,
      weaponId,
      npcTokenIds: [cultist],
    } = await setUpFight(page, { weapon: { ...rifle, fullAutoPool: 2 } });
    await updateAbility(page, pcId, "Firearms", { pool: 4 });
    await updateAbility(page, pcId, "Stability", { rating: 1, pool: 1 });
    await targetTokens(page, [cultist]);
    await forceDice(page, 2);
    const sheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);
    await sheet.locator("label", { hasText: /^Full-auto$/ }).click();
    await sheet.locator("label", { hasText: /^6$/ }).first().click();
    await sheet.getByRole("button", { name: /^Fire Weapon/ }).click();
    // 2 + 6 = 8, a margin of 5: two instances of 2
    const card = lastChatMessage(page);
    await expect(card).toContainText("10 → 6");
    const offer = card.getByTestId("stay-down");
    await expect(
      offer.getByRole("button", { name: "1 Firearms" }),
    ).toBeDisabled();
    await offer.getByRole("button", { name: "2 Stability" }).click();
    await expect(card).toContainText("10 → 2");
    await offer.getByRole("button", { name: "2 Stability" }).click();
    await expect(card).toContainText("10 → -2");
    await expect(offer).toHaveCount(0);
    expect(await getPools(page, pcId)).toEqual([0, -3]);
  });

  test("paying is all or nothing, from the ability they attacked with", async ({
    page,
  }) => {
    const {
      pcId,
      weaponId,
      npcTokenIds: [cultist],
    } = await setUpFight(page, { weapon: pistol });
    await updateAbility(page, pcId, "Stability", { rating: 1, pool: 1 });
    const fire = async () => {
      const sheet = await shoot(page, {
        pcId,
        weaponId,
        tokenId: cultist,
        spend: 2,
        die: 1,
      });
      await sheet
        .getByRole("button", { name: "Fire Weapon at Cultist 1" })
        .click();
    };
    await fire();
    await expect(page.getByTestId("stay-down")).toHaveCount(1);
    await fire();
    await expect(page.getByTestId("stay-down")).toHaveCount(2);
    await updateAbility(page, pcId, "Firearms", { pool: 1 });
    // it's a club now, but these were shots
    await page.evaluate(
      async ({ pcId, weaponId }) => {
        await game.actors
          .get(pcId)!
          .items.get(weaponId)!
          .update({ system: { ability: "Weapons" } });
      },
      { pcId, weaponId },
    );

    // something won't let the points go
    await page.evaluate(() => {
      Hooks.once("preUpdateItem", () => false);
      // (it's reported as an unhandled rejection)
      window.addEventListener("unhandledrejection", (e) => e.preventDefault(), {
        once: true,
      });
    });
    const card = lastChatMessage(page);
    const pay = card.getByRole("button", { name: "1 Firearms" });
    await pay.click();
    await expect(pay).toBeEnabled();
    await expect(card).not.toContainText("2 instead of 1");
    expect((await getPools(page, pcId))[0]).toBe(1);

    // one point, two cards at once
    const buttons = page
      .getByTestId("stay-down")
      .getByRole("button", { name: "1 Firearms" });
    await buttons.evaluateAll((all) => {
      for (const button of all) (button as HTMLButtonElement).click();
    });
    await expect(page.getByText("2 instead of 1")).toHaveCount(1);
    await expect(page.getByTestId("stay-down")).toHaveCount(1);
    expect((await getPools(page, pcId))[0]).toBe(0);
  });

  test("it isn't offered when it wouldn't help", async ({ page }) => {
    const {
      pcId,
      weaponId,
      npcTokenIds: [cultist],
    } = await setUpFight(page, { weapon: pistol });
    const sheet = await shoot(page, {
      pcId,
      weaponId,
      tokenId: cultist,
      spend: 3,
      die: 3,
    });
    await sheet
      .getByRole("button", { name: "Fire Weapon at Cultist 1" })
      .click();
    const card = lastChatMessage(page);
    await expect(card).toContainText("10 → 7");
    await expect(card.getByTestId("stay-down")).toHaveCount(0);
  });
});

test("A Killing Fever needs something to pay for", async ({ page }) => {
  await setSettings(page, {
    useDamageApplication: true,
    useMarginAutofire: false,
    useStayDown: false,
  });
  const app = await openSystemSettings(page);
  await goTo(app, "Combat", "Combat options");
  const fever = app.getByText("Use A Killing Fever");
  await expect(app.getByText("Use “…And Stay Down!”")).toBeVisible();
  await expect(fever).toHaveCount(0);
  await app.getByLabel("Automatic fire rules").selectOption("margin");
  await expect(fever).toBeVisible();
});
