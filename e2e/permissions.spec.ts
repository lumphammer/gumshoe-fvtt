import {
  createActor,
  createPlayer,
  expect,
  giveOwnership,
  openSheet,
  setSettings,
  test,
} from "./foundry.ts";

// What players can and can't do (and attackPermissions.spec.ts,
// ownershipChanges.spec.ts). Set permissions before a player joins:
// changing them while a player without a canvas is logged in trips over a
// Foundry bug (Actor#_onUpdate calls canvas.tokens.cycleTokens regardless).

test("only the GM can open the system settings", async ({ page, joinAs }) => {
  await createPlayer(page, "Tinkerer");
  const player = await joinAs("Tinkerer");
  for (const [who, expected] of [
    [page, 1],
    [player, 0],
  ] as const) {
    await who.evaluate(async () => {
      await new foundry.applications.settings.SettingsConfig().render({
        force: true,
      });
    });
    const settingsWindow = who.locator("#settings-config");
    await expect(settingsWindow).toBeVisible();
    await expect(
      settingsWindow.locator(
        '[data-key="investigator.investigatorSettingsMenu"]',
      ),
    ).toHaveCount(expected);
  }
});

test("players don't see an NPC's GM notes", async ({ page, joinAs }) => {
  const npcId = await createActor(page, {
    name: "Mysterious Stranger",
    type: "npc",
    system: { gmNotes: "<p>Secretly a ghoul</p>" },
  });
  const playerId = await createPlayer(page, "Snoop");
  // with Observer, they get the full NPC sheet (with Limited, a simple one)
  await giveOwnership(page, npcId, playerId, "OBSERVER");

  const player = await joinAs("Snoop");
  const sheet = await openSheet(player, `Actor.${npcId}`);
  // wait for the tabs, so checking one isn't there means something
  const tabs = sheet.locator(".tab-strip > label");
  await expect(tabs.filter({ hasText: /^Notes$/ })).toBeVisible();
  await expect(tabs).toHaveText(["Abilities", "Combat", "Notes"]);
  await expect(sheet).not.toContainText("Secretly a ghoul");
});

test("an Observer can switch a PC's abilities to edit mode, but not edit them", async ({
  page,
  joinAs,
}) => {
  const pcId = await createActor(page, { name: "Dr Ellery", type: "pc" });
  const playerId = await createPlayer(page, "Onlooker");
  await giveOwnership(page, pcId, playerId, "OBSERVER");

  const player = await joinAs("Onlooker");
  const sheet = await openSheet(player, `Actor.${pcId}`);
  await sheet.getByLabel("Edit mode").click();
  // edit mode shows, with its inputs disabled
  const occupational = sheet.getByRole("switch", { name: /is occupational$/ });
  await expect(occupational.first()).toBeVisible();
  await expect(occupational.first()).toBeDisabled();
});

test("with Limited permission, players see a character's name and picture, not their details", async ({
  page,
  joinAs,
}) => {
  const pcId = await createActor(page, {
    name: "Dr Ellery",
    type: "pc",
    system: { notes: "<p>Afraid of the dark</p>" },
  });
  // give them an occupation of their own
  await page.evaluate(async (id) => {
    const actor = game.actors.get(id)!;
    const occupation = actor.items.find((i) => i.type === "personalDetail")!;
    await occupation.update({ name: "Antiquarian" });
  }, pcId);
  const npcId = await createActor(page, {
    name: "The Caretaker",
    type: "npc",
    system: {
      notes: "<p>Knows more than he says</p>",
      gmNotes: "<p>Secretly a ghoul</p>",
    },
  });
  const playerId = await createPlayer(page, "Neighbour");
  await giveOwnership(page, pcId, playerId, "LIMITED");
  await giveOwnership(page, npcId, playerId, "LIMITED");

  const player = await joinAs("Neighbour");
  const pcSheet = await openSheet(player, `Actor.${pcId}`);
  await expect(pcSheet).toContainText("Dr Ellery");
  await expect(pcSheet).toContainText("Antiquarian");
  // nothing else: no tabs, abilities or notes
  await expect(pcSheet.locator(".tab-strip")).toHaveCount(0);
  await expect(pcSheet).not.toContainText("Athletics");
  await expect(pcSheet).not.toContainText("Afraid of the dark");
  // and the name can't be edited
  await expect(pcSheet.locator("[contenteditable=true]")).toHaveCount(0);

  // NPCs show their (player-facing) notes, but not the GM's
  const npcSheet = await openSheet(player, `Actor.${npcId}`);
  await expect(npcSheet).toContainText("Knows more than he says");
  await expect(npcSheet).not.toContainText("Secretly a ghoul");

  // Foundry's re-render doesn't reach these sheets' React trees: they follow
  // changes made elsewhere themselves
  await page.evaluate(
    async ({ pcId, npcId }) => {
      const pc = game.actors.get(pcId)!;
      await pc.update({ name: "Professor Ellery" });
      await pc.items
        .find((i) => i.type === "personalDetail")!
        .update({ name: "Archivist" });
      await game.actors
        .get(npcId)!
        .update({ system: { notes: "<p>Knows everything</p>" } });
    },
    { pcId, npcId },
  );
  await expect(pcSheet).toContainText("Professor Ellery");
  await expect(pcSheet).toContainText("Archivist");
  await expect(npcSheet).toContainText("Knows everything");
});

test("with Limited permission, players don't see equipment fields hidden from them", async ({
  page,
  joinAs,
}) => {
  await setSettings(page, {
    equipmentCategories: {
      tomes: {
        name: "Tomes",
        fields: {
          // visible by default
          language: { name: "Language", type: "string", default: "" },
          mythos: {
            name: "Mythos Bonus",
            type: "number",
            default: 0,
            visibleToLimited: false,
          },
        },
      },
    },
  });
  const playerId = await createPlayer(page, "Browser");
  const itemId = await page.evaluate(async (playerId) => {
    const item = await Item.create({
      name: "Unaussprechlichen Kulten",
      type: "equipment",
      system: {
        categoryId: "tomes",
        fields: { language: "German", mythos: 3 },
        notes: "<p>Bound in black leather</p>",
      },
      ownership: { [playerId]: CONST.DOCUMENT_OWNERSHIP_LEVELS.LIMITED },
    });
    return item!.id;
  }, playerId);

  const player = await joinAs("Browser");
  const sheet = await openSheet(player, `Item.${itemId}`);
  await expect(sheet).toContainText("Unaussprechlichen Kulten");
  await expect(sheet).toContainText("Tomes");
  await expect(sheet.getByLabel("Language")).toHaveValue("German");
  await expect(sheet.getByLabel("Language")).toBeDisabled();
  await expect(sheet).toContainText("Bound in black leather");
  // the field that isn't marked, and the config, stay hidden
  await expect(sheet).not.toContainText("Mythos Bonus");
  await expect(
    sheet.locator('.window-header [data-action="toggleSheetSettings"]'),
  ).toBeHidden();
  await expect(sheet.locator("[contenteditable=true]")).toHaveCount(0);
});
