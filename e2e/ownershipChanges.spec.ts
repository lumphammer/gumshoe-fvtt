import {
  createActor,
  createPlayer,
  expect,
  giveOwnership,
  openSheet,
  test,
} from "./foundry.ts";

// Open sheets following a player's ownership changing. (Other permissions
// are in permissions.spec.ts.)

// Changing ownership while a player without a canvas is logged in trips over
// a Foundry bug (Actor#_onUpdate calls canvas.tokens.cycleTokens regardless).
test.use({ canvas: true });

test("an open PC sheet follows the player's ownership changing", async ({
  page,
  joinAs,
}) => {
  const pcId = await createActor(page, { name: "Dr Ellery", type: "pc" });
  const playerId = await createPlayer(page, "Shifting Ownership");
  await giveOwnership(page, pcId, playerId, "OBSERVER");

  const player = await joinAs("Shifting Ownership");
  const sheet = await openSheet(player, `Actor.${pcId}`);
  const name = sheet.getByRole("textbox", { name: "Name" }).first();
  await expect(name).toBeVisible();
  await expect(name).not.toBeEditable();

  // the sheet's React tree isn't re-rendered by Foundry: it follows the
  // actor's ownership itself
  await giveOwnership(page, pcId, playerId, "OWNER");
  await expect(name).toBeEditable();
  // the portrait offers to change the picture, now they own it
  await sheet.getByTestId("image-pickle").click();
  await expect(sheet.getByText("Edit", { exact: true })).toBeVisible();
  await giveOwnership(page, pcId, playerId, "LIMITED");
  await expect(sheet.locator(".tab-strip")).toHaveCount(0);
  await expect(sheet).toContainText("Dr Ellery");
  await giveOwnership(page, pcId, playerId, "OBSERVER");
  await expect(sheet.locator(".tab-strip")).toHaveCount(1);
});

test("an open party sheet follows the player's ownership changing", async ({
  page,
  joinAs,
}) => {
  const partyId = await createActor(page, {
    name: "The Unchanging",
    type: "party",
  });
  const playerId = await createPlayer(page, "Party Promoted");
  await giveOwnership(page, partyId, playerId, "OBSERVER");

  const player = await joinAs("Party Promoted");
  const sheet = await openSheet(player, `Actor.${partyId}`);
  // its name is a compiled input inside another (`AsyncTextInput`), in a
  // sheet which doesn't provide `IsEditableContext`
  const name = sheet.getByRole("textbox").first();
  await expect(name).toHaveValue("The Unchanging");
  await expect(name).not.toBeEditable();

  await giveOwnership(page, partyId, playerId, "OWNER");
  await expect(name).toBeEditable();
  await giveOwnership(page, partyId, playerId, "OBSERVER");
  await expect(name).not.toBeEditable();
});
