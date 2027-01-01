import { useNavigationContext } from "@lumphammer/minirouter";
import { useContext, useEffect, useId, useState } from "react";
import { FaCheck, FaCircleDot, FaCubes, FaRegCircle } from "react-icons/fa6";

import { getInactivePresetModules } from "../../functions/getInactivePresetModules";
import { assertGame } from "../../functions/isGame";
import { useRuntimeRegistries } from "../../hooks/useRuntimeRegistries";
import { basePresets } from "../../presets";
import { runtimeConfig } from "../../runtime";
import { resolvePresetSettings } from "../../settings/resolvePresetSettings";
import {
  settings as liveSettings,
  type SettingsDict,
} from "../../settings/settings";
import {
  shouldAskNewWorldAboutUsageStats,
  usageStatsConfig,
} from "../../startup/installUsageStats";
import { css, cx } from "../../styled-system/css";
import { badge, mutedText, row } from "../../styled-system/recipes";
import { markAsked } from "../../usageStats/usageStats";
import { Button } from "../inputs/Button";
import { Translate } from "../Translate";
import { DispatchContext, SaveKindContext, StateContext } from "./contexts";
import { UsageStatsSettings } from "./Misc/UsageStatsSettings";
import { NewWorldAdventures } from "./NewWorldAdventures";
import { newWorldHeading } from "./newWorldHeading";
import { SettingsNote } from "./SettingsNote";
import { store } from "./store";

/** Foundry's own window for it, which knows what depends on what. */
const openModuleManagement = () => {
  void new foundry.applications.sidebar.apps.ModuleManagement().render({
    force: true,
  });
};

/** The title of the module a preset came from, if it came from one. */
const getModuleTitle = (presetId: string) => {
  assertGame(game);
  const source = runtimeConfig.presetSources[presetId];
  return source?.type === "module"
    ? (game.modules.get(source.id)?.title ?? source.id)
    : undefined;
};

/**
 * Where a new world's GM chooses what they're playing, or to keep the preset
 * it started with.
 */
export const ChoosePresetSettings = ({
  settingsBefore,
  onFirstChoice,
  isChoiceSaved,
  savedPresetId,
}: {
  /** the settings before choosing anything here, since they last saved */
  settingsBefore: SettingsDict | null;
  onFirstChoice: (settingsBefore: SettingsDict) => void;
  /** whether there's a choice of game which has been saved */
  isChoiceSaved: boolean;
  /** the world's preset, whatever's chosen here */
  savedPresetId: string;
}) => {
  const { navigate } = useNavigationContext();
  const { presets } = useRuntimeRegistries();
  const { settings } = useContext(StateContext);
  const dispatch = useContext(DispatchContext);
  const setSaveKind = useContext(SaveKindContext);
  const groupName = useId();
  // it stays put once they've answered
  const [askAboutUsageStats] = useState(shouldAskNewWorldAboutUsageStats);

  // turning one on reloads the world, so this can't change meanwhile
  const [inactiveModules] = useState(getInactivePresetModules);

  useEffect(() => {
    if (askAboutUsageStats) void markAsked(usageStatsConfig);
  }, [askAboutUsageStats]);

  // (another GM may have chosen since the window opened)
  const isAwaiting = settings.awaitingPresetChoice && !isChoiceSaved;

  const choose = (presetId: string) => {
    const before = settingsBefore ?? settings;
    if (!settingsBefore) onFirstChoice(settings);
    if (presetId === before.systemPreset) {
      setSaveKind("edited");
      // keeping it, along with anything they'd changed already
      const keys = [
        "systemPreset",
        "presetBaseline",
        ...Object.keys(resolvePresetSettings(presets[presetId])),
      ];
      dispatch(
        store.creators.setSome({
          newSettings: {
            ...(Object.fromEntries(
              Object.entries(before).filter(([key]) => keys.includes(key)),
            ) as Partial<SettingsDict>),
            awaitingPresetChoice: false,
          },
        }),
      );
    } else {
      setSaveKind("preset");
      dispatch(
        store.creators.applyPreset({ presetId, preset: presets[presetId] }),
      );
    }
  };

  const isOurs = (presetId: string) => Object.hasOwn(basePresets, presetId);
  const presetIds = Object.keys(presets);
  const groups = [
    {
      label: "FromYourModules",
      presetIds: presetIds.filter((id) => !isOurs(id)),
    },
    { label: "BuiltIn", presetIds: presetIds.filter(isOurs) },
  ].filter(({ presetIds }) => presetIds.length > 0);

  return (
    <div className={css({ height: "100%", overflow: "auto" })}>
      <SettingsNote mode="info">
        <Translate>ChooseYourGameNote</Translate>
      </SettingsNote>
      {inactiveModules.length > 0 && (
        <section className={css({ marginBottom: "1em" })}>
          <h2 className={newWorldHeading}>
            <Translate>ModulesNotTurnedOn</Translate>
          </h2>
          <p className={css({ margin: "0.5em 0" })}>
            <Translate>ModulesNotTurnedOnHint</Translate>
          </p>
          <ul className={css({ margin: "0.5em 0", paddingLeft: "1.5em" })}>
            {inactiveModules.map(({ id, title }) => (
              <li key={id}>{title}</li>
            ))}
          </ul>
          <Button onClick={openModuleManagement}>
            <FaCubes /> <Translate>ManageModules</Translate>
          </Button>
        </section>
      )}
      {/* what they'll have come back for */}
      {isChoiceSaved && (
        <NewWorldAdventures isReady={settings.systemPreset === savedPresetId} />
      )}
      {groups.map(({ label, presetIds }) => (
        <fieldset
          key={label}
          className={css({
            border: "none",
            padding: 0,
            margin: "0 0 1em 0",
            minWidth: 0,
          })}
        >
          <legend className={newWorldHeading}>
            <Translate>{label}</Translate>
          </legend>
          {presetIds.map((presetId) => {
            const isCurrent = presetId === settings.systemPreset;
            const isChosen = isCurrent && !isAwaiting;
            const moduleTitle = getModuleTitle(presetId);
            return (
              <label
                key={presetId}
                data-selected={isChosen || undefined}
                className={cx(
                  row({ interactive: true, divided: true }),
                  css({
                    display: "flex",
                    alignItems: "center",
                    gap: "0.75em",
                    padding: "0.6em 1em",
                    position: "relative",
                    // the radio button itself can't be seen
                    "&:has(:focus-visible)": {
                      outline: "[2px solid currentColor]",
                      outlineOffset: "-2px",
                    },
                  }),
                )}
              >
                <input
                  type="radio"
                  name={groupName}
                  checked={isChosen}
                  onChange={() => choose(presetId)}
                  className={css({
                    position: "absolute",
                    opacity: 0,
                    width: "1px",
                    height: "1px",
                    margin: 0,
                  })}
                />
                {isChosen ? (
                  <FaCircleDot className={css({ color: "accent" })} />
                ) : (
                  <FaRegCircle className={css({ opacity: 0.6 })} />
                )}
                <span className={css({ flex: "[1]", minWidth: 0 })}>
                  {presets[presetId].displayName}
                  {moduleTitle !== undefined &&
                    moduleTitle !== presets[presetId].displayName && (
                      <span
                        className={cx(
                          mutedText({ size: "sm" }),
                          css({ display: "block" }),
                        )}
                      >
                        {moduleTitle}
                      </span>
                    )}
                </span>
                {isCurrent && !isChosen && (
                  <span className={badge()}>
                    <Translate>InUse</Translate>
                  </span>
                )}
              </label>
            );
          })}
        </fieldset>
      ))}
      {!isChoiceSaved && <NewWorldAdventures isReady={false} />}
      {askAboutUsageStats && (
        <section>
          <h2 className={newWorldHeading}>
            <Translate>UsageStatsTitle</Translate>
          </h2>
          <UsageStatsSettings />
        </section>
      )}
      {isChoiceSaved && (
        <Button
          onClick={async () => {
            await liveSettings.showNewWorldPage.set(false);
            navigate("root", []);
          }}
        >
          <FaCheck /> <Translate>DoneWithThisPage</Translate>
        </Button>
      )}
    </div>
  );
};

ChoosePresetSettings.displayName = "ChoosePresetSettings";
