import { useContext, useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { useRuntimeRegistries } from "../../hooks/useRuntimeRegistries";
import { css, cx } from "../../styled-system/css";
import { mutedText, row } from "../../styled-system/recipes";
import { Button } from "../inputs/Button";
import { Toggle } from "../inputs/Toggle";
import { Translate } from "../Translate";
import {
  cellClass,
  groupByPage,
  PageHeadingRow,
  tableClass,
} from "./changesTable";
import { ComparisonContext } from "./compareWithPreset";
import { DispatchContext, SaveKindContext, StateContext } from "./contexts";
import {
  getFieldSettings,
  type PageSetting,
  settingPages,
} from "./settingPages";
import { SettingsNote } from "./SettingsNote";
import { SettingStatusBadge } from "./SettingStatusBadge";
import { SettingValue } from "./SettingValue";
import { useStabilityNames } from "./Stability/NamedTranslate";
import { store } from "./store";

/**
 * What's changed in the world's preset since its GM last saw to it, for them
 * to pick which changes they want. Nothing if there isn't any.
 */
export const PresetUpdates = ({
  pageLabels,
}: {
  /** what each page is called, to translate */
  pageLabels: ReadonlyMap<unknown, string>;
}) => {
  const { settings } = useContext(StateContext);
  const dispatch = useContext(DispatchContext);
  const setSaveKind = useContext(SaveKindContext);
  const comparison = useContext(ComparisonContext);
  const { presets } = useRuntimeRegistries();
  const names = {
    ...useStabilityNames(),
    AbilityName: settings.sanityCapAbility,
  };
  // what they've switched, over what we suggest
  const [choices, setChoices] = useState<Partial<Record<PageSetting, boolean>>>(
    {},
  );
  if (!comparison?.preset || comparison.updates.length === 0) return null;
  const { preset, updates } = comparison;

  const isSwitchedOn = (setting: PageSetting): boolean =>
    updates.some(
      (update) =>
        update.setting === setting &&
        (choices[setting] ?? !update.isCustomised),
    );
  // the stat for Pillars has to be one that they'll have, so the PC stats can
  // settle it
  const pcStats = (
    isSwitchedOn("pcStats") ? preset.pcStats : settings.pcStats
  ) as object;
  const isStatMissing = (stat: unknown) =>
    typeof stat === "string" && stat !== "" && !Object.hasOwn(pcStats, stat);
  const pillarsDecided = isStatMissing(preset.pillarLossStat)
    ? "off"
    : isSwitchedOn("pcStats") && isStatMissing(settings.pillarLossStat)
      ? "on"
      : null;
  const isDecided = (setting: PageSetting) =>
    setting === "pillarLossStat" && pillarsDecided !== null;
  const isWanted = (setting: PageSetting) =>
    isDecided(setting) ? pillarsDecided === "on" : isSwitchedOn(setting);
  const wanted = updates.map(({ setting }) => setting).filter(isWanted);

  const handleChooseAll = (isOn: boolean) => {
    setChoices(
      Object.fromEntries(updates.map(({ setting }) => [setting, isOn])),
    );
  };
  const handleUpdate = () => {
    setSaveKind("update");
    dispatch(
      store.creators.updateFromPreset({
        values: preset,
        keys: wanted.flatMap(getFieldSettings),
      }),
    );
    // in case it changes again while this is open
    setChoices({});
  };

  return (
    <section
      data-testid="preset-updates"
      aria-label={getTranslated("PresetUpdates")}
      className={css({ marginBottom: "1.5em" })}
    >
      <SettingsNote>
        <Translate
          values={{ PresetName: presets[settings.systemPreset].displayName }}
        >
          PresetUpdatesNote
        </Translate>
      </SettingsNote>
      <table className={tableClass}>
        <thead>
          <tr>
            <td className={cellClass}>
              <Toggle
                checked={updates.every(
                  ({ setting }) => isDecided(setting) || isWanted(setting),
                )}
                onChange={handleChooseAll}
                label={getTranslated("Change all of them")}
              />
            </td>
            <th scope="col" className={cellClass}>
              <Translate>Setting</Translate>
            </th>
            <th scope="col" className={cellClass}>
              <Translate>Yours</Translate>
            </th>
            <th scope="col" className={cellClass}>
              <Translate>New</Translate>
            </th>
          </tr>
        </thead>
        {groupByPage(updates).map(([page, fields]) => (
          <tbody key={fields[0].setting}>
            <PageHeadingRow
              page={page}
              pageLabels={pageLabels}
              columnCount={4}
            />
            {fields.map(({ setting, isCustomised }, i) => {
              const label = getTranslated(settingPages[setting].label, names);
              const columns = [settings, preset];
              return (
                <tr
                  key={setting}
                  data-testid={`update-${setting}`}
                  className={row({ alternate: i % 2 === 0 })}
                >
                  <td className={cx(cellClass, css({ width: "[1%]" }))}>
                    <Toggle
                      checked={isWanted(setting)}
                      disabled={isDecided(setting)}
                      onChange={(isOn) =>
                        setChoices((current) => ({
                          ...current,
                          [setting]: isOn,
                        }))
                      }
                      label={label}
                    />
                  </td>
                  <th
                    scope="row"
                    className={cx(cellClass, css({ fontWeight: "normal" }))}
                  >
                    {label}{" "}
                    {isCustomised && <SettingStatusBadge status="modified" />}
                    {isDecided(setting) && (
                      <div className={mutedText({ size: "sm" })}>
                        <Translate>
                          {pillarsDecided === "on"
                            ? "GoesWithTheNewPCStats"
                            : "NeedsThePresetsPCStats"}
                        </Translate>
                      </div>
                    )}
                  </th>
                  <td className={cellClass}>
                    <SettingValue
                      setting={setting}
                      from={settings}
                      base={settings}
                      columns={columns}
                    />
                  </td>
                  <td className={cellClass}>
                    <SettingValue
                      setting={setting}
                      from={preset}
                      base={settings}
                      columns={columns}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>
      <Button onClick={handleUpdate} className={css({ marginTop: "1em" })}>
        <Translate values={{ N: String(wanted.length) }}>
          {wanted.length === 0
            ? "Keep all of my settings"
            : wanted.length === 1
              ? "Change one setting"
              : "Change N settings"}
        </Translate>
      </Button>
    </section>
  );
};

PresetUpdates.displayName = "PresetUpdates";
