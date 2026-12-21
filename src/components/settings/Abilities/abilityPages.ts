import { getTranslated } from "../../../functions/getTranslated";
import type { SettingsPageDef } from "../SettingsMenu";
import {
  abilityOptions,
  generalAbilityCategories,
  investigativeAbilityCategories,
  networkContacts,
  npcAbilityPacks,
  pcAbilityPacks,
  safeHavens,
  zeroRatedAbilities,
} from "./directions";

/**
 * The pages under the abilities settings menu, in menu order.
 */
export const abilityPages: SettingsPageDef[] = [
  {
    direction: investigativeAbilityCategories,
    label: "Investigative ability categories",
    description: "InvestigativeAbilityCategoriesDescription",
    summary: (s) => s.investigativeAbilityCategories.length,
  },
  {
    direction: generalAbilityCategories,
    label: "General ability categories",
    description: "GeneralAbilityCategoriesDescription",
    summary: (s) => s.generalAbilityCategories.length,
  },
  {
    direction: pcAbilityPacks,
    label: "PC Ability compendiums",
    description: "PcAbilityCompendiumsDescription",
    summary: (s) => s.newPCPacks.length,
  },
  {
    direction: npcAbilityPacks,
    label: "NPC Ability compendiums",
    description: "NpcAbilityCompendiumsDescription",
    summary: (s) => s.newNPCPacks.length,
  },
  {
    direction: abilityOptions,
    label: "Ability options",
    description: "AbilityOptionsDescription",
  },
  {
    direction: zeroRatedAbilities,
    label: "Zero-rated General abilities",
    description: "ZeroRatedAbilitiesDescription",
  },
  {
    direction: safeHavens,
    label: "Safe havens",
    description: "SafeHavensDescription",
    summary: (s) =>
      s.havenRefreshCount > 0 ? s.havenRefreshCount : getTranslated("Off"),
  },
  {
    direction: networkContacts,
    label: "Network contacts",
    description: "NetworkContactsDescription",
    summary: (s) => getTranslated(s.useNetworkContacts ? "On" : "Off"),
  },
];
