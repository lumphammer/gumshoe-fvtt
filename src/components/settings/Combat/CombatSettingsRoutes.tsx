import { useContext } from "react";

import { SlideInNestedPanelRoute } from "../../nestedPanels/SlideInNestedPanelRoute";
import { Translate } from "../../Translate";
import { StateContext } from "../contexts";
import { SettingBadge } from "../SettingStatusBadge";
import { SettingsNote } from "../SettingsNote";
import { SettingsStringList } from "../SettingsStringList";
import type { Setters } from "../types";
import { CalledShotsSettings } from "./CalledShotsSettings";
import { CombatOptionsSettings } from "./CombatOptionsSettings";
import {
  calledShots,
  combatAbilities,
  combatOptions,
  fullAutoSpendAbilities,
  walkingFireSpendAbilities,
} from "./directions";

/**
 * Routes below the combat settings menu. These are mounted alongside the
 * combat settings panel rather than inside it, so they slide in over the whole
 * settings area.
 */
export const CombatSettingsRoutes = ({ setters }: { setters: Setters }) => {
  const { settings } = useContext(StateContext);

  return (
    <>
      <SlideInNestedPanelRoute direction={combatAbilities} margin="0em">
        <SettingsNote>
          <Translate>CombatAbilitiesNote</Translate>{" "}
          <SettingBadge setting="combatAbilities" />
        </SettingsNote>
        <SettingsStringList
          value={settings.combatAbilities}
          onChange={setters.combatAbilities}
          nonempty
          sortable={false}
          addLabel="Add combat ability"
          emptyMessage="No combat abilities yet."
        />
      </SlideInNestedPanelRoute>
      <SlideInNestedPanelRoute direction={combatOptions} margin="0em">
        <CombatOptionsSettings setters={setters} />
      </SlideInNestedPanelRoute>
      <SlideInNestedPanelRoute direction={calledShots} margin="0em">
        <CalledShotsSettings setters={setters} />
      </SlideInNestedPanelRoute>
      <SlideInNestedPanelRoute direction={fullAutoSpendAbilities} margin="0em">
        <SettingsNote>
          <Translate>FullAutoSpendAbilitiesNote</Translate>{" "}
          <SettingBadge setting="fullAutoSpendAbilities" />
        </SettingsNote>
        <SettingsStringList
          value={settings.fullAutoSpendAbilities}
          onChange={setters.fullAutoSpendAbilities}
          sortable={false}
          addLabel="Add ability"
          emptyMessage="No abilities yet."
        />
      </SlideInNestedPanelRoute>
      <SlideInNestedPanelRoute
        direction={walkingFireSpendAbilities}
        margin="0em"
      >
        <SettingsNote>
          <Translate>WalkingFireSpendAbilitiesNote</Translate>{" "}
          <SettingBadge setting="walkingFireSpendAbilities" />
        </SettingsNote>
        <SettingsStringList
          value={settings.walkingFireSpendAbilities}
          onChange={setters.walkingFireSpendAbilities}
          sortable={false}
          addLabel="Add ability"
          emptyMessage="No abilities yet."
        />
      </SlideInNestedPanelRoute>
    </>
  );
};

CombatSettingsRoutes.displayName = "CombatSettingsRoutes";
