import { memo, useState } from "react";

import { useActorTheme } from "../../hooks/useActorTheme";
import { assertGame } from "../../functions/isGame";
import { useSettings } from "../../hooks/useSettings";
import { useActorSheetContext } from "../../hooks/useSheetContexts";
import { assertPCActor } from "../../module/actors/pc";
import { isPsycheTabOn } from "../../module/stability/settings";
import { CardsArea } from "../cards/CardsArea";
import { CSSReset } from "../CSSReset";
import { PsycheArea } from "../psyche/PsycheArea";
import { NetworkContactsArea } from "../contacts/NetworkContactsArea";
import { TabContainer } from "../TabContainer";
import { AbilitiesAreaEdit } from "./AbilitiesAreaEdit";
import { AbilitiesAreaPlay } from "./AbilitiesAreaPlay";
import { EditModeToggle } from "./EditModeToggle";
import { EquipmentArea } from "./Equipment/EquipmentArea";
import { AbilitiesAreaMW } from "./MoribundWorld/AbilitiesAreaMW";
import { MwItemArea } from "./MoribundWorld/MwItemArea";
import { NotesArea } from "./NotesArea";
import {
  PCSheetHeader,
  PCSheetPools,
  PCSheetRefreshButtons,
  PCSheetStats,
} from "./PCSheetPanels";
import { SafeHavenPanel } from "./SafeHavenPanel";
import { SettingArea } from "./SettingsArea";
import { useSettingsTabButton } from "../useSettingsButton";
import { CombatStats } from "./Weapons/CombatStats";
import { WeaponsArea } from "./Weapons/WeaponsArea";
import { css } from "../../styled-system/css";

/**
 * The PC sheet. Memoised (it has no props), so Foundry's own re-render stops
 * here: everything below reads the actor and settings through snapshots.
 * `PCSheet`, above, provides `SheetPermissionsContext`.
 */
export const PCSheetFull = memo(function PCSheetFull() {
  const { actor } = useActorSheetContext();
  // kept here, not in the tab, so it lasts while you look at other tabs
  const [editMode, setEditMode] = useState(false);
  const [usedReplacedNotes, setUsedReplacedNotes] = useState<readonly number[]>(
    [],
  );
  const [showHaven, setShowHaven] = useState(false);
  const [selectedTab, setSelectedTab] = useState("abilities");
  useSettingsTabButton(selectedTab, setSelectedTab, "settings");

  assertGame(game);
  assertPCActor(actor);

  const theme = useActorTheme(actor);
  const s = useSettings((s) => ({
    useMwStyleAbilities: s.useMwStyleAbilities,
    mwUseAlternativeItemTypes: s.mwUseAlternativeItemTypes,
    usePsyche: isPsycheTabOn(s),
    useNetworkContacts: s.useNetworkContacts,
    useCards: s.useCards,
    hasHavens: s.havenRefreshCount > 0,
  }));

  return (
    <CSSReset
      theme={theme}
      sheet="character"
      className={css({
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        display: "grid",
        gridTemplateRows: "min-content max-content 1fr",
        gridTemplateColumns: "10em 1fr 10em",
        gap: "0.5em",
        gridTemplateAreas:
          '"title title image" ' +
          '"pools stats image" ' +
          '"pools body  body" ',
        // the portrait on the left, so the window's buttons are over the
        // logo (ThemeV2.layout)
        "&[data-inv-layout=full-frame]": {
          gridTemplateAreas:
            '"image title title" ' +
            '"image stats stats" ' +
            '"pools body  body" ',
        },
      })}
    >
      <PCSheetHeader />
      <PCSheetStats />
      <PCSheetPools />

      <div
        className={css({
          gridArea: "body",
          position: "relative",
          overflow: "hidden",
        })}
      >
        <TabContainer
          defaultTab="abilities"
          selected={selectedTab}
          onSelect={setSelectedTab}
          tabs={[
            {
              id: "abilities",
              label: "Abilities",
              content: (
                <>
                  <EditModeToggle editMode={editMode} setEditMode={setEditMode}>
                    <PCSheetRefreshButtons
                      onSafeHaven={() => setShowHaven((shown) => !shown)}
                    />
                  </EditModeToggle>
                  {showHaven && s.hasHavens && (
                    <SafeHavenPanel
                      actor={actor}
                      onDone={() => setShowHaven(false)}
                    />
                  )}
                  {editMode ? (
                    <AbilitiesAreaEdit />
                  ) : s.useMwStyleAbilities ? (
                    <AbilitiesAreaMW />
                  ) : (
                    <AbilitiesAreaPlay />
                  )}
                </>
              ),
            },
            // Moribund World's alternative item types have no weapons
            !s.mwUseAlternativeItemTypes && {
              id: "combat",
              label: "Combat",
              content: (
                // the tab's height, so the ready weapon can sit at the bottom
                <div
                  className={css({
                    display: "flex",
                    flexDirection: "column",
                    height: "100%",
                  })}
                >
                  <CombatStats />
                  <div className={css({ flex: "[1]", minHeight: 0 })}>
                    <WeaponsArea fillHeight />
                  </div>
                </div>
              ),
            },
            s.usePsyche && {
              id: "psyche",
              label: "Psyche",
              content: <PsycheArea />,
            },
            s.useNetworkContacts && {
              id: "contacts",
              label: "Contacts",
              content: <NetworkContactsArea />,
            },
            s.useCards && {
              id: "cards",
              label: "Cards",
              content: <CardsArea />,
            },
            s.mwUseAlternativeItemTypes
              ? {
                  id: "items",
                  label: "MWItems",
                  content: <MwItemArea />,
                }
              : {
                  id: "equipment",
                  label: "Equipment",
                  content: <EquipmentArea />,
                },
            {
              id: "notes",
              label: "Notes",
              content: (
                <NotesArea
                  usedReplacedNotes={usedReplacedNotes}
                  setUsedReplacedNotes={setUsedReplacedNotes}
                />
              ),
            },
            {
              id: "settings",
              label: "Settings",
              content: <SettingArea />,
              hidden: true,
            },
          ]}
        />
      </div>
    </CSSReset>
  );
});

PCSheetFull.displayName = "PCSheetFull";
