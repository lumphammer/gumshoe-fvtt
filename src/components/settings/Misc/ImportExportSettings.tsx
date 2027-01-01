import { useContext, useState } from "react";

import { settingsExportSchemaUrl } from "../../../constants";
import { confirmADoodleDo } from "../../../functions/confirmADoodleDo";
import { saveAsJsonFile } from "../../../functions/saveFile";
import { getUserFile } from "../../../functions/utilities";
import { getExportableSettingsDict } from "../../../settings/getExportableSettingsDict";
import { getImportedPresetBaseline } from "../../../settings/presetBaseline";
import { settings, type SettingsDict } from "../../../settings/settings";
import { validateImportedSettings } from "../../../settings/validateImportedSettings";
import { useRuntimeRegistries } from "../../../hooks/useRuntimeRegistries";
import { Button } from "../../inputs/Button";
import { InputGrid } from "../../inputs/InputGrid";
import { TextInput } from "../../inputs/TextInput";
import { Translate } from "../../Translate";
import {
  DirtyContext,
  DispatchContext,
  SaveKindContext,
  StateContext,
} from "../contexts";
import { SettingsGridField } from "../SettingsGridField";
import { store } from "../store";
import { css } from "../../../styled-system/css";

/**
 * The settings in a file, or null (with an error shown) if they won't do.
 * Outside the component: React Compiler can't yet compile a `try` holding
 * `?.`.
 */
const parseSettingsFile = (
  raw: Parameters<typeof validateImportedSettings>[0],
) => {
  try {
    return validateImportedSettings(raw);
  } catch (e: any) {
    ui.notifications?.error(`Error importing settings: ${e.message ?? e}`);
    return null;
  }
};

export const ImportExportSettings = () => {
  const dispatch = useContext(DispatchContext);
  const { settings: settingsState } = useContext(StateContext);
  const { presets } = useRuntimeRegistries();
  const isDirty = useContext(DirtyContext);
  const setSaveKind = useContext(SaveKindContext);

  const [filename, setFilename] = useState<string>("settings");

  const handleExport = () => {
    const exportableSettings = getExportableSettingsDict(settingsState);
    saveAsJsonFile(
      { $schema: settingsExportSchemaUrl, ...exportableSettings },
      filename,
    );
    ui.notifications?.info("Settings exported to file");
  };

  const handleImport = async () => {
    const aye =
      !isDirty() ||
      (await confirmADoodleDo({
        message:
          "You have unsaved changes. Are you sure you want to overwrite them?",
        confirmText: "Yes, discard my changes",
        cancelText: "Whoops, No!",
        confirmIconClass: "fas fa-times",
        resolveFalseOnCancel: true,
      }));
    if (!aye) {
      return;
    }

    const rawRext = await getUserFile("json");
    const newSettings = parseSettingsFile(rawRext);
    if (newSettings === null) {
      return;
    }
    dispatch(
      store.creators.setSome({
        newSettings: {
          ...newSettings,
          presetBaseline: getImportedPresetBaseline(
            newSettings.systemPreset,
            {
              draft: settingsState.presetBaseline,
              saved: settings.presetBaseline.get(),
            },
            presets,
          ),
          awaitingPresetChoice:
            settingsState.awaitingPresetChoice &&
            newSettings.systemPreset === undefined,
        },
      }),
    );
    if (
      Object.entries(newSettings).some(
        ([key, value]) =>
          JSON.stringify(value) !==
          JSON.stringify(settingsState[key as keyof SettingsDict]),
      )
    ) {
      setSaveKind("import");
    }
    ui.notifications?.info("Successfully imported settings");
  };

  return (
    <InputGrid>
      <p className={css({ gridColumn: "label / end", marginTop: 0 })}>
        BETA - please report bugs!
      </p>
      <SettingsGridField label="Export settings to file">
        <Translate>ItemName</Translate>
        <TextInput value={filename} onChange={setFilename} />
        <Button onClick={handleExport}>
          <Translate>Export</Translate>
        </Button>
      </SettingsGridField>
      <SettingsGridField label="Import settings from file">
        <Button onClick={handleImport}>
          <Translate>Import</Translate>
        </Button>
      </SettingsGridField>
    </InputGrid>
  );
};

ImportExportSettings.displayName = "ImportExportSettings";
