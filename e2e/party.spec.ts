import {
  createActor,
  expect,
  openSheet,
  reloadGame,
  test,
  updateAbility,
} from "./foundry.ts";

test("dragging investigators onto a party sheet adds them up", async ({
  page,
}) => {
  const partyId = await createActor(page, { name: "The Party", type: "party" });
  const aliceId = await createActor(page, { name: "Alice", type: "pc" });
  const bobId = await createActor(page, { name: "Bob", type: "pc" });
  await updateAbility(page, aliceId, "Athletics", { rating: 2, pool: 2 });
  await updateAbility(page, bobId, "Athletics", { rating: 3, pool: 3 });

  const partySheet = await openSheet(page, `Actor.${partyId}`);
  await page.evaluate(() => {
    ui.sidebar.changeTab("actors", "primary");
  });
  const added: string[] = [];
  for (const id of [aliceId, bobId]) {
    added.push(id);
    // one at a time, and again if it didn't take: a drop re-renders the
    // sidebar, which can replace the next actor's entry while it's being
    // dragged. (Adding someone twice keeps one.)
    await expect(async () => {
      await page
        .locator(`#actors [data-entry-id="${id}"]`)
        .dragTo(partySheet.locator(".window-content"));
      await expect
        .poll(
          () =>
            page.evaluate(
              (id) => game.actors.get(id)!.system.actorIds as string[],
              partyId,
            ),
          { timeout: 2000 },
        )
        .toEqual(added);
    }).toPass();
  }
  await expect(partySheet).toContainText("Alice");
  await expect(partySheet).toContainText("Bob");
  // Athletics: 2, 3, and a total of 5
  await expect(partySheet).toContainText(/Athletics\s*2\s*3\s*5/);

  await partySheet.getByRole("button", { name: "REMOVE" }).first().click();
  await expect
    .poll(() =>
      page.evaluate(
        (id) => game.actors.get(id)!.system.actorIds as string[],
        partyId,
      ),
    )
    .toEqual([bobId]);
});

test("adding two members at once keeps both", async ({ page }) => {
  const partyId = await createActor(page, {
    name: "Busy Party",
    type: "party",
  });
  const carolId = await createActor(page, { name: "Carol", type: "pc" });
  const daveId = await createActor(page, { name: "Dave", type: "pc" });
  await page.evaluate(
    async ({ partyId, carolId, daveId }) => {
      const party = game.actors.get(partyId)! as unknown as {
        system: { addActorIds: (ids: string[]) => Promise<unknown> };
      };
      // like two quick drops
      await Promise.all([
        party.system.addActorIds([carolId]),
        party.system.addActorIds([daveId]),
      ]);
    },
    { partyId, carolId, daveId },
  );
  expect(
    await page.evaluate(
      (id) => game.actors.get(id)!.system.actorIds as string[],
      partyId,
    ),
  ).toEqual([carolId, daveId]);
});

test("deleting a member removes it from the party, sheet closed", async ({
  page,
}) => {
  const partyId = await createActor(page, {
    name: "Lost Party",
    type: "party",
  });
  const erinId = await createActor(page, { name: "Erin", type: "pc" });
  const frankId = await createActor(page, { name: "Frank", type: "pc" });
  await page.evaluate(
    async ({ partyId, erinId, frankId }) => {
      const party = game.actors.get(partyId)! as unknown as {
        system: { addActorIds: (ids: string[]) => Promise<unknown> };
      };
      await party.system.addActorIds([erinId, frankId]);
      await game.actors.get(erinId)!.delete();
    },
    { partyId, erinId, frankId },
  );
  await expect
    .poll(() =>
      page.evaluate(
        (id) => game.actors.get(id)!.system.actorIds as string[],
        partyId,
      ),
    )
    .toEqual([frankId]);
});

test("loading the world removes members that no longer exist", async ({
  page,
}) => {
  const partyId = await createActor(page, {
    name: "Haunted Party",
    type: "party",
  });
  const ginaId = await createActor(page, { name: "Gina", type: "pc" });
  // as if the member had been deleted while no GM was around
  await page.evaluate(
    async ({ partyId, ginaId }) => {
      await game.actors
        .get(partyId)!
        .update({ system: { actorIds: [ginaId, "missingActor0000"] } });
    },
    { partyId, ginaId },
  );
  await reloadGame(page);
  await expect
    .poll(() =>
      page.evaluate(
        (id) => game.actors.get(id)!.system.actorIds as string[],
        partyId,
      ),
    )
    .toEqual([ginaId]);
});

test("an open party sheet follows its members, changed elsewhere", async ({
  page,
}) => {
  const partyId = await createActor(page, {
    name: "Watched Party",
    type: "party",
  });
  const ivyId = await createActor(page, { name: "Ivy", type: "pc" });
  const jackId = await createActor(page, { name: "Jack", type: "pc" });
  await updateAbility(page, ivyId, "Athletics", { rating: 2, pool: 2 });
  await updateAbility(page, jackId, "Athletics", { rating: 3, pool: 3 });
  await page.evaluate(
    async ({ partyId, ivyId }) => {
      const party = game.actors.get(partyId)! as unknown as {
        system: { addActorIds: (ids: string[]) => Promise<unknown> };
      };
      await party.system.addActorIds([ivyId]);
    },
    { partyId, ivyId },
  );
  const partySheet = await openSheet(page, `Actor.${partyId}`);
  await expect(partySheet).toContainText(/Athletics\s*2\s*2/);

  // a member's ability, and name
  await updateAbility(page, ivyId, "Athletics", { rating: 4 });
  await expect(partySheet).toContainText(/Athletics\s*4\s*4/);
  await page.evaluate(async (id) => {
    await game.actors.get(id)!.update({ name: "Ivy Renamed" });
  }, ivyId);
  await expect(partySheet).toContainText("Ivy Renamed");

  // a new member
  await page.evaluate(
    async ({ partyId, jackId }) => {
      const party = game.actors.get(partyId)! as unknown as {
        system: { addActorIds: (ids: string[]) => Promise<unknown> };
      };
      await party.system.addActorIds([jackId]);
    },
    { partyId, jackId },
  );
  await expect(partySheet).toContainText(/Athletics\s*4\s*3\s*7/);

  // the party's own name
  await page.evaluate(async (id) => {
    await game.actors.get(id)!.update({ name: "Renamed Party" });
  }, partyId);
  await expect(partySheet.getByRole("textbox").first()).toHaveValue(
    "Renamed Party",
  );

  // a member deleted
  await page.evaluate(async (id) => {
    await game.actors.get(id)!.delete();
  }, ivyId);
  await expect(partySheet).not.toContainText("Ivy Renamed");
  await expect(partySheet).toContainText(/Athletics\s*3\s*3/);
});

test("a party sheet offers to add an ability a member hasn't got", async ({
  page,
}) => {
  const partyId = await createActor(page, {
    name: "Lacking Party",
    type: "party",
  });
  const kimId = await createActor(page, { name: "Kim", type: "pc" });
  await page.evaluate(
    async ({ partyId, kimId }) => {
      const kim = game.actors.get(kimId)!;
      const athletics = kim.items.find((item) => item.name === "Athletics");
      await athletics?.delete();
      const party = game.actors.get(partyId)! as unknown as {
        system: { addActorIds: (ids: string[]) => Promise<unknown> };
      };
      await party.system.addActorIds([kimId]);
    },
    { partyId, kimId },
  );
  const partySheet = await openSheet(page, `Actor.${partyId}`);
  await expect(partySheet).toContainText(/Athletics\s*–\s*0/);

  await partySheet.getByText("–", { exact: true }).first().click();
  await page.getByRole("button", { name: "Yes please!" }).click();
  // Kim gets one (and its sheet opens), and the sheet shows it
  await expect
    .poll(() =>
      page.evaluate(
        (id) =>
          game.actors.get(id)!.items.some((item) => item.name === "Athletics"),
        kimId,
      ),
    )
    .toBe(true);
  await expect(partySheet).toContainText(/Athletics\s*0\s*0/);
});
