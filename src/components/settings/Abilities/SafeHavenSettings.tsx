import { useContext } from "react";

import { AsyncNumberInput } from "../../inputs/AsyncNumberInput";
import { InputGrid } from "../../inputs/InputGrid";
import { Translate } from "../../Translate";
import { StateContext } from "../contexts";
import { SettingsGridField } from "../SettingsGridField";
import { SettingsNote } from "../SettingsNote";
import { SettingsStringList } from "../SettingsStringList";
import type { Setters } from "../types";

/** Refreshing a few General abilities in a safe haven, once a session */
export const SafeHavenSettings = ({ setters }: { setters: Setters }) => {
  const { settings } = useContext(StateContext);

  return (
    <>
      <SettingsNote mode="info">
        <Translate>SafeHavensNote</Translate>
      </SettingsNote>
      <InputGrid>
        <SettingsGridField
          setting="havenRefreshCount"
          label="How many General abilities can be refreshed?"
        >
          <AsyncNumberInput
            min={0}
            value={settings.havenRefreshCount}
            onChange={setters.havenRefreshCount}
          />
        </SettingsGridField>
        {settings.havenRefreshCount > 0 && (
          <SettingsGridField
            setting="havenExcludedAbilities"
            label="Except for"
          >
            <SettingsStringList
              value={settings.havenExcludedAbilities}
              onChange={setters.havenExcludedAbilities}
              sortable={false}
              addLabel="Add ability"
              emptyMessage="No abilities yet."
            />
          </SettingsGridField>
        )}
      </InputGrid>
    </>
  );
};

SafeHavenSettings.displayName = "SafeHavenSettings";
