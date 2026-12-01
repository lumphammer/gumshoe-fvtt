// A character's abilities, laid out for their sheet: worked out from a plain
// view of their items (a snapshot, or the live actor's items) and the
// settings to go by, so converted sheets can use them on snapshots (see
// docs/immutable-data.md) and the character model on itself.

import type {
  AbilityCategory,
  AbilityLayout,
} from "@lumphammer/investigator-fvtt-types";

import * as c from "../../constants";
import type { SettingsView } from "../../settings/settingsView";
import { sortEntitiesByName } from "../../functions/utilities";
import { liveSettings } from "../../settings/settingsView";
import { getPushPoolWarningKeys } from "./getPushPoolWarningKeys";
import type { OfType } from "../snapshots/snapshotTypes";
import type { ItemView } from "./pcDerived";
import { canUseAbility, isZeroRated } from "../zeroRated/rules";
import { getTraumaTypesFrom } from "../stability/settings";

export type CategorizedAbilities<T> = {
  investigativeAbilities: Record<string, T[]>;
  generalAbilities: Record<string, T[]>;
};

/**
 * Is this ability hidden on the sheet in play mode? An investigative ability
 * is if it's zero-rated and says so; a general ability, if it's zero-rated and
 * can't be tested. Stability stays while there are trauma tests, which are
 * imposed rather than chosen, so the rules don't stop them (and its sheet is
 * where they're made).
 */
function isHiddenWhenZeroRated(item: ItemView, s: SettingsView): boolean {
  if (item.type === c.investigativeAbility) {
    return (
      item.system.hideIfZeroRated === true &&
      isZeroRated(item.system.rating ?? 0)
    );
  }
  if (item.type === c.generalAbility) {
    if (item.name === s.stabilityAbility && getTraumaTypesFrom(s).length > 0) {
      return false;
    }
    return !canUseAbility(
      {
        rating: item.system.rating ?? 0,
        zeroRated: item.system.zeroRated,
      },
      "test",
      s,
    );
  }
  return false;
}

/**
 * A character's abilities by category: every category from the settings (even
 * when empty), then any others the abilities have. Each category's abilities
 * are left in the actor's order: `getAbilityRowsIn` sorts them by name for the
 * sheet.
 */
export function getCategorizedAbilitiesIn<T extends ItemView>(
  items: readonly T[],
  {
    hideZeroRated,
    hidePushPool,
  }: { hideZeroRated: boolean; hidePushPool: boolean },
  s: SettingsView = liveSettings,
): CategorizedAbilities<T> {
  const investigativeAbilities: Record<string, T[]> = Object.fromEntries(
    s.investigativeAbilityCategories.map(({ name }) => [name, []]),
  );
  const generalAbilities: Record<string, T[]> = Object.fromEntries(
    s.generalAbilityCategories.map(({ name }) => [name, []]),
  );
  for (const item of items) {
    const isInvestigative = item.type === c.investigativeAbility;
    if (!isInvestigative && item.type !== c.generalAbility) {
      continue;
    }
    const system = item.system;
    if (hideZeroRated && isHiddenWhenZeroRated(item, s)) {
      continue;
    }
    if (
      item.type === c.generalAbility &&
      hidePushPool &&
      item.system.isPushPool
    ) {
      continue;
    }
    const categories = isInvestigative
      ? investigativeAbilities
      : generalAbilities;
    const cat = system.categoryId || "Uncategorised";
    (categories[cat] ??= []).push(item);
  }
  return { investigativeAbilities, generalAbilities };
}

/** The general ability which is the character's push pool, if any */
export function getPushPoolIn<T extends ItemView>(
  items: readonly T[],
): OfType<T, typeof c.generalAbility> | undefined {
  return items.find(
    (item) => item.type === c.generalAbility && item.system.isPushPool,
  ) as OfType<T, typeof c.generalAbility> | undefined;
}

/** What's wrong with how push pools are set up, as translation keys */
export function getPushPoolWarningKeysIn(items: readonly ItemView[]): string[] {
  const pools = items.filter(
    (item) => item.type === c.generalAbility && item.system.isPushPool,
  );
  const quickShock = items.filter(
    (item) => item.type === c.investigativeAbility && item.system.isQuickShock,
  );
  return getPushPoolWarningKeys(pools.length, quickShock.length);
}

const isAbility = (item: ItemView) =>
  item.type === c.generalAbility || item.type === c.investigativeAbility;

const isPushPool = (item: ItemView) =>
  item.type === c.generalAbility && Boolean(item.system.isPushPool);

/** The abilities with pool trackers: the push pool, then by name */
export function getTrackerAbilitiesIn<T extends ItemView>(
  items: readonly T[],
): T[] {
  return items
    .filter((item) => isAbility(item) && Boolean(item.system.showTracker))
    .toSorted(
      (a, b) =>
        Number(isPushPool(b)) - Number(isPushPool(a)) ||
        a.name.localeCompare(b.name),
    );
}

/** A row of a character's abilities: which ability, and which kind of row */
export type AbilityRow = { id: string; isQuickShock: boolean };

const toAbilityRow = (item: ItemView): AbilityRow => ({
  id: item._id ?? "",
  isQuickShock:
    item.type === c.investigativeAbility && Boolean(item.system.isQuickShock),
});

/** Each category's abilities, by name, as the rows need them */
export function getAbilityRowsIn(
  abilities: Readonly<Record<string, readonly ItemView[]>>,
): Record<string, AbilityRow[]> {
  return Object.fromEntries(
    Object.entries(abilities).map(([cat, items]) => [
      cat,
      sortEntitiesByName(items).map(toAbilityRow),
    ]),
  );
}

/** A row in a list of all of a character's abilities: with its category */
export type AbilityListRow = AbilityRow & {
  /** its category, with the category's icon if the settings give it one */
  category: AbilityCategory;
};

/**
 * All the categories' abilities in one list, by name, each with its category
 * (and that category's icon, from `categories`).
 */
export function getAbilityListIn(
  abilities: Readonly<Record<string, readonly ItemView[]>>,
  categories: readonly AbilityCategory[],
): AbilityListRow[] {
  const iconPaths = new Map(categories.map((cat) => [cat.name, cat.iconPath]));
  const entries = Object.entries(abilities).flatMap(([categoryName, items]) =>
    items.map((item) => ({ name: item.name, item, categoryName })),
  );
  return sortEntitiesByName(entries).map(({ item, categoryName }) => {
    const iconPath = iconPaths.get(categoryName);
    return {
      ...toAbilityRow(item),
      category: iconPath
        ? { name: categoryName, iconPath }
        : { name: categoryName },
    };
  });
}

/** How a kind of ability is laid out on a sheet, from the settings */
export type AbilityRowsLayout =
  | { kind: "grouped"; groups: Record<string, AbilityRow[]> }
  | {
      kind: "list";
      rows: AbilityListRow[];
      /**
       * whether the rows show their categories' icons: not when none of them
       * has one, so there's no empty strip of space for them
       */
      showIcons: boolean;
      /** the categories with icons, to explain them (none if no icons show) */
      legend: AbilityCategory[];
    };

/** A kind of ability's rows, grouped or listed as `layout` says */
export function getAbilityRowsLayoutIn(
  abilities: Readonly<Record<string, readonly ItemView[]>>,
  layout: AbilityLayout,
  categories: readonly AbilityCategory[],
): AbilityRowsLayout {
  // (anything but "list" is grouped, as it was before there was a choice)
  if (layout !== "list") {
    return { kind: "grouped", groups: getAbilityRowsIn(abilities) };
  }
  const rows = getAbilityListIn(abilities, categories);
  const showIcons = rows.some((row) => row.category.iconPath);
  return {
    kind: "list",
    rows,
    showIcons,
    legend: showIcons ? categories.filter((cat) => cat.iconPath) : [],
  };
}

/** The ratings of all these abilities, added up */
export function sumRatingsIn(
  abilities: Readonly<Record<string, readonly ItemView[]>>,
): number {
  return Object.values(abilities)
    .flat()
    .reduce(
      (total, item) =>
        total + (isAbility(item) ? (item.system.rating ?? 0) : 0),
      0,
    );
}

/** Whether there are investigative abilities other than quick-shock ones */
export function hasRegularInvestigativeAbilitiesIn(
  items: readonly ItemView[],
): boolean {
  return items.some(
    (item) => item.type === c.investigativeAbility && !item.system.isQuickShock,
  );
}
