import { Router } from "@lumphammer/minirouter";
import { FoundryAppContext } from "@lumphammer/shared-fvtt-bits/src/FoundryAppContext";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  FaBrain,
  FaDiceD20,
  FaEllipsis,
  FaLayerGroup,
  FaLightbulb,
  FaListCheck,
  FaSliders,
  FaUserGroup,
  FaToolbox,
} from "react-icons/fa6";
import { LuSwords } from "react-icons/lu";

import {
  customSystem,
  settingsCloseAttempted,
  settingsSaved,
} from "../../constants";
import { confirmADoodleDo } from "../../functions/confirmADoodleDo";
import { getTranslated } from "../../functions/getTranslated";
import { assertGame } from "../../functions/isGame";
import { useSettings } from "../../hooks/useSettings";
import { useRuntimeRegistries } from "../../hooks/useRuntimeRegistries";
import { useTheme } from "../../hooks/useTheme";
import {
  getSettingsSaveErrorMessage,
  saveSettings,
  SettingsSaveError,
} from "../../settings/saveSettings";
import type { SettingsDict } from "../../settings/settings";
import { getSettingsDict, settings } from "../../settings/settings";
import { runtimeConfig } from "../../runtime";
import { absoluteCover } from "../absoluteCover";
import { CSSReset } from "../CSSReset";
import { Button } from "../inputs/Button";
import { ShowBackLinkContext } from "../nestedPanels/ShowBackLinkContext";
import { SlideInNestedPanelRoute } from "../nestedPanels/SlideInNestedPanelRoute";
import { Translate } from "../Translate";
import { abilityPages } from "./Abilities/abilityPages";
import { AbilitySettingsRoutes } from "./Abilities/AbilitySettingsRoutes";
import { actorPages } from "./Actors/actorPages";
import { ActorSettingsRoutes } from "./Actors/ActorSettingsRoutes";
import { CardsSettings } from "./Cards/CardsSettings";
import { CardsSettingsRoutes } from "./Cards/CardsSettingsRoutes";
import { combatPages } from "./Combat/combatPages";
import { CombatSettingsRoutes } from "./Combat/CombatSettingsRoutes";
import {
  DirtyContext,
  DispatchContext,
  SaveKindContext,
  ModifyContext,
  StateContext,
} from "./contexts";
import { ChoosePresetSettings } from "./ChoosePresetSettings";
import { ComparisonContext, compareWithPreset } from "./compareWithPreset";
import { ChangesStatus } from "./ChangesStatus";
import { ChangesSettings } from "./ChangesSettings";
import { CoreSettings } from "./CoreSettings";
import {
  abilitySettings,
  actorSettings,
  cardsSettings,
  choosePreset,
  combatSettings,
  coreSettings,
  equipmentSettings,
  miscSettings,
  settingsChanges,
  settingsHistory,
  settingsHistoryEntry,
  stabilitySettings,
} from "./directions";
import { EquipmentSettings } from "./Equipment/EquipmentSettings";
import { EquipmentSettingsRoutes } from "./Equipment/EquipmentSettingsRoutes";
import { AttentionBadge } from "./AttentionBadge";
import { HistoryEntrySettings } from "./HistoryEntrySettings";
import { HistorySettings } from "./HistorySettings";
import { recordSettingsChange } from "./recordSettingsChange";
import { GoToRequestedPage } from "./GoToRequestedPage";
import {
  getFieldSettings,
  type PageSetting,
  settingPages,
} from "./settingPages";
import type { SettingsHistoryKind } from "../../settings/settingsHistory";
import { useSettingsState } from "./hooks";
import { miscPages, useVisibleMiscPages } from "./Misc/miscPages";
import { MiscSettingsRoutes } from "./Misc/MiscSettingsRoutes";
import { SettingsBackButton } from "./SettingsBackButton";
import { SettingsBreadcrumbs } from "./SettingsBreadcrumbs";
import { SettingsMenu } from "./SettingsMenu";
import { stabilityPages } from "./Stability/stabilityPages";
import { StabilitySettings } from "./Stability/StabilitySettings";
import { StabilitySettingsRoutes } from "./Stability/StabilitySettingsRoutes";
import { Region } from "../Region";
import { surface } from "../../styled-system/recipes";
import { css, cx } from "../../styled-system/css";
import { UnderPanels } from "../nestedPanels/UnderPanels";

/** the height of the back button and the status, beside the breadcrumbs */
const headerFloatHeight = "1.75em";

const pickBy = <T extends object>(
  settings: T,
  isWanted: (key: string) => boolean,
): Partial<T> =>
  Object.fromEntries(
    Object.entries(settings).filter(([key]) => isWanted(key)),
  ) as Partial<T>;

/** A setting, and any which share a field with it: they only work together. */
const getSettingsSavedWith = (key: string): (keyof SettingsDict)[] => {
  const info = Object.hasOwn(settingPages, key)
    ? settingPages[key as PageSetting]
    : undefined;
  return info
    ? getFieldSettings(info.sharesFieldWith ?? (key as PageSetting))
    : [key as keyof SettingsDict];
};

export const Settings = () => {
  assertGame(game);
  const foundryApplication = useContext(FoundryAppContext);
  if (foundryApplication === null) {
    throw new Error("Settings must be used within a FoundryAppContext");
  }
  const {
    tempState,
    setters,
    tempStateRef,
    savedStateRef,
    dispatch,
    isDirty,
    hasChanges,
    savedState,
    markSaved,
    modify,
  } = useSettingsState();
  const theme = useTheme(tempState.settings.defaultThemeName);
  const visibleMiscPages = useVisibleMiscPages();

  const handleClose = useCallback(async () => {
    let aye = !isDirty();
    if (!aye) {
      aye = await confirmADoodleDo({
        message: "You have unsaved changes. Are you sure you want to close?",
        confirmText: "Yes, discard my changes",
        cancelText: "Whoops, No!",
        confirmIconClass: "fas fa-times",
        resolveFalseOnCancel: true,
      });
    }
    if (aye) {
      await foundryApplication.close({ submitted: true });
    }
  }, [foundryApplication, isDirty]);

  const handleClickClose = useCallback(() => {
    return handleClose();
  }, [handleClose]);

  // in case they go back to the preset they started with
  const [settingsBeforeChoice, setSettingsBeforeChoice] =
    useState<SettingsDict | null>(null);

  // how what's unsaved came about. It stays the same if saving fails, for
  // when they try again.
  const saveKindRef = useRef<SettingsHistoryKind>("edited");
  const setSaveKind = useCallback((kind: SettingsHistoryKind) => {
    saveKindRef.current = kind;
  }, []);

  // one save at a time, so an older one can't land after a newer one
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);

  /** save the changes, returning whether it worked */
  const save = useCallback(async () => {
    if (savingRef.current) return false;
    const state = tempStateRef.current;
    const saved = savedStateRef.current.settings;
    const kind = saveKindRef.current;
    const isPresetChosen =
      kind === "preset" ||
      (kind === "import" &&
        state.settings.presetBaseline?.presetId !==
          saved.presetBaseline?.presetId);
    // what they've decided about a preset's changes is no good if it isn't the
    // world's preset any more
    if (
      !isPresetChosen &&
      JSON.stringify(state.settings.presetBaseline) !==
        JSON.stringify(saved.presetBaseline) &&
      settings.systemPreset.get() !== saved.systemPreset
    ) {
      ui.notifications?.error(getTranslated("PresetChangedWhileOpen"), {
        permanent: true,
      });
      return false;
    }
    savingRef.current = true;
    setSaving(true);
    // as they are now, which someone else may have changed
    const before = getSettingsDict();
    const written: string[] = [];
    const isChanged = (key: string) =>
      getSettingsSavedWith(key).some(
        (k) =>
          JSON.stringify(state.settings[k]) !==
          JSON.stringify(savedStateRef.current.settings[k]),
      );
    // after a failure, what did save has to be known, or changing it back and
    // trying again would leave it as it is
    const markKeysSaved = (keys: string[]) => {
      written.push(...keys);
      markSaved({
        settings: {
          ...savedStateRef.current.settings,
          ...pickBy(state.settings, (key) => keys.includes(key)),
        },
      });
    };
    const write = async (definitions: Partial<typeof settings>) => {
      try {
        await saveSettings(state.settings, definitions);
        markKeysSaved(Object.keys(definitions));
      } catch (error) {
        if (error instanceof SettingsSaveError) {
          markKeysSaved(error.savedSettingKeys);
        }
        throw error;
      }
    };
    try {
      // someone else may have changed settings since the window opened: leave
      // what hasn't been changed here. But choosing another preset is about
      // all of them.
      const { presetBaseline, awaitingPresetChoice, ...rest } = settings;
      await write(isPresetChosen ? rest : pickBy(rest, isChanged));
      // once the rest have worked: these say that the preset's been dealt with
      await write(pickBy({ presetBaseline }, isChanged));
      await write(pickBy({ awaitingPresetChoice }, isChanged));
      setSettingsBeforeChoice(null);
      markSaved(state);
      saveKindRef.current = "edited";
      Hooks.call(settingsSaved);
      return true;
    } catch (error) {
      const message =
        error instanceof SettingsSaveError
          ? getSettingsSaveErrorMessage(error)
          : `Could not save settings: ${String(error)}`;
      ui.notifications?.error(message, { permanent: true });
      return false;
    } finally {
      // (whatever did get saved, even if it wasn't all of it)
      void recordSettingsChange(
        kind,
        state.settings.systemPreset,
        before,
        pickBy(state.settings, (key) => written.includes(key)),
      );
      savingRef.current = false;
      setSaving(false);
    }
  }, [markSaved, savedStateRef, tempStateRef]);

  const handleClickApply = useCallback(async () => {
    await save();
  }, [save]);

  const handleClickSave = useCallback(async () => {
    if (await save()) {
      // asks first if anything changed while it was saving
      await handleClose();
    }
  }, [handleClose, save]);

  // as they're saved, as another GM may be the one to deal with them
  const live = useSettings((s) => ({
    awaitingPresetChoice: s.awaitingPresetChoice,
    showNewWorldPage: s.showNewWorldPage,
    systemPreset: s.systemPreset,
  }));
  const isGM = game.user?.isGM ?? false;

  const { presets } = useRuntimeRegistries();
  const comparison = compareWithPreset(
    tempState.settings,
    savedState.settings,
    presets,
  );

  const menuPages = [
    {
      direction: choosePreset,
      label: "ChooseYourGame",
      description: "ChooseYourGameDescription",
      summary: (s: SettingsDict) =>
        s.awaitingPresetChoice && live.awaitingPresetChoice ? (
          <AttentionBadge />
        ) : null,
      icon: <FaDiceD20 />,
      content: (
        <ChoosePresetSettings
          settingsBefore={settingsBeforeChoice}
          onFirstChoice={setSettingsBeforeChoice}
          isChoiceSaved={!live.awaitingPresetChoice}
          savedPresetId={live.systemPreset}
        />
      ),
    },
    {
      direction: coreSettings,
      label: "Core",
      description: "CoreDescription",
      summary: (s: SettingsDict) =>
        s.systemPreset === customSystem ? (
          <Translate>Custom</Translate>
        ) : (
          (runtimeConfig.presets[s.systemPreset]?.displayName ??
          getTranslated("NameNotInstalled", { Name: s.systemPreset }))
        ),
      icon: <FaSliders />,
      content: <CoreSettings setters={setters} />,
    },
    {
      direction: actorSettings,
      label: "Actors",
      description: "ActorsDescription",
      icon: <FaUserGroup />,
      content: <SettingsMenu pages={actorPages} />,
      subPages: actorPages,
      childRoutes: <ActorSettingsRoutes setters={setters} />,
    },
    {
      direction: abilitySettings,
      label: "Abilities",
      description: "AbilitiesDescription",
      icon: <FaLightbulb />,
      content: <SettingsMenu pages={abilityPages} />,
      subPages: abilityPages,
      childRoutes: <AbilitySettingsRoutes setters={setters} />,
    },
    {
      direction: combatSettings,
      label: "Combat",
      description: "CombatDescription",
      icon: <LuSwords />,
      content: <SettingsMenu pages={combatPages} />,
      subPages: combatPages,
      childRoutes: <CombatSettingsRoutes setters={setters} />,
    },
    {
      direction: equipmentSettings,
      label: "Equipment categories",
      description: "EquipmentCategoriesDescription",
      summary: (s: SettingsDict) => Object.keys(s.equipmentCategories).length,
      icon: <FaToolbox />,
      content: <EquipmentSettings />,
      childRoutes: <EquipmentSettingsRoutes />,
    },
    {
      direction: cardsSettings,
      label: "Cards",
      description: "CardsDescription",
      summary: (s: SettingsDict) =>
        s.useCards ? s.cardCategories.length : <Translate>Off</Translate>,
      icon: <FaLayerGroup />,
      content: <CardsSettings setters={setters} />,
      childRoutes: <CardsSettingsRoutes />,
    },
    {
      direction: stabilitySettings,
      label: "Sanity & Stability",
      description: "SanityAndStabilityDescription",
      summary: (s: SettingsDict) => (
        <Translate>{s.useStabilityRules ? "On" : "Off"}</Translate>
      ),
      icon: <FaBrain />,
      content: <StabilitySettings setters={setters} />,
      subPages: stabilityPages,
      childRoutes: <StabilitySettingsRoutes setters={setters} />,
    },
    {
      direction: miscSettings,
      label: "Miscellaneous",
      description: "MiscellaneousDescription",
      icon: <FaEllipsis />,
      content: <SettingsMenu pages={visibleMiscPages} />,
      subPages: miscPages,
      childRoutes: <MiscSettingsRoutes setters={setters} />,
    },
  ];
  const changesPage = {
    direction: settingsChanges,
    label: "Changes",
    description: "ChangesDescription",
    summary: () => <AttentionBadge />,
    icon: <FaListCheck />,
  };
  const pageLabels = new Map<unknown, string>(
    menuPages
      .flatMap((page) => [page, ...(page.subPages ?? [])])
      .map(({ direction, label }) => [direction, label]),
  );
  const pages = [
    ...menuPages,
    // (reached from the header, and the menu if the preset's changed)
    {
      ...changesPage,
      content: <ChangesSettings pageLabels={pageLabels} />,
      childRoutes: undefined,
    },
    {
      direction: settingsHistory,
      label: "Settings history",
      content: <HistorySettings />,
      childRoutes: (
        <SlideInNestedPanelRoute direction={settingsHistoryEntry} margin="0em">
          <HistoryEntrySettings pageLabels={pageLabels} />
        </SlideInNestedPanelRoute>
      ),
    },
  ];

  // if anything attempts to close the window without our approval, we block it
  // in the SettingsClass and fire this event for us to handle here
  useEffect(() => {
    const id = Hooks.on(settingsCloseAttempted, handleClose);
    return () => {
      Hooks.off(settingsCloseAttempted, id);
    };
  }, [handleClose]);

  return (
    <DispatchContext.Provider value={dispatch}>
      <ModifyContext.Provider value={modify}>
        <StateContext.Provider value={tempState}>
          <DirtyContext.Provider value={isDirty}>
            <SaveKindContext.Provider value={setSaveKind}>
              <ComparisonContext.Provider value={comparison}>
                <CSSReset
                  sheet="freeform"
                  theme={theme}
                  clearsTitlebar
                  className={css({
                    ...absoluteCover,
                    display: "flex",
                    flexDirection: "column",
                    padding: "0.5em",
                    // below the full-frame layout's see-through titlebar, not as
                    // well (`CSSReset`)
                    paddingTop: "[max(0.5em, var(--inv-titlebar-clearance))]",
                  })}
                >
                  <ShowBackLinkContext.Provider value={false}>
                    <Router>
                      <GoToRequestedPage />
                      {/* The back button and status float either side of the
                  breadcrumbs, which drop below them when they don't fit
                  between. Floats come first so the breadcrumbs flow around
                  them. They're the same height, so the breadcrumbs clear both together. */}
                      <div
                        className={css({
                          display: "flow-root",
                          padding: "0 0.5em 0.25em 0.5em",
                        })}
                      >
                        <SettingsBackButton
                          className={css({
                            float: "left",
                            height: headerFloatHeight,
                            margin: "0.25em 0.5em 0.25em 0",
                          })}
                        />
                        <ChangesStatus
                          hasChanges={hasChanges}
                          className={css({
                            float: "right",
                            height: headerFloatHeight,
                            lineHeight: headerFloatHeight,
                            margin: "0.25em 0 0.25em 0.5em",
                            whiteSpace: "nowrap",
                          })}
                        />
                        <SettingsBreadcrumbs
                          className={css({ display: "inline-block" })}
                          pages={pages}
                        />
                      </div>
                      <div
                        className={css({
                          flex: "[1]",
                          overflow: "hidden",
                          position: "relative",
                        })}
                      >
                        <UnderPanels>
                          <Region
                            className={css({
                              ...absoluteCover,
                              overflow: "auto",
                              padding: 0,
                            })}
                          >
                            <SettingsMenu
                              data-testid="settings-menu"
                              pages={[
                                ...(comparison.updates.length > 0
                                  ? [changesPage]
                                  : []),
                                ...menuPages.filter(
                                  ({ direction }) =>
                                    direction !== choosePreset ||
                                    (isGM &&
                                      (live.awaitingPresetChoice ||
                                        live.showNewWorldPage)),
                                ),
                              ]}
                            />
                          </Region>
                        </UnderPanels>
                        {pages.map(
                          ({ direction, label, content, childRoutes }) => (
                            <SlideInNestedPanelRoute
                              key={label}
                              direction={direction}
                              margin="0em"
                              childRoutes={childRoutes}
                            >
                              {/* some pages cover their parent, so give them one */}
                              <div
                                className={css({
                                  height: "100%",
                                  position: "relative",
                                })}
                              >
                                {content}
                              </div>
                            </SlideInNestedPanelRoute>
                          ),
                        )}
                      </div>
                    </Router>
                  </ShowBackLinkContext.Provider>
                  <div
                    className={cx(
                      surface({ depth: "nested" }),
                      css({
                        display: "flex",
                        flexDirection: "row",
                        padding: "0.5em",
                      }),
                    )}
                  >
                    <Button
                      className={css({
                        flex: "[1]",
                        paddingTop: "0.5em",
                        paddingBottom: "0.5em",
                      })}
                      onClick={handleClickClose}
                    >
                      <i className="fas fa-times" />{" "}
                      <Translate>Cancel</Translate>
                    </Button>
                    <Button
                      className={css({
                        flex: "[1]",
                        paddingTop: "0.5em",
                        paddingBottom: "0.5em",
                      })}
                      onClick={handleClickApply}
                      disabled={saving}
                    >
                      <i className="fas fa-check" />{" "}
                      <Translate>Apply Changes</Translate>
                    </Button>
                    <Button
                      className={css({
                        flex: "[1]",
                        paddingTop: "0.5em",
                        paddingBottom: "0.5em",
                      })}
                      onClick={handleClickSave}
                      disabled={saving}
                    >
                      <i className="fas fa-save" />{" "}
                      <Translate>Save Changes</Translate>
                    </Button>
                  </div>
                </CSSReset>
              </ComparisonContext.Provider>
            </SaveKindContext.Provider>
          </DirtyContext.Provider>
        </StateContext.Provider>
      </ModifyContext.Provider>
    </DispatchContext.Provider>
  );
};

Settings.displayName = "Settings";
