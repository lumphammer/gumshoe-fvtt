import { useContext } from "react";

import { getTranslated } from "../../../functions/getTranslated";
import { InputGrid } from "../../inputs/InputGrid";
import { Select } from "../../inputs/Select";
import { Toggle } from "../../inputs/Toggle";
import { StateContext } from "../contexts";
import { SettingsGridField } from "../SettingsGridField";
import { SettingsNote } from "../SettingsNote";
import type { Setters } from "../types";
import { NamedTranslate } from "./NamedTranslate";

/** Pillars of Sanity need Sanity rules, which are set a page up */
export const PillarsSettings = ({ setters }: { setters: Setters }) => {
  const { settings } = useContext(StateContext);

  if (!settings.useSanityRules) {
    return (
      <SettingsNote>
        <NamedTranslate>PillarsNeedSanityRules</NamedTranslate>
      </SettingsNote>
    );
  }
  return (
    <>
      <InputGrid>
        <SettingsGridField
          setting="usePillarsOfSanity"
          label="Use Pillars of Sanity?"
        >
          <Toggle
            checked={settings.usePillarsOfSanity}
            onChange={setters.usePillarsOfSanity}
          />
        </SettingsGridField>
        {settings.usePillarsOfSanity && (
          <SettingsGridField
            setting="pillarLossStat"
            label="Stat raised for each Pillar lost"
          >
            <Select
              value={settings.pillarLossStat}
              onChange={(e) => setters.pillarLossStat(e.currentTarget.value)}
            >
              <option value="">{getTranslated("None")}</option>
              {Object.entries(settings.pcStats).map(([id, { name }]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          </SettingsGridField>
        )}
      </InputGrid>
      {settings.usePillarsOfSanity && (
        <SettingsNote mode="info">
          <NamedTranslate>PillarsNote</NamedTranslate>
        </SettingsNote>
      )}
    </>
  );
};

PillarsSettings.displayName = "PillarsSettings";
