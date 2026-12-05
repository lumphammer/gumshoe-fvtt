import {
  createActor,
  createOwnedItem,
  createPlayer,
  giveOwnership,
  openSheet,
  test,
  visitEveryTab,
} from "./foundry.ts";
import { pokeEverything, setUpObservedPC } from "./readOnly.ts";

// Players can't change anything on a sheet they can only observe. (A PC's
// Abilities tab is in readOnlyAbilities.spec.ts.)

test("a player can't change anything on the rest of a PC sheet they can only observe, or its items", async ({
  page,
  joinAs,
  pageErrors,
}) => {
  test.setTimeout(5 * 60_000);
  const { pcId, itemIds, player, actorSheet } = await setUpObservedPC(
    page,
    joinAs,
    "Watcher",
  );
  await visitEveryTab(
    actorSheet,
    () => pokeEverything(player, actorSheet, pageErrors),
    { skipOpeningTab: true },
  );
  for (const itemId of itemIds) {
    const itemSheet = await openSheet(player, `Actor.${pcId}.Item.${itemId}`);
    await visitEveryTab(itemSheet, () =>
      pokeEverything(player, itemSheet, pageErrors),
    );
  }
});

test("a player can't change anything on an NPC sheet they can only observe", async ({
  page,
  joinAs,
  pageErrors,
}) => {
  test.setTimeout(5 * 60_000);
  const npcId = await createActor(page, { name: "Observed NPC", type: "npc" });
  const weaponId = await createOwnedItem(page, npcId, {
    name: "A weapon",
    type: "weapon",
  });
  const playerId = await createPlayer(page, "Bystander");
  // Observer gets the full NPC sheet; Limited gets a simple one
  await giveOwnership(page, npcId, playerId, "OBSERVER");

  const player = await joinAs("Bystander");
  const actorSheet = await openSheet(player, `Actor.${npcId}`);
  await visitEveryTab(actorSheet, () =>
    pokeEverything(player, actorSheet, pageErrors),
  );
  const itemSheet = await openSheet(player, `Actor.${npcId}.Item.${weaponId}`);
  await visitEveryTab(itemSheet, () =>
    pokeEverything(player, itemSheet, pageErrors),
  );
});
