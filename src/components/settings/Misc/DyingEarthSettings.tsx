import { useContext } from "react";

import { InputGrid } from "../../inputs/InputGrid";

import { Toggle } from "../../inputs/Toggle";
import { StateContext } from "../contexts";
import { SettingsGridField } from "../SettingsGridField";
import { SettingsStringList } from "../SettingsStringList";
import type { Setters } from "../types";

export const DyingEarthSettings = ({ setters }: { setters: Setters }) => {
  const { settings } = useContext(StateContext);
  return (
    <InputGrid>
      <SettingsGridField
        setting="useMwStyleAbilities"
        label="Use Moribund World-style abilities"
      >
        <Toggle
          checked={settings.useMwStyleAbilities}
          onChange={setters.useMwStyleAbilities}
        />
      </SettingsGridField>
      <SettingsGridField
        setting="mwUseAlternativeItemTypes"
        label="Use alternative item types"
      >
        <Toggle
          checked={settings.mwUseAlternativeItemTypes}
          onChange={setters.mwUseAlternativeItemTypes}
        />
      </SettingsGridField>
      <SettingsGridField
        setting="mwHiddenShortNotes"
        label="Hidden short notes fields"
      >
        <SettingsStringList
          value={settings.mwHiddenShortNotes}
          onChange={setters.mwHiddenShortNotes}
          sortable={false}
          emptyMessage="No fields are hidden."
        />
      </SettingsGridField>
      <SettingsGridField setting="useMwInjuryStatus" label="Use injury status">
        <Toggle
          checked={settings.useMwInjuryStatus}
          onChange={setters.useMwInjuryStatus}
        />
      </SettingsGridField>
    </InputGrid>
  );
};

DyingEarthSettings.displayName = "DyingEarthSettings";
