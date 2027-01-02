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
        <SettingsGridField
          setting="useSourcesOfStability"
          label="Use Sources of Stability?"
        >
          <Toggle
            checked={settings.useSourcesOfStability}
            onChange={setters.useSourcesOfStability}
          />
        </SettingsGridField>
        {settings.useSourcesOfStability && (
          <SettingsGridField
            setting="stabilityPerSource"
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
          <SettingsNote mode="info">
            <NamedTranslate>SourcesNote</NamedTranslate>
          </SettingsNote>
          <InputGrid>
            <SettingsGridField
              setting="useSourceTests"
              label={<NamedTranslate>UseSourceTests</NamedTranslate>}
            >
              <Toggle
                checked={settings.useSourceTests}
                onChange={setters.useSourceTests}
              />
            </SettingsGridField>
            {settings.useSourceTests && (
              <SettingsGridField
                setting="sourceTestSpendCategory"
                label="Category spent on the test"
              >
                <AsyncTextInput
                  value={settings.sourceTestSpendCategory}
                  onChange={setters.sourceTestSpendCategory}
                />
              </SettingsGridField>
            )}
          </InputGrid>
          {settings.useSourceTests && (
            <SettingsNote mode="info">
              <NamedTranslate>SourceTestsNote</NamedTranslate>
            </SettingsNote>
          )}
        </>
      )}
    </>
  );
};

SourcesSettings.displayName = "SourcesSettings";
