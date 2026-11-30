import type {
  AbilityCategory,
  AbilityCategoryInPreset,
} from "@lumphammer/investigator-fvtt-types";

/**
 * Ability categories as we use them: always objects. Presets, older exports
 * and worlds saved before categories had icons have plain strings (names), so
 * every way in goes through here.
 */
export const normalizeAbilityCategories = (
  categories: readonly AbilityCategoryInPreset[],
): AbilityCategory[] =>
  categories.map((category) =>
    typeof category === "string"
      ? { name: category }
      : category.iconPath
        ? { name: category.name, iconPath: category.iconPath }
        : { name: category.name },
  );

const isCategoryLike = (value: unknown): value is AbilityCategoryInPreset =>
  typeof value === "string" ||
  (typeof value === "object" &&
    value !== null &&
    typeof (value as { name?: unknown }).name === "string");

/**
 * A world's stored categories, as objects. Everything we write is validated,
 * but reading must never throw (every sheet reads these), so anything that
 * isn't a category is dropped rather than trusted.
 */
export const readStoredAbilityCategories = (
  stored: unknown,
): AbilityCategory[] =>
  Array.isArray(stored)
    ? normalizeAbilityCategories(stored.filter(isCategoryLike))
    : [];
