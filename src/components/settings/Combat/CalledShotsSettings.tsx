import type { CalledShotLocation } from "@lumphammer/investigator-fvtt-types";
import { useContext } from "react";

import { getTranslated } from "../../../functions/getTranslated";
import { css } from "../../../styled-system/css";
import { AsyncNumberInput } from "../../inputs/AsyncNumberInput";
import { AsyncTextInput } from "../../inputs/AsyncTextInput";
import { Button, ToolbarButton } from "../../inputs/Button";
import { InputGrid } from "../../inputs/InputGrid";
import { Toggle } from "../../inputs/Toggle";
import { Translate } from "../../Translate";
import { ModifyContext, StateContext } from "../contexts";
import { SettingBadge } from "../SettingStatusBadge";
import { SettingsGridField } from "../SettingsGridField";
import { SettingsNote } from "../SettingsNote";
import type { Setters } from "../types";

const numberColumns = [
  { key: "hitThreshold", label: "Hit Threshold" },
  { key: "weaponDamage", label: "Weapon damage" },
  { key: "unarmedDamage", label: "Unarmed damage" },
] as const satisfies readonly {
  key: keyof CalledShotLocation;
  label: string;
}[];

/** Where an attack can be aimed, and what that does to it */
export const CalledShotsSettings = ({ setters }: { setters: Setters }) => {
  const { settings } = useContext(StateContext);
  const modify = useContext(ModifyContext);

  const set =
    <K extends keyof CalledShotLocation>(index: number, key: K) =>
    (value: CalledShotLocation[K]) => {
      modify((s) => {
        s.calledShotLocations[index][key] = value;
      });
    };

  return (
    <div data-testid="called-shots-settings">
      <InputGrid>
        <SettingsGridField setting="useCalledShots" label="Use called shots?">
          <Toggle
            checked={settings.useCalledShots}
            onChange={setters.useCalledShots}
          />
        </SettingsGridField>
        {settings.useCalledShots && (
          <SettingsGridField
            setting="unarmedAbility"
            label="Ability for unarmed attacks"
          >
            <AsyncTextInput
              value={settings.unarmedAbility}
              onChange={setters.unarmedAbility}
            />
          </SettingsGridField>
        )}
      </InputGrid>
      {settings.useCalledShots && (
        <>
          <SettingsNote mode="info">
            <Translate>CalledShotsNote</Translate>
          </SettingsNote>
          <div
            className={css({
              display: "grid",
              gridTemplateColumns: "1fr 5em 5em 5em max-content",
              gap: "0.3em",
              alignItems: "center",
              marginBottom: "0.5em",
            })}
          >
            <b>
              <Translate>Location</Translate>{" "}
              <SettingBadge setting="calledShotLocations" />
            </b>
            {numberColumns.map(({ key, label }) => (
              <b key={key}>
                <Translate>{label}</Translate>
              </b>
            ))}
            <span />
            {settings.calledShotLocations.map((location, i) => (
              <div key={i} className={css({ display: "contents" })}>
                <AsyncTextInput
                  value={location.name}
                  onChange={set(i, "name")}
                  ariaLabel={getTranslated("Location")}
                />
                {numberColumns.map(({ key, label }) => (
                  <AsyncNumberInput
                    key={key}
                    min={0}
                    integer
                    noPlusMinus
                    value={location[key]}
                    onChange={set(i, key)}
                    label={`${location.name}: ${getTranslated(label)}`}
                  />
                ))}
                <ToolbarButton
                  aria-label={`${getTranslated("Delete")}: ${location.name}`}
                  onClick={() =>
                    modify((s) => {
                      s.calledShotLocations.splice(i, 1);
                    })
                  }
                >
                  <i className="fas fa-trash" />
                </ToolbarButton>
              </div>
            ))}
          </div>
          <Button
            className={css({ width: "auto" })}
            onClick={() =>
              modify((s) => {
                s.calledShotLocations.push({
                  name: "",
                  hitThreshold: 2,
                  weaponDamage: 0,
                  unarmedDamage: 0,
                });
              })
            }
          >
            <i className="fas fa-plus" /> <Translate>Add another</Translate>
          </Button>
        </>
      )}
    </div>
  );
};

CalledShotsSettings.displayName = "CalledShotsSettings";
