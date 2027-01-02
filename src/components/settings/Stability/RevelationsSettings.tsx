import type { RevelationLoss } from "@lumphammer/investigator-fvtt-types";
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
import { NamedTranslate, useStabilityNames } from "./NamedTranslate";

/** What using the ability that caps Sanity costs, which needs Sanity rules */
export const RevelationsSettings = ({ setters }: { setters: Setters }) => {
  const { settings } = useContext(StateContext);
  const modify = useContext(ModifyContext);
  const names = useStabilityNames();
  const losses = settings.revelationLosses;

  if (!settings.useSanityRules || settings.sanityCapAbility === "") {
    return (
      <SettingsNote>
        <NamedTranslate>RevelationsNeedSanityRules</NamedTranslate>
      </SettingsNote>
    );
  }

  const set =
    <K extends keyof RevelationLoss>(index: number, key: K) =>
    (value: RevelationLoss[K]) => {
      modify((s) => {
        s.revelationLosses[index][key] = value;
      });
    };

  return (
    <div data-testid="revelations-settings">
      <InputGrid>
        <SettingsGridField
          setting="useRevelationLosses"
          label={
            <Translate values={{ AbilityName: settings.sanityCapAbility }}>
              UseRevelationLosses
            </Translate>
          }
        >
          <Toggle
            checked={settings.useRevelationLosses}
            onChange={setters.useRevelationLosses}
          />
        </SettingsGridField>
      </InputGrid>
      {settings.useRevelationLosses && (
        <>
          <SettingsNote mode="info">
            <Translate
              values={{ ...names, AbilityName: settings.sanityCapAbility }}
            >
              RevelationsNote
            </Translate>
          </SettingsNote>
          <div
            className={css({
              display: "grid",
              gridTemplateColumns: "1fr 5em 5em max-content",
              gap: "0.3em",
              alignItems: "center",
              marginBottom: "0.5em",
            })}
          >
            <b>
              <Translate>What it reveals</Translate>{" "}
              <SettingBadge setting="revelationLosses" />
            </b>
            <b>{names.Stability}</b>
            <b>{names.Sanity}</b>
            <span />
            {losses.map(({ name, stability, sanity }, i) => (
              <div key={i} className={css({ display: "contents" })}>
                <AsyncTextInput
                  value={name}
                  onChange={set(i, "name")}
                  ariaLabel={getTranslated("What it reveals")}
                />
                <AsyncNumberInput
                  min={0}
                  integer
                  noPlusMinus
                  value={stability}
                  onChange={set(i, "stability")}
                  label={`${name}: ${names.Stability}`}
                />
                <AsyncNumberInput
                  min={0}
                  integer
                  noPlusMinus
                  value={sanity}
                  onChange={set(i, "sanity")}
                  label={`${name}: ${names.Sanity}`}
                />
                <ToolbarButton
                  aria-label={`${getTranslated("Delete")}: ${name}`}
                  onClick={() =>
                    modify((s) => {
                      s.revelationLosses.splice(i, 1);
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
                s.revelationLosses.push({ name: "", stability: 2, sanity: 0 });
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

RevelationsSettings.displayName = "RevelationsSettings";
