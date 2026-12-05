import { expect, test } from "./foundry.ts";
import { pokeEverything, setUpObservedPC } from "./readOnly.ts";

// The Abilities tab of a PC sheet a player can only observe. It has the most
// to poke of any sheet's tab, so it's in a file of its own, to run alongside
// readOnly.spec.ts.

test("a player can't change anything on a PC's Abilities tab they can only observe", async ({
  page,
  joinAs,
  pageErrors,
}) => {
  test.setTimeout(5 * 60_000);
  const { player, actorSheet } = await setUpObservedPC(
    page,
    joinAs,
    "Spectator",
  );
  // the tab it opens on
  await expect(
    actorSheet.locator('.tab-strip > label[aria-selected="true"]'),
  ).toHaveText("Abilities");
  await pokeEverything(player, actorSheet, pageErrors);
});
