import type { Page } from "@playwright/test";

import { knife } from "./fight.ts";
import {
  abilityRow,
  createActor,
  createOwnedItem,
  expect,
  forceDice,
  lastChatMessage,
  openSheet,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";

// Using a General ability with a rating of 0: the world's rules for tests and
// for attacks (GUMSHOE's "forgiving" and "unforgiving" modes, and what's in
// between), and an ability's own.

const forgiving = {
  needsRating: false,
  difficultyModifier: 0,
  oneIsDamagingFailure: false,
  damageModifier: 0,
};

async function openAbilitySheet(page: Page, actorId: string, name: string) {
  const id = await page.evaluate(
    ({ actorId, name }) => game.actors.get(actorId)!.items.getName(name)!.id,
    { actorId, name },
  );
  return openSheet(page, `Actor.${actorId}.Item.${id}`);
}

test("a zero-rated ability which needs a rating is hidden, and can't be tested", async ({
  page,
}) => {
  await setSettings(page, {
    zeroRatedTests: { ...forgiving, needsRating: true },
  });
  const actorId = await createActor(page, { name: "Novice", type: "pc" });
  await updateAbility(page, actorId, "Driving", { rating: 0, pool: 0 });
  await updateAbility(page, actorId, "Athletics", { rating: 2, pool: 0 });

  const sheet = await openSheet(page, `Actor.${actorId}`);
  // a rating with an empty pool can still be tested
  await expect(abilityRow(sheet, "Athletics")).toBeVisible();
  await expect(abilityRow(sheet, "Driving")).toHaveCount(0);

  const driving = await openAbilitySheet(page, actorId, "Driving");
  const testButton = driving.getByRole("button", { name: "Test", exact: true });
  await expect(testButton).toBeDisabled();
  await expect(driving.getByTestId("needs-a-rating")).toHaveText(
    "Driving can't be tested without a rating.",
  );

  // under the forgiving rule, anyone can try
  await setSettings(page, { zeroRatedTests: forgiving });
  await expect(testButton).toBeEnabled();
  await expect(driving.getByTestId("needs-a-rating")).toHaveCount(0);
  await expect(abilityRow(sheet, "Driving")).toBeVisible();
});

test("a zero-rated test takes the world's Difficulty modifier, and a 1 fails", async ({
  page,
}) => {
  await setSettings(page, {
    zeroRatedTests: {
      ...forgiving,
      difficultyModifier: 2,
      oneIsDamagingFailure: true,
    },
  });
  const actorId = await createActor(page, { name: "Dabbler", type: "pc" });
  await updateAbility(page, actorId, "Driving", { rating: 0, pool: 0 });

  const driving = await openAbilitySheet(page, actorId, "Driving");
  await expect(driving.getByTestId("zero-rated-warning")).toHaveText(
    "Zero-rated: Difficulty +2, a roll of 1 is a damaging failure",
  );

  await forceDice(page, 1);
  await driving.getByRole("button", { name: "Test", exact: true }).click();
  const card = lastChatMessage(page);
  await expect(card.getByTestId("difficulty-modifier")).toHaveText(
    "Zero-rated +2",
  );
  await expect(card.getByTestId("test-outcome")).toHaveText("Failed 1");
  await expect(card.getByTestId("damaging-failure")).toBeVisible();

  // once it has a rating, none of that applies
  await updateAbility(page, actorId, "Driving", { rating: 1, pool: 1 });
  await expect(driving.getByTestId("zero-rated-warning")).toHaveCount(0);
});

test("an ability's own rules for zero ratings beat the world's", async ({
  page,
}) => {
  await setSettings(page, {
    zeroRatedTests: { ...forgiving, needsRating: true },
  });
  const actorId = await createActor(page, { name: "Natural", type: "pc" });
  await updateAbility(page, actorId, "Driving", {
    rating: 0,
    pool: 0,
    zeroRated: { useWorldRules: false, needsRating: false },
  });

  const sheet = await openSheet(page, `Actor.${actorId}`);
  await expect(abilityRow(sheet, "Driving")).toBeVisible();
  const driving = await openAbilitySheet(page, actorId, "Driving");
  await expect(
    driving.getByRole("button", { name: "Test", exact: true }),
  ).toBeEnabled();

  // and back to the world's
  await updateAbility(page, actorId, "Driving", {
    zeroRated: { useWorldRules: true },
  });
  await expect(abilityRow(sheet, "Driving")).toHaveCount(0);
});

test("anyone can fight badly: a zero-rated attack's penalties", async ({
  page,
}) => {
  await setSettings(page, {
    zeroRatedTests: { ...forgiving, needsRating: true },
    zeroRatedAttacks: {
      ...forgiving,
      difficultyModifier: 1,
      damageModifier: -2,
    },
  });
  const pcId = await createActor(page, {
    name: "Flailer",
    type: "pc",
    system: { initiativeAbility: "Scuffling" },
  });
  await updateAbility(page, pcId, "Scuffling", { rating: 0, pool: 0 });
  const knifeId = await createOwnedItem(page, pcId, {
    name: "Knife",
    type: "weapon",
    system: knife,
  });

  const sheet = await openSheet(page, `Actor.${pcId}.Item.${knifeId}`);
  await expect(sheet.getByTestId("zero-rated-warning")).toHaveText(
    "Zero-rated: Hit Threshold +1, damage -2",
  );
  await forceDice(page, 6);
  await sheet.getByRole("button", { name: "Attack with Knife" }).click();

  const card = lastChatMessage(page);
  await expect(card.getByTestId("zero-rated-hit-threshold")).toHaveText(
    "Zero-rated: Hit Threshold +1",
  );
  // 6 + damage 0 + range 0 - 2
  await expect(card).toContainText(/Damage: .* =4/);
});

test("an attack with a zero-rated ability can need a rating too", async ({
  page,
}) => {
  await setSettings(page, {
    zeroRatedAttacks: { ...forgiving, needsRating: true },
  });
  const pcId = await createActor(page, {
    name: "Pacifist",
    type: "pc",
    system: { initiativeAbility: "Scuffling" },
  });
  await updateAbility(page, pcId, "Scuffling", { rating: 0, pool: 0 });
  const knifeId = await createOwnedItem(page, pcId, {
    name: "Knife",
    type: "weapon",
    system: knife,
  });

  const sheet = await openSheet(page, `Actor.${pcId}.Item.${knifeId}`);
  const attackButton = sheet.getByRole("button", { name: "Attack with Knife" });
  await expect(attackButton).toBeDisabled();
  await expect(
    sheet.getByText("You can't attack with Scuffling without a rating."),
  ).toBeVisible();

  await updateAbility(page, pcId, "Scuffling", { rating: 1, pool: 1 });
  await expect(attackButton).toBeEnabled();
});

test("an ability's config shows its own zero-rated rules once it stops using the world's", async ({
  page,
}) => {
  await setSettings(page, { zeroRatedTests: forgiving });
  const actorId = await createActor(page, { name: "Settler", type: "pc" });
  const driving = await openAbilitySheet(page, actorId, "Driving");
  await driving
    .locator('.window-header [data-action="toggleSheetSettings"]')
    .click();
  const useWorld = driving.getByLabel("Use the world's rules when zero-rated?");
  await expect(useWorld).toBeChecked();
  await expect(driving.getByLabel("Needs a rating to use?")).toHaveCount(0);
  await useWorld.click();
  await expect(driving.getByLabel("Needs a rating to use?")).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        (actorId) =>
          (
            game.actors.get(actorId)!.items.getName("Driving")!
              .system as unknown as { zeroRated: { useWorldRules: boolean } }
          ).zeroRated.useWorldRules,
        actorId,
      ),
    )
    .toBe(false);
});
