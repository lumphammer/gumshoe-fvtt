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
