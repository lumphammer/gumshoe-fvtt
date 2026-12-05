import { getTokenHealth, knife, setUpFight } from "./fight.ts";
import {
  createPlayer,
  expect,
  forceDice,
  giveOwnership,
  lastChatMessage,
  openSheet,
  reloadGame,
  targetTokens,
  test,
} from "./foundry.ts";

// What players can see and do with attack cards. (Other permissions are in
// permissions.spec.ts.)

// The ownership changed partway through a test, with the player logged in,
// trips over a Foundry bug without a canvas (Actor#_onUpdate calls
// canvas.tokens.cycleTokens regardless).
test.use({ canvas: true });

test("a player sees whether they hit, but a target's Health only with Observer permission", async ({
  page,
  joinAs,
}) => {
  const {
    pcId,
    weaponId,
    npcIds: [cultistId],
    npcTokenIds: [cultist],
  } = await setUpFight(page, { weapon: knife, cultists: 1 });
  const playerId = await createPlayer(page, "Peeker");
  await giveOwnership(page, pcId, playerId);

  const player = await joinAs("Peeker");
  await targetTokens(player, [cultist]);
  await forceDice(player, 6);
  const sheet = await openSheet(player, `Actor.${pcId}.Item.${weaponId}`);
  await sheet
    .getByRole("button", { name: "Attack Cultist 1 with Weapon" })
    .click();

  const card = lastChatMessage(player);
  await expect(card).toContainText("Hit Threshold3: Hit");
  // the wound state, but not the numbers
  await expect(card).toContainText("Health(OK)");
  await expect(card).not.toContainText("10 → 4");
  // the GM sees them
  await expect(lastChatMessage(page)).toContainText("10 → 4");

  // with Observer permission (and a fresh look at the card), they show
  await giveOwnership(page, cultistId, playerId, "OBSERVER");
  await reloadGame(player);
  await expect(lastChatMessage(player)).toContainText("10 → 4");
  // nothing changed on the way
  expect(await getTokenHealth(page, cultist)).toBe(10);
});

test("a player can't change someone else's attack card", async ({
  page,
  joinAs,
}) => {
  const {
    pcId,
    weaponId,
    npcTokenIds: [cultist],
  } = await setUpFight(page, { weapon: knife });
  await createPlayer(page, "Meddler");
  // the GM attacks
  await targetTokens(page, [cultist]);
  await forceDice(page, 6);
  const sheet = await openSheet(page, `Actor.${pcId}.Item.${weaponId}`);
  await sheet
    .getByRole("button", { name: "Attack Cultist 1 with Weapon" })
    .click();
  await expect(lastChatMessage(page)).toContainText("Cultist 1");
  const messageId = await page.evaluate(
    () => game.messages.contents.at(-1)!.id,
  );

  const player = await joinAs("Meddler");
  const card = lastChatMessage(player);
  await expect(card).toContainText("Cultist 1");
  // no controls for them
  await expect(card.getByRole("button", { name: "Apply damage" })).toHaveCount(
    0,
  );
  await expect(card.getByLabel("Cover for Cultist 1")).toHaveCount(0);

  // and the GM's client ignores them if they ask anyway
  await player.evaluate(
    ({ messageId, targetId }) => {
      game.socket.emit("system.investigator", {
        type: "editAttack",
        messageId,
        edit: { kind: "applyDamage", targetId, undo: false },
      });
      game.socket.emit("system.investigator", {
        type: "editAttack",
        messageId,
        edit: { kind: "updateTarget", targetId, update: { cover: "full" } },
      });
    },
    {
      messageId,
      targetId: await page.evaluate(
        () =>
          (
            game.messages.contents.at(-1)!.system as unknown as {
              targets: { id: string }[];
            }
          ).targets[0].id,
      ),
    },
  );
  await page.waitForTimeout(2000);
  expect(await getTokenHealth(page, cultist)).toBe(10);
  expect(
    await page.evaluate(
      () =>
        (
          game.messages.contents.at(-1)!.system as unknown as {
            targets: { cover: string; applied: unknown }[];
          }
        ).targets[0],
    ),
  ).toMatchObject({ cover: "partial", applied: null });
});
