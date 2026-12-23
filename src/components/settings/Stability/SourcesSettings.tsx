import { useContext } from "react";

import { AsyncNumberInput } from "../../inputs/AsyncNumberInput";
import { AsyncTextInput } from "../../inputs/AsyncTextInput";
import { InputGrid } from "../../inputs/InputGrid";
import { Toggle } from "../../inputs/Toggle";
import { StateContext } from "../contexts";
import { SettingsGridField } from "../SettingsGridField";
import { SettingsNote } from "../SettingsNote";
import type { Setters } from "../types";
import { NamedTranslate } from "./NamedTranslate";

export const SourcesSettings = ({ setters }: { setters: Setters }) => {
  const { settings } = useContext(StateContext);

  return (
    <>
      <InputGrid>
        <SettingsGridField label="Use Sources of Stability?">
          <Toggle
            checked={settings.useSourcesOfStability}
            onChange={setters.useSourcesOfStability}
          />
        </SettingsGridField>
        {settings.useSourcesOfStability && (
          <SettingsGridField
            label={<NamedTranslate>StabilityPerSource</NamedTranslate>}
          >
            <AsyncNumberInput
              min={0}
              value={settings.stabilityPerSource}
              onChange={setters.stabilityPerSource}
            />
          </SettingsGridField>
        )}
      </InputGrid>
      {settings.useSourcesOfStability && (
        <>
          <SettingsNote>
            <NamedTranslate>SourcesNote</NamedTranslate>
          </SettingsNote>
          <InputGrid>
            <SettingsGridField
              label={<NamedTranslate>UseSourceTests</NamedTranslate>}
            >
              <Toggle
                checked={settings.useSourceTests}
                onChange={setters.useSourceTests}
              />
            </SettingsGridField>
            {settings.useSourceTests && (
              <SettingsGridField label="Category spent on the test">
                <AsyncTextInput
                  value={settings.sourceTestSpendCategory}
                  onChange={setters.sourceTestSpendCategory}
                />
              </SettingsGridField>
            )}
          </InputGrid>
          {settings.useSourceTests && (
            <SettingsNote>
              <NamedTranslate>SourceTestsNote</NamedTranslate>
            </SettingsNote>
          )}
        </>
      )}
    </>
  );
};

SourcesSettings.displayName = "SourcesSettings";
