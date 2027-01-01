import type { InitiativeOrder } from "@lumphammer/investigator-fvtt-types";
import { useContext } from "react";

import type { AutofireRules } from "../../../module/attacks/marginAutofire";
import { getAutofireRules } from "../../../module/attacks/marginAutofire";

import { getTranslated } from "../../../functions/getTranslated";
import { AsyncTextInput } from "../../inputs/AsyncTextInput";
import { InputGrid } from "../../inputs/InputGrid";
import { Select } from "../../inputs/Select";
import { Toggle } from "../../inputs/Toggle";
import { StateContext } from "../contexts";
import { SettingsGridField } from "../SettingsGridField";
import type { Setters } from "../types";

export const CombatOptionsSettings = ({ setters }: { setters: Setters }) => {
  const { settings } = useContext(StateContext);
  const autofireRules = getAutofireRules(settings);
  return (
    <InputGrid>
      <SettingsGridField
        setting="useNpcCombatBonuses"
        label="Use NPC Combat bonuses?"
      >
        <Toggle
          checked={settings.useNpcCombatBonuses}
          onChange={setters.useNpcCombatBonuses}
        />
      </SettingsGridField>
      <SettingsGridField
        setting="useTurnPassingInitiative"
        label="Use turn-passing initiative?"
      >
        <Toggle
          checked={settings.useTurnPassingInitiative}
          onChange={setters.useTurnPassingInitiative}
        />
      </SettingsGridField>
      {!settings.useTurnPassingInitiative && (
        <SettingsGridField
          setting="initiativeOrder"
          label="Calculate initiative by"
        >
          <Select
            value={settings.initiativeOrder}
            onChange={(e) =>
              setters.initiativeOrder(e.currentTarget.value as InitiativeOrder)
            }
          >
            <option value="ratingThenPool">
              {getTranslated("Rating, then pool")}
            </option>
            <option value="poolThenRating">
              {getTranslated("Pool, then rating")}
            </option>
          </Select>
        </SettingsGridField>
      )}
      <SettingsGridField
        setting="hitThresholdAbility"
        label="Ability which raises Hit Threshold at a rating of 8"
      >
        <AsyncTextInput
          value={settings.hitThresholdAbility}
          onChange={setters.hitThresholdAbility}
        />
      </SettingsGridField>
      <SettingsGridField
        setting="useExtendedRange"
        label="Use Extended Range and range spends?"
      >
        <Toggle
          checked={settings.useExtendedRange}
          onChange={setters.useExtendedRange}
        />
      </SettingsGridField>
      <SettingsGridField
        setting="useEmptyGuns"
        label="Do guns run out on a roll of 1, instead of counting ammo?"
      >
        <Toggle
          checked={settings.useEmptyGuns}
          onChange={setters.useEmptyGuns}
        />
      </SettingsGridField>
      <SettingsGridField
        setting="useTwoPistols"
        label="Can two pistols be fired at once?"
      >
        <Toggle
          checked={settings.useTwoPistols}
          onChange={setters.useTwoPistols}
        />
      </SettingsGridField>
      <SettingsGridField
        setting="useSurprise"
        label="Use the Surprised status?"
      >
        <Toggle checked={settings.useSurprise} onChange={setters.useSurprise} />
      </SettingsGridField>
      <SettingsGridField
        setting="useDamageApplication"
        label="Use damage application?"
      >
        <Toggle
          checked={settings.useDamageApplication}
          onChange={setters.useDamageApplication}
        />
      </SettingsGridField>
      {settings.useDamageApplication && (
        <>
          {settings.useSurprise && (
            <SettingsGridField
              setting="surpriseLowersHitThreshold"
              label="Are surprised targets easier to hit?"
            >
              <Toggle
                checked={settings.surpriseLowersHitThreshold}
                onChange={setters.surpriseLowersHitThreshold}
              />
            </SettingsGridField>
          )}
          <SettingsGridField
            setting="useDarkness"
            label="Does darkness affect Hit Thresholds?"
          >
            <Toggle
              checked={settings.useDarkness}
              onChange={setters.useDarkness}
            />
          </SettingsGridField>
          <SettingsGridField
            setting="useGunfireOnHumans"
            label="Use gunfire on humans?"
          >
            <Toggle
              checked={settings.useGunfireOnHumans}
              onChange={setters.useGunfireOnHumans}
            />
          </SettingsGridField>
          <SettingsGridField
            setting="useCriticalHits"
            label="Use critical hits?"
          >
            <Toggle
              checked={settings.useCriticalHits}
              onChange={setters.useCriticalHits}
            />
          </SettingsGridField>
          <SettingsGridField
            setting="useLethalityAndAutofire"
            label="Automatic fire rules"
          >
            {/* two settings, so what worlds and presets have still works */}
            <Select
              value={autofireRules}
              onChange={(e) => {
                const rules = e.currentTarget.value as AutofireRules;
                setters.useLethalityAndAutofire(rules === "lethality");
                setters.useMarginAutofire(rules === "margin");
              }}
            >
              <option value="none">{getTranslated("AutofireRulesNone")}</option>
              <option value="lethality">
                {getTranslated("AutofireRulesLethality")}
              </option>
              <option value="margin">
                {getTranslated("AutofireRulesMargin")}
              </option>
            </Select>
          </SettingsGridField>
          {autofireRules === "margin" && (
            <>
              <SettingsGridField
                setting="clearJamAbility"
                label="Ability which clears jams"
              >
                <AsyncTextInput
                  value={settings.clearJamAbility}
                  onChange={setters.clearJamAbility}
                />
              </SettingsGridField>
            </>
          )}
          <SettingsGridField setting="useStayDown" label="UseStayDown">
            <Toggle
              checked={settings.useStayDown}
              onChange={setters.useStayDown}
            />
          </SettingsGridField>
          {(autofireRules === "margin" || settings.useStayDown) && (
            <SettingsGridField
              setting="useKillingFever"
              label="Use A Killing Fever (pay for combat options with Stability)?"
            >
              <Toggle
                checked={settings.useKillingFever}
                onChange={setters.useKillingFever}
              />
            </SettingsGridField>
          )}
          {settings.useLethalityAndAutofire && (
            <>
              <SettingsGridField
                setting="useShotDryAndJams"
                label="Use Shot Dry and jams?"
              >
                <Toggle
                  checked={settings.useShotDryAndJams}
                  onChange={setters.useShotDryAndJams}
                />
              </SettingsGridField>
              <SettingsGridField
                setting="useWalkingFire"
                label="Use walking fire?"
              >
                <Toggle
                  checked={settings.useWalkingFire}
                  onChange={setters.useWalkingFire}
                />
              </SettingsGridField>
            </>
          )}
        </>
      )}
      <SettingsGridField
        setting="npcsDieBelowZero"
        label="Do NPCs die below 0 Health?"
      >
        <Toggle
          checked={settings.npcsDieBelowZero}
          onChange={setters.npcsDieBelowZero}
        />
      </SettingsGridField>
      <SettingsGridField
        setting="useConsciousnessTests"
        label="Use consciousness tests?"
      >
        <Toggle
          checked={settings.useConsciousnessTests}
          onChange={setters.useConsciousnessTests}
        />
      </SettingsGridField>
      <SettingsGridField
        setting="useWoundStatusEffects"
        label="Apply wound status effects?"
      >
        <Toggle
          checked={settings.useWoundStatusEffects}
          onChange={setters.useWoundStatusEffects}
        />
      </SettingsGridField>
    </InputGrid>
  );
};

CombatOptionsSettings.displayName = "CombatOptionsSettings";
