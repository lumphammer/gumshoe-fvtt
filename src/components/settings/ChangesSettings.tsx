import { useContext } from "react";

import { customSystem } from "../../constants";
import { getTranslated } from "../../functions/getTranslated";
import { useRuntimeRegistries } from "../../hooks/useRuntimeRegistries";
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
import {
  ComparisonContext,
  getChangedFields,
  isModified,
  type SettingsComparison,
} from "./compareWithPreset";
import { DispatchContext, StateContext } from "./contexts";
import {
  getFieldSettings,
  type PageSetting,
  settingPages,
} from "./settingPages";
import { HistoryLink } from "./HistoryLink";
import { PresetUpdates } from "./PresetUpdates";
import { SettingsEmptyState } from "./SettingsEmptyState";
import { SettingsNote } from "./SettingsNote";
import { SettingStatusBadge } from "./SettingStatusBadge";
import { SettingValue } from "./SettingValue";
import { useStabilityNames } from "./Stability/NamedTranslate";
import { store } from "./store";

/**
 * Every setting that isn't what the preset has, or hasn't been saved, and what
 * it is in each.
 */
export const ChangesSettings = ({
  pageLabels,
}: {
  /** what each page is called, to translate */
  pageLabels: ReadonlyMap<unknown, string>;
}) => {
  const { settings } = useContext(StateContext);
  const dispatch = useContext(DispatchContext);
  const comparison = useContext(ComparisonContext);
  const { presets } = useRuntimeRegistries();
  const names = {
    ...useStabilityNames(),
    AbilityName: settings.sanityCapAbility,
  };
  if (!comparison) return null;

  const { preset, saved } = comparison;
  const groups = groupByPage(getChangedFields(comparison));
  const hasUnsaved = [...comparison.statuses.values()].includes("unsaved");
  const columnCount = 2 + (preset ? 2 : 0) + (hasUnsaved ? 1 : 0);

  const reset = (setting: PageSetting) => {
    if (!preset) return;
    dispatch(
      store.creators.resetToPreset({
        values: preset,
        keys: getFieldSettings(setting),
      }),
    );
  };

  return (
    <div data-testid="settings-changes">
      <PresetUpdates pageLabels={pageLabels} />
      <SettingsNote mode="info">
        {preset ? (
          <Translate
            values={{ PresetName: presets[settings.systemPreset].displayName }}
          >
            ChangesNote
          </Translate>
        ) : settings.systemPreset === customSystem ? (
          <Translate>ChangesNoteCustom</Translate>
        ) : (
          <Translate values={{ Name: settings.systemPreset }}>
            ChangesNoteNotInstalled
          </Translate>
        )}
      </SettingsNote>
      {groups.length === 0 ? (
        <SettingsEmptyState message="Nothing has been changed" />
      ) : (
        <table className={tableClass}>
          <thead>
            <tr>
              <th scope="col" className={cellClass}>
                <Translate>Setting</Translate>
              </th>
              {preset && (
                <th scope="col" className={cellClass}>
                  <Translate>Preset</Translate>
                </th>
              )}
              <th scope="col" className={cellClass}>
                <Translate>Saved</Translate>
              </th>
              {hasUnsaved && (
                <th scope="col" className={cellClass}>
                  <Translate>Unsaved</Translate>
                </th>
              )}
              {preset && <td />}
            </tr>
          </thead>
          {groups.map(([page, fields]) => (
            <tbody key={fields[0].setting}>
              <PageHeadingRow
                page={page}
                pageLabels={pageLabels}
                columnCount={columnCount}
              />
              {fields.map(({ setting, status }, i) => {
                const inField = getFieldSettings(setting);
                const inPreset =
                  preset !== null && Object.hasOwn(preset, setting);
                const label = getTranslated(settingPages[setting].label, names);
                const columns = [
                  ...(inPreset ? [preset] : []),
                  saved,
                  settings,
                ];
                // a stat which the GM has removed, or given another ID
                const isStatMissing =
                  setting === "pillarLossStat" &&
                  typeof preset?.pillarLossStat === "string" &&
                  preset.pillarLossStat !== "" &&
                  !Object.hasOwn(settings.pcStats, preset.pillarLossStat);
                // lists say how they're different from this
                const base = inPreset ? preset : saved;
                const sameAsPreset = (values: SettingsComparison["saved"]) =>
                  inPreset &&
                  typeof values[setting] === "object" &&
                  !inField.some((key) => isModified(key, values[key], preset));
                return (
                  <tr
                    key={setting}
                    data-testid={`change-${setting}`}
                    className={row({ alternate: i % 2 === 0 })}
                  >
                    <th
                      scope="row"
                      className={cx(
                        cellClass,
                        css({ fontWeight: "normal", paddingLeft: "1.5em" }),
                      )}
                    >
                      {label} {/* (the rest are all modified) */}
                      {status === "unsaved" && (
                        <SettingStatusBadge status={status} />
                      )}
                    </th>
                    {preset && (
                      <td className={cellClass}>
                        {inPreset ? (
                          <SettingValue
                            setting={setting}
                            from={preset}
                            base={preset}
                            columns={columns}
                          />
                        ) : (
                          <span className={mutedText()}>–</span>
                        )}
                      </td>
                    )}
                    <td className={cellClass}>
                      {sameAsPreset(saved) ? (
                        <Translate>Same as the preset</Translate>
                      ) : (
                        <SettingValue
                          setting={setting}
                          from={saved}
                          base={base}
                          columns={columns}
                        />
                      )}
                    </td>
                    {hasUnsaved && (
                      <td className={cellClass}>
                        {status === "unsaved" &&
                          (sameAsPreset(settings) ? (
                            <Translate>Same as the preset</Translate>
                          ) : (
                            <SettingValue
                              setting={setting}
                              from={settings}
                              base={base}
                              columns={columns}
                            />
                          ))}
                      </td>
                    )}
                    {preset && (
                      <td className={cx(cellClass, css({ width: "[1%]" }))}>
                        {inField.some((key) =>
                          isModified(key, settings[key], preset),
                        ) && (
                          <ToolbarButton
                            disabled={isStatMissing}
                            title={getTranslated(
                              isStatMissing
                                ? "ResetPCStatsFirst"
                                : "Reset to preset",
                            )}
                            aria-label={getTranslated("ResetSettingToPreset", {
                              Setting: label,
                            })}
                            onClick={() => reset(setting)}
                          >
                            <i className="fas fa-rotate-left" />
                          </ToolbarButton>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      )}
      <div className={css({ marginTop: "1em" })}>
        <HistoryLink />
      </div>
    </div>
  );
};

ChangesSettings.displayName = "ChangesSettings";
