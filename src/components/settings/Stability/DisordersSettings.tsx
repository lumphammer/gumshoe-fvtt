import { useContext } from "react";

import { AsyncTextInput } from "../../inputs/AsyncTextInput";
import { InputGrid } from "../../inputs/InputGrid";
import { Toggle } from "../../inputs/Toggle";
import { StateContext } from "../contexts";
import { SettingsGridField } from "../SettingsGridField";
import { SettingsNote } from "../SettingsNote";
import type { Setters } from "../types";
import { NamedTranslate } from "./NamedTranslate";

export const DisordersSettings = ({ setters }: { setters: Setters }) => {
  const { settings } = useContext(StateContext);

  return (
    <>
      <InputGrid>
        <SettingsGridField setting="useDisorders" label="Use disorders?">
          <Toggle
            checked={settings.useDisorders}
            onChange={setters.useDisorders}
          />
        </SettingsGridField>
        {settings.useDisorders && (
          <SettingsGridField setting="disordersName" label="What to call them">
            <AsyncTextInput
              value={settings.disordersName}
              onChange={setters.disordersName}
            />
          </SettingsGridField>
        )}
      </InputGrid>
      {settings.useDisorders && (
        <SettingsNote mode="info">
          <NamedTranslate>DisordersNote</NamedTranslate>
        </SettingsNote>
      )}
    </>
  );
};

DisordersSettings.displayName = "DisordersSettings";
