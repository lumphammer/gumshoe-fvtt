import { useContext } from "react";

import { DifficultySelect } from "../../abilities/DifficultySelect";
import { InputGrid } from "../../inputs/InputGrid";
import { Toggle } from "../../inputs/Toggle";
import { StateContext } from "../contexts";
import { SettingsGridField } from "../SettingsGridField";
import type { Setters } from "../types";

export const AbilityOptionsSettings = ({ setters }: { setters: Setters }) => {
  const { settings } = useContext(StateContext);
  return (
    <>
      <InputGrid>
        <SettingsGridField setting="useBoost" label="Can Abilities be Boosted?">
          <Toggle checked={settings.useBoost} onChange={setters.useBoost} />
        </SettingsGridField>
        <SettingsGridField
          setting="defaultTestDifficulty"
          label="Default Difficulty"
        >
          <DifficultySelect
            value={settings.defaultTestDifficulty}
            onChange={setters.defaultTestDifficulty}
          />
        </SettingsGridField>
        <SettingsGridField
          setting="hideTestDifficulty"
          label="Hide the Difficulty from players when the GM sets it?"
        >
          <Toggle
            checked={settings.hideTestDifficulty}
            onChange={setters.hideTestDifficulty}
          />
        </SettingsGridField>
        <SettingsGridField
          setting="useExhaustion"
          label="Use the Exhausted condition?"
        >
          <Toggle
            checked={settings.useExhaustion}
            onChange={setters.useExhaustion}
          />
        </SettingsGridField>
        <SettingsGridField
          setting="useHurtPenalties"
          label="Does being Hurt affect tests and spends?"
        >
          <Toggle
            checked={settings.useHurtPenalties}
            onChange={setters.useHurtPenalties}
          />
        </SettingsGridField>
        <SettingsGridField
          setting="useMastery"
          label="Can PCs buy an extra die with a rating of 8+ (Mastery)?"
        >
          <Toggle checked={settings.useMastery} onChange={setters.useMastery} />
        </SettingsGridField>
        {/* (there are no categories to be empty in one list) */}
        {settings.investigativeAbilityLayout === "grouped" && (
          <SettingsGridField
            setting="showEmptyInvestigativeCategories"
            label="Show empty Investigative categories?"
          >
            <Toggle
              checked={settings.showEmptyInvestigativeCategories}
              onChange={setters.showEmptyInvestigativeCategories}
            />
          </SettingsGridField>
        )}
      </InputGrid>
    </>
  );
};

AbilityOptionsSettings.displayName = "AbilityOptionsSettings";
