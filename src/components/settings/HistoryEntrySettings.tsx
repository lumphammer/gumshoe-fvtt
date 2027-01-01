import { useParams } from "@lumphammer/minirouter";
import { useContext } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { useRuntimeRegistries } from "../../hooks/useRuntimeRegistries";
import { useSettings } from "../../hooks/useSettings";
import { isSameSetting } from "../../settings/compareSettings";
import { getImportedPresetBaseline } from "../../settings/presetBaseline";
import { settings as systemSettings } from "../../settings/settings";
import { css, cx } from "../../styled-system/css";
import { mutedText, row } from "../../styled-system/recipes";
import { ToolbarButton } from "../inputs/Button";
import { Translate } from "../Translate";
import {
  cellClass,
  groupByPage,
  PageHeadingRow,
  tableClass,
} from "./changesTable";
import { DispatchContext, StateContext } from "./contexts";
import { settingsHistoryEntry } from "./directions";
import {
  describeHistoryEntry,
  formatHistoryTime,
  getEntryFields,
} from "./historyText";
import { isValidValue, type PresetValues } from "./presetValues";
import {
  getFieldSettings,
  type PageSetting,
  settingPages,
} from "./settingPages";
import { SettingsEmptyState } from "./SettingsEmptyState";
import { SettingsNote } from "./SettingsNote";
import { SettingValue } from "./SettingValue";
import { useStabilityNames } from "./Stability/NamedTranslate";
import { store } from "./store";

/** What changed, one of the times the settings were saved. */
export const HistoryEntrySettings = ({
  pageLabels,
}: {
  /** what each page is called, to translate */
  pageLabels: ReadonlyMap<unknown, string>;
}) => {
  const id = useParams(settingsHistoryEntry);
  const entry = useSettings((s) => s.settingsHistory.find((e) => e.id === id));
  const { settings } = useContext(StateContext);
  const dispatch = useContext(DispatchContext);
  const { presets } = useRuntimeRegistries();
  const names = {
    ...useStabilityNames(),
    AbilityName: settings.sanityCapAbility,
  };
  // (only the latest are kept)
  if (!entry) {
    return <SettingsEmptyState message="This has gone from the history" />;
  }

  const getSide = (side: "from" | "to"): PresetValues =>
    Object.fromEntries(
      Object.entries(entry.changes).map(([key, change]) => [key, change[side]]),
    );
  const before = getSide("from");
  const after = getSide("to");
  const columns = [before, after];

  const changeBack = (setting: PageSetting) => {
    if (setting === "systemPreset") {
      const systemPreset = String(before.systemPreset);
      dispatch(
        store.creators.setSome({
          newSettings: {
            systemPreset,
            presetBaseline: getImportedPresetBaseline(
              systemPreset,
              {
                draft: settings.presetBaseline,
                saved: systemSettings.presetBaseline.get(),
              },
              presets,
            ),
          },
        }),
      );
      return;
    }
    dispatch(
      store.creators.resetToPreset({
        values: before,
        keys: getFieldSettings(setting),
      }),
    );
  };

  return (
    <div data-testid="settings-history-entry">
      <SettingsNote mode="info">
        {describeHistoryEntry(entry, names)}
        <div>
          {formatHistoryTime(entry.time)}, {entry.userName}
        </div>
      </SettingsNote>
      <table className={tableClass}>
        <thead>
          <tr>
            <th scope="col" className={cellClass}>
              <Translate>Setting</Translate>
            </th>
            <th scope="col" className={cellClass}>
              <Translate>Before</Translate>
            </th>
            <th scope="col" className={cellClass}>
              <Translate>After</Translate>
            </th>
            <td />
          </tr>
        </thead>
        {groupByPage(getEntryFields(entry).map((setting) => ({ setting }))).map(
          ([page, fields]) => (
            <tbody key={fields[0].setting}>
              <PageHeadingRow
                page={page}
                pageLabels={pageLabels}
                columnCount={4}
              />
              {fields.map(({ setting }, i) => {
                const inField = getFieldSettings(setting);
                const label = getTranslated(settingPages[setting].label, names);
                const isStatMissing =
                  setting === "pillarLossStat" &&
                  before.pillarLossStat !== "" &&
                  !Object.hasOwn(
                    settings.pcStats,
                    String(before.pillarLossStat),
                  );
                // what's allowed may have changed since
                const canShow = inField.every((key) =>
                  columns.every((column) => isValidValue(key, column[key])),
                );
                const canChangeBack =
                  canShow &&
                  inField.some(
                    (key) =>
                      !isSameSetting(
                        settings[key],
                        before[key],
                        settingPages[key].isUnordered !== true,
                      ),
                  );
                return (
                  <tr
                    key={setting}
                    data-testid={`history-${setting}`}
                    className={row({ alternate: i % 2 === 0 })}
                  >
                    <th
                      scope="row"
                      className={cx(
                        cellClass,
                        css({ fontWeight: "normal", paddingLeft: "1.5em" }),
                      )}
                    >
                      {label}
                    </th>
                    {columns.map((from, column) => (
                      <td key={column} className={cellClass}>
                        {canShow ? (
                          <SettingValue
                            setting={setting}
                            from={from}
                            base={before}
                            columns={columns}
                          />
                        ) : (
                          <span className={mutedText()}>
                            <Translate>NoLongerUsed</Translate>
                          </span>
                        )}
                      </td>
                    ))}
                    <td className={cx(cellClass, css({ width: "[1%]" }))}>
                      {canChangeBack && (
                        <ToolbarButton
                          disabled={isStatMissing}
                          title={getTranslated(
                            isStatMissing ? "StatNotInPCStats" : "Change back",
                          )}
                          aria-label={getTranslated("ChangeSettingBack", {
                            Setting: label,
                          })}
                          onClick={() => changeBack(setting)}
                        >
                          <i className="fas fa-rotate-left" />
                        </ToolbarButton>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          ),
        )}
      </table>
    </div>
  );
};

HistoryEntrySettings.displayName = "HistoryEntrySettings";
