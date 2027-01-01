import { useContext } from "react";

import { Translate } from "../../Translate";
import { SlideInNestedPanelRoute } from "../../nestedPanels/SlideInNestedPanelRoute";
import { StateContext } from "../contexts";
import { SettingBadge } from "../SettingStatusBadge";
import { SettingsNote } from "../SettingsNote";
import type { Setters } from "../types";
import { InputGrid } from "../../inputs/InputGrid";
import { SettingsGridField } from "../SettingsGridField";
import { AbilityCategoriesSettings } from "./AbilityCategoriesSettings";
import { AbilityLayoutSelect } from "./AbilityLayoutSelect";
import { AbilityOptionsSettings } from "./AbilityOptionsSettings";
import { AbilityPacksSettings } from "./AbilityPacksSettings";
import { NetworkContactsSettings } from "./NetworkContactsSettings";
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
import { SafeHavenSettings } from "./SafeHavenSettings";
import { ZeroRatedSettings } from "./ZeroRatedSettings";

/**
 * Routes below the abilities settings menu. These are mounted alongside the
 * abilities settings panel rather than inside it, so they slide in over the
 * whole settings area.
 */
export const AbilitySettingsRoutes = ({ setters }: { setters: Setters }) => {
  const { settings } = useContext(StateContext);

  return (
    <>
      <SlideInNestedPanelRoute
        direction={investigativeAbilityCategories}
        margin="0em"
      >
        <InputGrid>
          <SettingsGridField
            setting="investigativeAbilityLayout"
            label="Show investigative abilities as"
          >
            <AbilityLayoutSelect
              value={settings.investigativeAbilityLayout}
              onChange={setters.investigativeAbilityLayout}
            />
          </SettingsGridField>
        </InputGrid>
        <SettingsNote>
          <Translate>AbilityCategoriesNote</Translate>{" "}
          <SettingBadge setting="investigativeAbilityCategories" />
        </SettingsNote>
        <AbilityCategoriesSettings
          which="investigativeAbilityCategories"
          value={settings.investigativeAbilityCategories}
          onChange={setters.investigativeAbilityCategories}
        />
      </SlideInNestedPanelRoute>
      <SlideInNestedPanelRoute
        direction={generalAbilityCategories}
        margin="0em"
      >
        <InputGrid>
          <SettingsGridField
            setting="generalAbilityLayout"
            label="Show general abilities as"
          >
            <AbilityLayoutSelect
              value={settings.generalAbilityLayout}
              onChange={setters.generalAbilityLayout}
            />
          </SettingsGridField>
        </InputGrid>
        <SettingsNote>
          <Translate>AbilityCategoriesNote</Translate>{" "}
          <SettingBadge setting="generalAbilityCategories" />
        </SettingsNote>
        <AbilityCategoriesSettings
          which="generalAbilityCategories"
          value={settings.generalAbilityCategories}
          onChange={setters.generalAbilityCategories}
        />
      </SlideInNestedPanelRoute>
      <SlideInNestedPanelRoute direction={pcAbilityPacks} margin="0em">
        <AbilityPacksSettings which="newPCPacks" setters={setters} />
      </SlideInNestedPanelRoute>
      <SlideInNestedPanelRoute direction={npcAbilityPacks} margin="0em">
        <AbilityPacksSettings which="newNPCPacks" setters={setters} />
      </SlideInNestedPanelRoute>
      <SlideInNestedPanelRoute direction={abilityOptions} margin="0em">
        <AbilityOptionsSettings setters={setters} />
      </SlideInNestedPanelRoute>
      <SlideInNestedPanelRoute direction={zeroRatedAbilities} margin="0em">
        <ZeroRatedSettings />
      </SlideInNestedPanelRoute>
      <SlideInNestedPanelRoute direction={safeHavens} margin="0em">
        <SafeHavenSettings setters={setters} />
      </SlideInNestedPanelRoute>
      <SlideInNestedPanelRoute direction={networkContacts} margin="0em">
        <NetworkContactsSettings setters={setters} />
      </SlideInNestedPanelRoute>
    </>
  );
};

AbilitySettingsRoutes.displayName = "AbilitySettingsRoutes";
