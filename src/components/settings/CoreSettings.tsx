import React, { useCallback, useContext } from "react";

import * as constants from "../../constants";
import { getTranslated } from "../../functions/getTranslated";
import { assertGame } from "../../functions/isGame";
import { useRuntimeRegistries } from "../../hooks/useRuntimeRegistries";
import { InputGrid } from "../inputs/InputGrid";
import { Select } from "../inputs/Select";
import { DispatchContext, SaveKindContext, StateContext } from "./contexts";
import { HistoryLink } from "./HistoryLink";
import { SettingsGridField } from "./SettingsGridField";
import { store } from "./store";
import type { Setters } from "./types";
import { css } from "../../styled-system/css";

interface CoreSettingsProps {
  setters: Setters;
}

/**
 * The option for a preset or theme that isn't installed (its module may be
 * off). Without it, the browser would show the first in the list as chosen.
 */
const MissingOption = ({
  value,
  installed,
}: {
  value: string;
  installed: Record<string, unknown>;
}) =>
  Object.hasOwn(installed, value) ? null : (
    <option value={value} disabled>
      {getTranslated("NameNotInstalled", { Name: value })}
    </option>
  );

export const CoreSettings = ({ setters }: CoreSettingsProps) => {
  const { presets, themes } = useRuntimeRegistries();
  const { settings } = useContext(StateContext);
  const dispatch = useContext(DispatchContext);
  const setSaveKind = useContext(SaveKindContext);

  const onSelectPreset = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      assertGame(game);
      const presetId = e.currentTarget.value;
      if (presetId === constants.customSystem) {
        setters.systemPreset(presetId);
        return;
      }
      const preset = presets[presetId];
      if (!preset) {
        throw new Error(
          "Somehow ended up picking a preset which doesnae exist",
        );
      }
      dispatch(store.creators.applyPreset({ preset, presetId }));
      setSaveKind("preset");
    },
    [dispatch, presets, setSaveKind, setters],
  );
  return (
    <>
      <InputGrid>
        <SettingsGridField setting="systemPreset" label="System Preset">
          <Select value={settings.systemPreset} onChange={onSelectPreset}>
            {Object.keys(presets).map((presetId: string) => (
              <option key={presetId} value={presetId}>
                {presets[presetId].displayName}
              </option>
            ))}
            {settings.systemPreset === constants.customSystem && (
              <option value={constants.customSystem}>Custom</option>
            )}
            {settings.systemPreset !== constants.customSystem && (
              <MissingOption
                value={settings.systemPreset}
                installed={presets}
              />
            )}
          </Select>
        </SettingsGridField>
        <SettingsGridField setting="defaultThemeName" label="Visual Theme">
          <Select
            value={settings.defaultThemeName}
            onChange={(e) => {
              setters.defaultThemeName(e.currentTarget.value);
            }}
          >
            {Object.keys(themes).map((themeName: string) => (
              <option key={themeName} value={themeName}>
                {themes[themeName].displayName}
              </option>
            ))}
            <MissingOption
              value={settings.defaultThemeName}
              installed={themes}
            />
          </Select>
        </SettingsGridField>
      </InputGrid>
      <div className={css({ marginTop: "1em" })}>
        <HistoryLink />
      </div>
    </>
  );
};

CoreSettings.displayName = "CoreSettings";
